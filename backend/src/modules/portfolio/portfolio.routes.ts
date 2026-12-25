// Portfolio of evidence: each unit's checklist, uploads, accepting and returning them, and the
// internal verifier's sample. See access.ts for who may do what.
import express, { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { MAX_PDF_BYTES as MAX_BODY_BYTES, looksLike } from "../../utils/fileTypes.js";
import { personName } from "../assessment/markSheet.js";
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { Programme } from "../programmes/programme.model.js";
import { Unit, checklistOf, unitView, unitsOf } from "../programmes/unit.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { User } from "../users/user.model.js";
import { findCohort, isPerson, isTrainerOf, openPortfolio, seesCohort, type Portfolio } from "./access.js";
import { loadCohortEvidence } from "./cohortEvidence.js";
import {
  EVIDENCE_TYPES,
  Evidence,
  EvidenceFile,
  MAX_FILES_PER_ITEM,
  MAX_PDF_BYTES,
  MAX_PHOTO_BYTES,
  deleteEvidence,
  findEvidence,
  type EvidenceRecord,
} from "./evidence.model.js";
import { PortfolioSettings, loadSettings, storageUsed } from "./settings.model.js";
import { itemStatus, pickRandom, sampleShortfall, summarise, type ChecklistItem } from "./summary.js";
import { Verification, findVerifications } from "./verification.model.js";

const router = Router();
router.use(requireAuth);
const staffOnly = requireRole("admin", "staff");
const adminOnly = requireRole("admin");

const settingsSchema = z.object({
  traineeUploads: z.boolean(),
  limitMb: z.number().int("Enter whole megabytes").min(1).max(1_000_000),
  samplePercent: z.number().int("Enter a whole percentage").min(1, "The sample must be at least 1%").max(100),
});

const checklistSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().optional(), // left out for a new item
        name: z.string().trim().min(1, "Give every item a name").max(120),
        note: z.string().trim().max(300, "A note can be at most 300 characters"), // "" for none
        required: z.boolean(),
      }),
    )
    .max(20, "A checklist can have at most 20 items"),
  copyToEmpty: z.boolean(), // also use it for the programme's units that have none yet
});

const nameSchema = z.object({ name: z.string("The file needs a name").trim().min(1, "The file needs a name").max(150) });

const comment = z.string().trim().max(500, "A comment can be at most 500 characters");
const decisionSchema = z
  .object({ accept: z.boolean(), comment })
  .refine((d) => d.accept || d.comment, { message: "Say what she should put right", path: ["comment"] });
const verificationSchema = z
  .object({ agreed: z.boolean(), comment })
  .refine((d) => d.agreed || d.comment, { message: "Say what needs to be put right", path: ["comment"] });

// ---------- Settings and storage ----------

// What one photo is expected to take, until there are enough real ones to tell.
const GUESSED_FILE_BYTES = 300 * 1024;

router.get("/settings", adminOnly, async (_req, res) => {
  const [settings, used, cohorts, units, counts] = await Promise.all([
    loadSettings(),
    storageUsed(),
    Cohort.find({ isActive: true }).select("programme").lean(),
    Unit.find().select("programme evidence").lean(),
    Trainee.aggregate<{ _id: unknown; count: number }>([{ $match: { status: "active", cohort: { $ne: null } } }, { $group: { _id: "$cohort", count: { $sum: 1 } } }]),
  ]);
  // One file for every checklist item, for every active trainee, over her whole programme.
  const itemsIn = new Map<string, number>();
  for (const unit of units) itemsIn.set(String(unit.programme), (itemsIn.get(String(unit.programme)) ?? 0) + checklistOf(unit).length);
  const programmeOf = new Map(cohorts.map((c) => [String(c._id), String(c.programme)]));
  const expectedFiles = counts.reduce((sum, c) => sum + c.count * (itemsIn.get(programmeOf.get(String(c._id)) ?? "") ?? 0), 0);
  const fileBytes = used.files >= 20 ? used.bytes / used.files : GUESSED_FILE_BYTES;
  res.json({ settings, used, expected: { files: expectedFiles, bytes: Math.round(expectedFiles * fileBytes) } });
});

router.put("/settings", adminOnly, async (req, res) => {
  await PortfolioSettings.findOneAndUpdate({}, settingsSchema.parse(req.body), { upsert: true });
  res.json({ message: "Portfolio settings saved." });
});

// ---------- A unit's checklist ----------

