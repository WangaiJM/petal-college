// The store: tools, which are lent and come back, and materials, which are used up.
//
// All staff can see what there is. Admins and the storekeeper record what comes in and goes out.
import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { today } from "../../utils/date.js";
import { namesOf } from "../attachments/attachmentViews.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import type { UserDoc } from "../users/user.model.js";
import { inStore, stillOut, totalOut } from "./stock.js";
import { ITEM_KINDS, StoreItem } from "./storeItem.model.js";
import { StoreMove, findMoves, type MoveRecord } from "./storeMove.model.js";

const router = Router();
router.use(requireAuth, requireRole("admin", "staff"));

// Admins, and staff whose position has a word starting with "store", e.g. Storekeeper.
// Keep in step with managesStore() in the frontend's storeOptions.ts.
const managesStore = (user: UserDoc) => user.role === "admin" || (user.role === "staff" && /\bstore/i.test(user.position ?? ""));

function requireStore(req: Request, _res: Response, next: NextFunction) {
  if (!managesStore(req.user!)) throw new ApiError(403, "Only admins and the storekeeper can do this.");
  next();
}

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`); // "" for none
const date = z.iso.date("Enter a valid date");
const pastDate = date.refine((d) => d <= today(), "The date can't be in the future");
const amount = z
  .number("Enter how many")
  .max(1_000_000, "That is too many")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most two decimals");
const quantity = amount.positive("Enter more than 0");

const itemSchema = z.object({
  name: z.string().trim().min(1, "Enter the name").max(120),
  kind: z.enum(ITEM_KINDS),
  unit: z.string().trim().min(1, "Enter what is counted, e.g. pieces").max(30),
  place: text(80),
  minimum: amount.min(0, "The least to keep can't be below 0"),
  note: text(300),
  isActive: z.boolean(),
});

const moveSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("received"), quantity, date: pastDate, supplier: text(120), cost: z.number("Enter the cost").int("Enter whole shillings").min(0).max(100_000_000).nullable(), reference: text(60), note: text(300) }),
  z.object({ kind: z.literal("issued"), quantity, date: pastDate, person: z.string().trim().min(1, "Enter who was given it").max(100), cohortId: z.string(), dueOn: date.or(z.literal("")), note: text(300) }),
  // How many were counted; the difference is worked out here.
  z.object({ kind: z.literal("count"), counted: amount.min(0, "The count can't be below 0"), date: pastDate, note: z.string().trim().min(1, "Say why the count is different").max(300) }),
]);
const backSchema = z.object({ kind: z.enum(["returned", "lost"]), quantity, date: pastDate, note: text(300) });
const cancelSchema = z.object({ reason: z.string().trim().min(1, "Say why it is cancelled").max(300) });

type ItemLike = { _id: unknown; name: string; kind: string; unit: string; place?: string | null; minimum: number; note?: string | null; isActive: boolean };

function itemView(item: ItemLike, moves: MoveRecord[]) {
  const stock = inStore(moves);
  return {
    id: String(item._id),
    name: item.name,
    kind: item.kind,
    unit: item.unit,
    place: item.place,
    minimum: item.minimum,
    note: item.note,
    isActive: item.isActive,
    inStore: stock,
    out: item.kind === "tool" ? totalOut(moves) : 0,
    low: item.isActive && item.minimum > 0 && stock < item.minimum,
  };
}

async function findItem(id: unknown) {
  const item = await StoreItem.findById(id).catch(() => null);
  if (!item) throw new ApiError(404, "Item not found.");
  return item;
}

async function cohortNames(ids: unknown[]) {
  const cohorts = (await Cohort.find({ _id: { $in: ids } } as Record<string, unknown>).populate("programme", "code").lean()) as unknown as { _id: unknown; intakeMonth: number; intakeYear: number; group?: string; programme: { code: string } | null }[];
  return new Map(cohorts.map((c) => [String(c._id), cohortName(c, c.programme?.code ?? "")]));
}

// GET /api/store — every item. Those who manage the store also get the tools that are out.
router.get("/", async (req, res) => {
  const [items, moves] = await Promise.all([StoreItem.find().collation({ locale: "en" }).sort({ name: 1 }).lean(), findMoves({ cancelled: false })]);
  const movesOf = new Map<string, MoveRecord[]>();
  for (const m of moves) movesOf.set(String(m.item), [...(movesOf.get(String(m.item)) ?? []), m]);

  const canManage = managesStore(req.user!);
  const day = today();
  const out = canManage
    ? items
        .filter((i) => i.kind === "tool")
        .flatMap((item) => {
          const own = movesOf.get(String(item._id)) ?? [];
          return own.map((m) => ({ item, move: m, left: stillOut(m, own) })).filter((o) => o.left > 0);
        })
    : [];
  const cohorts = await cohortNames(out.map((o) => o.move.cohort));
  res.json({
    canManage,
    items: items.map((i) => itemView(i, movesOf.get(String(i._id)) ?? [])),
    out: out
      .map(({ item, move, left }) => ({
        ...{ id: String(move._id), itemId: String(item._id), itemName: item.name, unit: item.unit, quantity: left, person: move.person, cohortName: cohorts.get(String(move.cohort)) },
        ...{ date: move.date, dueOn: move.dueOn, late: Boolean(move.dueOn && move.dueOn < day) },
      }))
      .sort((a, b) => (a.dueOn ?? "9").localeCompare(b.dueOn ?? "9") || a.date.localeCompare(b.date)),
  });
});

async function checkName(name: string, exceptId?: string) {
  const same = await StoreItem.findOne({ name }).collation({ locale: "en", strength: 2 });
  if (same && same.id !== exceptId) throw new ApiError(409, `${same.name} is in the store already.`);
}

router.post("/items", requireStore, async (req, res) => {
  const data = itemSchema.parse(req.body);
  await checkName(data.name);
  const item = await StoreItem.create(data);
  res.locals.auditLabel = item.name;
  res.status(201).json({ message: `${item.name} added. Now record how many there are.`, id: item.id });
});

router.patch("/items/:id", requireStore, async (req, res) => {
  const data = itemSchema.parse(req.body);
  const item = await findItem(req.params.id);
  await checkName(data.name, item.id);
  const moves = await findMoves({ item: item._id });
  if (data.kind !== item.kind && moves.length > 0) throw new ApiError(400, "It has been moved in or out already, so it can't change between tool and material.");
  if (!data.isActive && item.kind === "tool" && totalOut(moves) > 0) throw new ApiError(400, "Some are still out. Record them as returned or lost first.");
  item.set(data);
  await item.save();
  res.locals.auditLabel = item.name;
  res.json({ message: "Changes saved." });
});

router.delete("/items/:id", requireStore, async (req, res) => {
  const item = await findItem(req.params.id);
  if (await StoreMove.exists({ item: item._id })) throw new ApiError(400, `${item.name} has been moved in or out, so it can't be deleted. Mark it as no longer used instead.`);
  await item.deleteOne();
  res.locals.auditLabel = item.name;
  res.json({ message: `${item.name} deleted.` });
});