router.get("/units/:unitId", staffOnly, async (req, res) => {
  const unit = await Unit.findById(req.params.unitId).catch(() => null);
  const programme = unit && (await Programme.findById(unit.programme));
  if (!unit || !programme) throw new ApiError(404, "Unit not found.");
  const emptyUnits = await Unit.countDocuments({ programme: programme._id, _id: { $ne: unit._id }, "evidence.0": { $exists: false } });
  res.json({ unit: unitView(unit), programmeId: programme.id, programmeName: programme.name, items: checklistOf(unit), emptyUnits });
});

router.put("/units/:unitId", adminOnly, async (req, res) => {
  const { items, copyToEmpty } = checklistSchema.parse(req.body);
  const unit = await Unit.findById(req.params.unitId).catch(() => null);
  if (!unit) throw new ApiError(404, "Unit not found.");
  if (new Set(items.map((i) => i.name.toLowerCase())).size !== items.length) throw new ApiError(400, "Two items have the same name.");

  const before = checklistOf(unit);
  const sentIds = items.flatMap((i) => i.id ?? []);
  if (sentIds.some((id) => !before.some((b) => b.id === id)) || new Set(sentIds).size !== sentIds.length) {
    throw new ApiError(409, "This checklist was changed by someone else. Reload the page.");
  }
  for (const item of before.filter((b) => !sentIds.includes(b.id))) {
    if (await Evidence.exists({ unit: unit._id, item: item.id })) throw new ApiError(400, `${item.name} has evidence, so it can't be removed.`);
  }

  unit.set("evidence", items.map(({ id, ...item }) => (id ? { _id: id, ...item } : item)));
  await unit.save();
  let copied = 0;
  if (copyToEmpty && items.length > 0) {
    const others = await Unit.find({ programme: unit.programme, _id: { $ne: unit._id }, "evidence.0": { $exists: false } });
    for (const other of others) {
      other.set("evidence", items.map(({ name, note, required }) => ({ name, note, required })));
      await other.save();
    }
    copied = others.length;
  }
  res.locals.auditLabel = unit.name;
  res.json({ message: copied > 0 ? `Saved, and copied to ${copied} other ${copied === 1 ? "unit" : "units"}.` : "Saved." });
});

// ---------- What needs doing ----------

// GET /api/portfolio/todo — for trainers (their units) and admins (all): evidence to check and
// sign-offs with something to put right. For a verifier: their cohorts, and how many wait for them.
router.get("/todo", staffOnly, async (req, res) => {
  const user = req.user!;
  const [waiting, open, teaching, cohorts, programmes] = await Promise.all([
    findEvidence({ status: "waiting" }),
    findVerifications({ status: { $in: ["picked", "action"] } }),
    UnitTrainer.find({ trainer: user._id }).lean(),
    Cohort.find().lean(),
    Programme.find().select("code").lean(),
  ]);
  const [trainees, units] = await Promise.all([
    Trainee.find({ _id: { $in: [...waiting, ...open].map((x) => x.trainee) } } as Record<string, unknown>).select("cohort").lean(),
    Unit.find({ _id: { $in: [...waiting, ...open].map((x) => x.unit) } } as Record<string, unknown>).lean(),
  ]);
  const cohortOf = new Map(trainees.map((t) => [String(t._id), String(t.cohort)]));
  const unitById = new Map(units.map((u) => [String(u._id), u]));
  const cohortById = new Map(cohorts.map((c) => [String(c._id), c]));
  const codeOf = new Map(programmes.map((p) => [String(p._id), p.code]));
  const mine = new Set(teaching.map((t) => `${t.cohort}|${t.unit}`));
  const nameOf = (cohort: (typeof cohorts)[number]) => cohortName(cohort, codeOf.get(String(cohort.programme)) ?? "");

  const rows = new Map<string, { cohortId: string; cohortName: string; unitId: string; unitName: string; unitCode: string; waiting: number; action: number }>();
  const count = (entry: { trainee: unknown; unit: unknown }, what: "waiting" | "action") => {
    const unit = unitById.get(String(entry.unit));
    const cohort = cohortById.get(cohortOf.get(String(entry.trainee)) ?? "");
    if (!unit || !cohort || String(cohort.programme) !== String(unit.programme)) return; // she changed programme
    const key = `${cohort._id}|${unit._id}`;
    if (user.role !== "admin" && !mine.has(key)) return;
    const row = rows.get(key) ?? {
      cohortId: String(cohort._id),
      cohortName: nameOf(cohort),
      unitId: String(unit._id),
      unitName: unit.name,
      unitCode: unit.code,
      waiting: 0,
      action: 0,
    };
    row[what]++;
    rows.set(key, row);
  };
  for (const file of waiting) count(file, "waiting");
  for (const check of open) if (check.status === "action") count(check, "action");

  const verifying = cohorts
    .filter((c) => c.isActive && isPerson(user, c.verifier))
    .map((c) => {
      const own = open.filter((v) => cohortOf.get(String(v.trainee)) === String(c._id));
      return {
        cohortId: String(c._id),
        cohortName: nameOf(c),
        picked: own.filter((v) => v.status === "picked").length,
        action: own.filter((v) => v.status === "action").length,
      };
    });
  res.json({
    rows: [...rows.values()].sort((a, b) => a.cohortName.localeCompare(b.cohortName) || a.unitCode.localeCompare(b.unitCode)),
    verifying: verifying.sort((a, b) => a.cohortName.localeCompare(b.cohortName)),
  });
});