// GET /api/store/items/:id — the item with everything that came in and went out.
router.get("/items/:id", requireStore, async (req, res) => {
  const item = await findItem(req.params.id);
  const moves = await findMoves({ item: item._id });
  const [names, cohorts] = await Promise.all([namesOf(moves.map((m) => m.recordedBy)), cohortNames(moves.map((m) => m.cohort))]); // names without the super admin's
  res.json({
    today: today(),
    item: itemView(item, moves),
    moves: moves.map(({ _id, kind, quantity: count, date: on, person, cohort, dueOn, supplier, cost, reference, note, recordedBy, cancelled, cancelReason, issue }) => ({
      ...{ id: String(_id), kind, quantity: count, date: on, person, cohortName: cohorts.get(String(cohort)), dueOn, supplier, cost, reference, note, cancelled, cancelReason },
      ...{ issueId: issue && String(issue), recordedByName: names.get(String(recordedBy)), stillOut: stillOut(moves.find((m) => m._id === _id)!, moves) },
    })),
  });
});

// Saves a move, then looks again: if two people took the last ones at the same moment, the store
// would go below nothing, so it is taken back.
async function saveMove(item: ItemLike, fields: Record<string, unknown>, user: UserDoc) {
  if (item.kind === "tool" && !Number.isInteger(fields.quantity)) throw new ApiError(400, "Tools are counted in whole numbers.");
  const move = await StoreMove.create({ ...fields, item: item._id, recordedBy: user._id } as Record<string, unknown>);
  const moves = await findMoves({ item: item._id });
  const issue = moves.find((m) => String(m._id) === String(move.issue));
  if (inStore(moves) < 0 || (issue && (issue.cancelled || stillOut(issue, moves) < 0))) {
    await move.deleteOne();
    throw new ApiError(400, issue ? "That is more than is still out." : "There are not enough in the store.");
  }
  return inStore(moves);
}