// ---------- A cohort ----------

// GET /api/portfolio/cohorts/:cohortId — every trainee against every unit, with what is missing.
router.get("/cohorts/:cohortId", staffOnly, async (req, res) => {
  const { cohort, programme, name } = await findCohort(req.params.cohortId);
  if (!seesCohort(req.user!, cohort)) {
    throw new ApiError(403, "Only admins, the principal, and this cohort's coordinator and internal verifier can see all its evidence.");
  }
  const units = await unitsOf(programme._id);
  const trainees = await loadCohortEvidence(cohort._id, units);
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    modules: programme.modules,
    currentModule: cohort.currentModule,
    units: units.map((unit) => ({ ...unitView(unit), itemCount: checklistOf(unit).length })),
    trainees: trainees.map(({ units: cells, ...t }) => ({
      ...t,
      cells: Object.fromEntries(cells.map((c) => [c.unitId, { ...c.summary, verification: c.verification }])),
    })),
  });
});

// One unit in one cohort. Its trainer may see it too.
async function openUnit(params: { cohortId?: unknown; unitId?: unknown }, user: Express.Request["user"] & object) {
  const { cohort, name } = await findCohort(params.cohortId);
  const unit = await Unit.findOne({ _id: params.unitId, programme: cohort.programme } as Record<string, unknown>).catch(() => null);
  if (!unit) throw new ApiError(404, "That unit is not in this cohort's programme.");
  const isTrainer = await isTrainerOf(user, cohort._id, unit._id);
  if (!isTrainer && !seesCohort(user, cohort)) throw new ApiError(403, "You don't train this unit in this cohort.");
  return { cohort, unit, name, canPick: isPerson(user, cohort.verifier) && !isTrainer };
}

router.get("/cohorts/:cohortId/units/:unitId", staffOnly, async (req, res) => {
  const { cohort, unit, name, canPick } = await openUnit(req.params, req.user!);
  const [trainees, { samplePercent }] = await Promise.all([loadCohortEvidence(cohort._id, [unit]), loadSettings()]);
  res.json({
    cohortId: cohort.id,
    cohortName: name,
    unit: unitView(unit),
    itemCount: checklistOf(unit).length,
    canPick,
    samplePercent,
    trainees: trainees.map(({ units: [cell], ...t }) => ({ ...t, ...cell.summary, verification: cell.verification })),
  });
});

// Picks trainees at random, so the sample isn't chosen by anyone. Only complete portfolios are picked.
router.post("/cohorts/:cohortId/units/:unitId/sample", staffOnly, async (req, res) => {
  const { cohort, unit, name, canPick } = await openUnit(req.params, req.user!);
  if (!canPick) throw new ApiError(403, "Only the cohort's internal verifier can pick the sample, and not for a unit they train.");
  const [trainees, { samplePercent }] = await Promise.all([loadCohortEvidence(cohort._id, [unit]), loadSettings()]);
  const already = trainees.filter((t) => t.units[0].verification).length;
  const needed = sampleShortfall(trainees.length, samplePercent, already);
  if (needed === 0) {
    throw new ApiError(400, trainees.length === 0 ? "This cohort has no trainees." : `The sample already has ${already} of ${trainees.length} trainees, which is at least ${samplePercent}%.`);
  }
  const ready = trainees.filter(({ units: [cell] }) => cell.summary.complete && !cell.verification && !cell.files.some((f) => isPerson(req.user!, f.decidedBy)));
  if (ready.length === 0) throw new ApiError(400, "No other trainee's evidence is complete yet, so there is nobody to pick.");
  const picked = pickRandom(ready, needed);
  await Verification.insertMany(picked.map((t) => ({ trainee: t.id, unit: unit._id, cohort: cohort._id, status: "picked", verifier: req.user!._id })));
  res.locals.auditLabel = `${name}: ${unit.name}, ${picked.length} picked`;
  const rest = needed - picked.length;
  const people = (n: number) => `${n} ${n === 1 ? "trainee" : "trainees"}`;
  res.json({ message: `Picked ${people(picked.length)}.${rest > 0 ? ` ${rest} more needed once more evidence is complete.` : ""}` });
});