router.post("/items/:id/moves", requireStore, async (req, res) => {
  const data = moveSchema.parse(req.body);
  const item = await findItem(req.params.id);
  if (!item.isActive) throw new ApiError(400, "This item is no longer used. Bring it back into use first.");
  res.locals.auditLabel = item.name;
  const known = (value: string) => value || undefined;

  if (data.kind === "count") {
    const before = inStore(await findMoves({ item: item._id }));
    const difference = Math.round((data.counted - before) * 100) / 100;
    if (difference === 0) throw new ApiError(400, `The store already says ${before} ${item.unit}.`);
    const now = await saveMove(item, { kind: "count", quantity: difference, date: data.date, note: data.note }, req.user!);
    res.status(201).json({ message: `Corrected from ${before} to ${now} ${item.unit}.` });
    return;
  }
  let fields: Record<string, unknown>;
  if (data.kind === "received") {
    fields = { ...data, supplier: known(data.supplier), cost: data.cost ?? undefined, reference: known(data.reference), note: known(data.note) };
  } else {
    const { cohortId, dueOn, ...rest } = data;
    const cohort = cohortId ? await Cohort.findById(cohortId).catch(() => null) : null;
    if (cohortId && !cohort) throw new ApiError(400, "That cohort no longer exists.");
    if (dueOn && dueOn < data.date) throw new ApiError(400, "It can't be due back before it is given out.");
    fields = { ...rest, note: known(data.note), cohort: cohort?._id, dueOn: item.kind === "tool" ? known(dueOn) : undefined };
  }
  const now = await saveMove(item, fields, req.user!);
  res.status(201).json({ message: `Saved. ${now} ${item.unit} in the store now.` });
});

async function findMove(id: unknown) {
  const move = await StoreMove.findById(id).catch(() => null);
  if (!move) throw new ApiError(404, "That entry was not found.");
  if (move.cancelled) throw new ApiError(400, "That entry is cancelled.");
  return { move, item: await findItem(move.item) };
}

// Something that was issued came back, or never will.
router.post("/moves/:id/back", requireStore, async (req, res) => {
  const data = backSchema.parse(req.body);
  const { move, item } = await findMove(req.params.id);
  if (move.kind !== "issued") throw new ApiError(400, "Only something that was given out can come back.");
  if (data.kind === "lost" && item.kind === "material") throw new ApiError(400, "Materials given out are counted as used, so they can't be lost.");
  if (data.date < move.date) throw new ApiError(400, "It can't come back before it was given out.");
  const now = await saveMove(item, { ...data, note: data.note || undefined, issue: move._id }, req.user!);
  res.locals.auditLabel = item.name;
  res.status(201).json({ message: data.kind === "lost" ? "Recorded as lost or broken." : `Returned. ${now} ${item.unit} in the store now.` });
});

router.post("/moves/:id/cancel", requireStore, async (req, res) => {
  const { reason } = cancelSchema.parse(req.body);
  const { move, item } = await findMove(req.params.id);
  if (await StoreMove.exists({ issue: move._id, cancelled: false })) throw new ApiError(400, "Some of it came back or was lost. Cancel those entries first.");
  move.cancelled = true;
  move.cancelReason = reason;
  await move.save();
  const moves = await findMoves({ item: item._id });
  // Cancelling a delivery that has been given out since would leave less than nothing. Nor may
  // something come back from an issue that was cancelled at the same moment.
  if (inStore(moves) < 0 || moves.some((m) => !m.cancelled && String(m.issue) === move.id)) {
    await StoreMove.updateOne({ _id: move._id }, { $set: { cancelled: false }, $unset: { cancelReason: 1 } });
    throw new ApiError(400, "Some of these have been given out since, so this can't be cancelled. Correct the count instead.");
  }
  res.locals.auditLabel = item.name;
  res.json({ message: `Cancelled. ${inStore(moves)} ${item.unit} in the store now.` });
});

export default router;