// ---------- One trainee's evidence ----------

// Names of the staff in these records. The super admin and deleted accounts have none: other
// admins must not learn of the super admin.
async function namesOf(ids: unknown[]) {
  const users = await User.find({ _id: { $in: ids }, isSuperAdmin: { $ne: true } } as Record<string, unknown>).select("firstName lastName").lean();
  return new Map(users.map((u) => [String(u._id), `${u.firstName} ${u.lastName}`]));
}

function itemViews(items: ChecklistItem[], evidence: EvidenceRecord[], names: Map<string, string>, traineeUserId: unknown) {
  return items.map((item) => ({
    ...item,
    status: itemStatus(item.id, evidence),
    files: evidence
      .filter((e) => String(e.item) === item.id)
      .map((e) => ({
        id: String(e._id),
        name: e.name,
        mimeType: e.mimeType,
        size: e.size,
        status: e.status,
        comment: e.comment,
        uploadedAt: e.createdAt,
        byTrainee: String(e.uploadedBy) === String(traineeUserId),
        uploadedByName: names.get(String(e.uploadedBy)),
        decidedByName: e.decidedBy ? names.get(String(e.decidedBy)) : undefined,
      })),
  }));
}

router.get("/trainees/:traineeId/units/:unitId", staffOnly, async (req, res) => {
  const p = await openPortfolio(req.params.traineeId, req.params.unitId, req.user!);
  const names = await namesOf([...p.evidence.flatMap((e) => [e.uploadedBy, e.decidedBy]), p.verification?.verifier]);
  res.json({
    trainee: { id: p.trainee.id, name: personName(p.trainee), admissionNo: p.trainee.admissionNo },
    unit: unitView(p.unit),
    cohortId: p.cohort?.id,
    items: itemViews(p.items, p.evidence, names, p.trainee.user),
    summary: summarise(p.items, p.evidence),
    locked: p.locked,
    canUpload: p.canUpload,
    canDecide: p.canDecide,
    canVerify: p.canVerify,
    // Told to a verifier who may not sign this one off.
    ownWork: p.isVerifier && p.judgedIt,
    canWithdraw: canWithdraw(p, req.user!),
    verification: p.verification && {
      status: p.verification.status,
      comment: p.verification.comment,
      checkedAt: p.verification.checkedAt,
      verifierName: names.get(String(p.verification.verifier)),
    },
  });
});

// GET /api/portfolio/mine — a trainee's own evidence in every unit, or the progress of a guardian's
// trainees. Guardians can't open the files, which may show other people.
router.get("/mine", requireRole("trainee", "guardian"), async (req, res) => {
  const isTrainee = req.user!.role === "trainee";
  const trainees = await Trainee.find((isTrainee ? { user: req.user!._id } : { guardians: req.user!._id }) as Record<string, unknown>).sort({ firstName: 1 });
  const { traineeUploads } = await loadSettings();
  const portfolios = await Promise.all(
    trainees.map(async (t) => {
      const cohort = await Cohort.findById(t.cohort);
      const [programme, units, evidence, checks] = await Promise.all([
        Programme.findById(cohort?.programme),
        cohort ? unitsOf(cohort.programme) : [],
        findEvidence({ trainee: t._id }),
        findVerifications({ trainee: t._id, status: "agreed" }),
      ]);
      const names = await namesOf(isTrainee ? evidence.flatMap((e) => [e.uploadedBy, e.decidedBy]) : []);
      const signedOff = new Set(checks.map((c) => String(c.unit)));
      return {
        traineeId: t.id as string,
        name: personName(t),
        admissionNo: t.admissionNo,
        modules: programme?.modules ?? [],
        currentModule: cohort?.currentModule ?? 1,
        units: units
          .filter((unit) => checklistOf(unit).length > 0)
          .map((unit) => {
            const own = evidence.filter((e) => String(e.unit) === String(unit._id));
            const items = itemViews(checklistOf(unit), own, names, t.user);
            const locked = signedOff.has(String(unit._id));
            return {
              unit: unitView(unit),
              items: isTrainee ? items : items.map((item) => ({ ...item, files: [] })),
              summary: summarise(checklistOf(unit), own),
              locked,
              canUpload: isTrainee && traineeUploads && !locked, // one who has left can't log in
            };
          }),
      };
    }),
  );
  res.json({ uploadsOpen: traineeUploads, portfolios });
});

// ---------- Files ----------

// POST .../files?name=apron.jpg — the request body is the file itself.
router.post(
  "/trainees/:traineeId/units/:unitId/items/:itemId/files",
  requireRole("admin", "staff", "trainee"),
  express.raw({ type: [...EVIDENCE_TYPES], limit: MAX_BODY_BYTES }),
  async (req, res) => {
    const { name } = nameSchema.parse(req.query);
    const p = await openPortfolio(req.params.traineeId, req.params.unitId, req.user!);
    if (!p.canUpload) {
      if (p.locked) throw new ApiError(400, p.locked);
      throw new ApiError(403, p.isHers ? "Uploading is not open to trainees yet. Give your evidence to your trainer." : "Only this unit's trainer or an admin can add evidence.");
    }
    const item = p.items.find((i) => i.id === req.params.itemId);
    if (!item) throw new ApiError(404, "The checklist has changed. Reload the page.");

    const data: unknown = req.body;
    if (!Buffer.isBuffer(data) || data.length === 0) throw new ApiError(400, "Upload a photo (JPG, PNG or WebP) or a PDF.");
    const mimeType = (req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
    if (!looksLike(mimeType, data)) throw new ApiError(400, "This file doesn't look like the type its name says.");
    const max = mimeType === "application/pdf" ? MAX_PDF_BYTES : MAX_PHOTO_BYTES;
    if (data.length > max) throw new ApiError(413, `This file is too large. Photos can be at most ${MAX_PHOTO_BYTES / 1024 / 1024} MB and PDFs ${MAX_PDF_BYTES / 1024 / 1024} MB.`);
    if (p.evidence.filter((e) => String(e.item) === item.id).length >= MAX_FILES_PER_ITEM) {
      throw new ApiError(400, `${item.name} already has ${MAX_FILES_PER_ITEM} files. Delete one first.`);
    }
    const [{ limitMb }, used] = await Promise.all([loadSettings(), storageUsed()]);
    if (used.bytes + data.length > limitMb * 1024 * 1024) throw new ApiError(507, "The space for evidence is full. Please tell the college office.");

    // The file first: a record must never point to a file that isn't there.
    const id = new Types.ObjectId();
    await EvidenceFile.create({ _id: id, data });
    try {
      await Evidence.create({
        _id: id,
        trainee: p.trainee._id,
        unit: p.unit._id,
        cohort: p.cohort!._id,
        item: item.id,
        name,
        mimeType,
        size: data.length,
        uploadedBy: req.user!._id,
        // A trainer who uploads it has seen it, so it needs no second check.
        ...(p.judges ? { status: "accepted", decidedBy: req.user!._id } : { status: "waiting" }),
      } as Record<string, unknown>);
    } catch (err) {
      await EvidenceFile.deleteOne({ _id: id });
      throw err;
    }
    res.locals.auditLabel = `${p.label}, ${item.name}`;
    res.status(201).json({ id: String(id), message: "Uploaded." });
  },
);

async function openFile(id: unknown, user: Express.Request["user"] & object): Promise<{ file: EvidenceRecord; p: Portfolio }> {
  const [file] = await findEvidence({ _id: id }).catch(() => []);
  if (!file) throw new ApiError(404, "File not found.");
  return { file, p: await openPortfolio(file.trainee, file.unit, user) };
}

router.get("/files/:id", requireRole("admin", "staff", "trainee"), async (req, res) => {
  const { file } = await openFile(req.params.id, req.user!);
  const stored = await EvidenceFile.findById(file._id);
  if (!stored) throw new ApiError(404, "File not found.");
  res.set("Cache-Control", "private, max-age=3600"); // a file never changes, only its status
  res.set("Content-Disposition", `inline; filename="${file.name.replace(/[^\w .-]/g, "_")}"`);
  res.type(file.mimeType).send(stored.data);
});

// Accepts or returns a file. Either can be changed later, until the verifier signs off.
router.post("/files/:id/decision", staffOnly, async (req, res) => {
  const { accept, comment } = decisionSchema.parse(req.body);
  const { file, p } = await openFile(req.params.id, req.user!);
  if (!p.canDecide) throw p.locked ? new ApiError(400, p.locked) : new ApiError(403, "Only this unit's trainer or an admin can accept evidence.");
  const status = accept ? "accepted" : "returned";
  const change = { $set: { status, decidedBy: req.user!._id, ...(comment ? { comment } : {}) }, ...(comment ? {} : { $unset: { comment: 1 } }) };
  const done = await Evidence.updateOne({ _id: file._id, status: file.status } as Record<string, unknown>, change as Record<string, unknown>);
  if (done.matchedCount === 0) throw new ApiError(409, "Someone else checked this file a moment ago. Reload the page.");
  res.locals.auditLabel = `${p.label}, ${file.name}: ${status}`;
  res.json({ message: accept ? "Accepted." : "Returned to the trainee." });
});

// A trainee may take back her own upload until it is accepted. Trainers and admins may delete any.
router.delete("/files/:id", requireRole("admin", "staff", "trainee"), async (req, res) => {
  const { file, p } = await openFile(req.params.id, req.user!);
  if (p.locked) throw new ApiError(400, p.locked);
  if (!p.judges) {
    if (!p.isHers || !isPerson(req.user!, file.uploadedBy)) throw new ApiError(403, "You can't delete this file.");
    if (file.status === "accepted") throw new ApiError(400, "This file has been accepted. Ask your trainer if it should be changed.");
  }
  await deleteEvidence({ _id: file._id });
  res.locals.auditLabel = `${p.label}, ${file.name}`;
  res.json({ message: "File deleted." });
});

// ---------- The internal verifier's sign-off ----------

const canWithdraw = (p: Portfolio, user: Express.Request["user"] & object) => Boolean(p.verification) && (user.role === "admin" || p.isVerifier);

router.put("/trainees/:traineeId/units/:unitId/verification", staffOnly, async (req, res) => {
  const { agreed, comment } = verificationSchema.parse(req.body);
  const p = await openPortfolio(req.params.traineeId, req.params.unitId, req.user!);
  if (!p.canVerify) {
    throw new ApiError(403, p.isVerifier ? "You trained or judged this work, so someone else must verify it." : "Only the cohort's internal verifier can sign this off.");
  }
  if (p.verification?.status === "agreed") throw new ApiError(400, "This is signed off already. Withdraw the sign-off first to change it.");
  if (agreed && !summarise(p.items, p.evidence).complete) throw new ApiError(400, "Some evidence is still missing or not checked, so this can't be signed off.");
  await Verification.findOneAndUpdate(
    { trainee: p.trainee._id, unit: p.unit._id } as Record<string, unknown>,
    {
      $set: { cohort: p.cohort!._id, status: agreed ? "agreed" : "action", verifier: req.user!._id, checkedAt: new Date(), ...(comment ? { comment } : {}) },
      ...(comment ? {} : { $unset: { comment: 1 } }),
    } as Record<string, unknown>,
    { upsert: true },
  );
  res.locals.auditLabel = `${p.label}: ${agreed ? "signed off" : "needs action"}`;
  res.json({ message: agreed ? "Signed off. The evidence is now locked." : "Sent back to the trainer." });
});

// Takes back a sign-off, or takes a trainee out of the sample.
router.delete("/trainees/:traineeId/units/:unitId/verification", staffOnly, async (req, res) => {
  const p = await openPortfolio(req.params.traineeId, req.params.unitId, req.user!);
  if (!p.verification) throw new ApiError(404, "This has not been picked or signed off.");
  if (!canWithdraw(p, req.user!)) throw new ApiError(403, "Only the cohort's internal verifier or an admin can do this.");
  await Verification.deleteOne({ _id: p.verification._id });
  // The audit log keeps what it was.
  res.locals.auditLabel = `${p.label} (was ${p.verification.status})`;
  res.json({ message: p.verification.status === "agreed" ? "Sign-off withdrawn. The evidence can be changed again." : "Taken out of the sample." });
});

export default router;
