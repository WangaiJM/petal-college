// The public website: what admins have changed on its pages, and the courses on the Programs page.
// Anyone can read it (the website needs it); only admins can change it. A save goes live at once.
import { Router } from "express";
import { z } from "zod";
import { isSuperAdmin, requireAuth, requireRole } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { FeeStructure } from "../fees/feeStructure.model.js";
import { Programme } from "../programmes/programme.model.js";
import { courseFees, durationText, type TermFees } from "./courseFees.js";
import { PageContent, SITE_PAGES } from "./pageContent.model.js";

const router = Router();
const adminOnly = [requireAuth, requireRole("admin")];

// The website decides which fields a page has; here only the general shape is checked:
// each field is text, or a list of items whose fields are text (e.g. partners).
const fieldKey = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,39}$/, "Unknown field name");
const text = z.string().max(20000, "Text is too long");
const listItem = z.record(fieldKey, text).refine((item) => Object.keys(item).length <= 20, "Too many fields");
const contentSchema = z
  .record(fieldKey, z.union([text, z.array(listItem).max(60, "A list can have at most 60 items")]))
  .refine((content) => Object.keys(content).length <= 100, "Too many fields");
const saveSchema = z.object({ content: contentSchema });

type PageRecord = {
  page: string;
  content?: Record<string, unknown>;
  previous?: Record<string, unknown>;
  updatedAt?: Date;
  updatedBy?: { firstName?: string; lastName?: string; isSuperAdmin?: boolean } | null;
};

function pageId(value: unknown) {
  const page = SITE_PAGES.find((p) => p === value);
  if (!page) throw new ApiError(404, "Unknown page.");
  return page;
}

async function findPage(page: (typeof SITE_PAGES)[number]) {
  return (await PageContent.findOne({ page }).lean()) as unknown as PageRecord | null;
}

// ---------- Public ----------

// GET /api/site/pages/home — the fields an admin has changed (empty when none).
router.get("/pages/:page", async (req, res) => {
  const doc = await findPage(pageId(req.params.page));
  res.set("Cache-Control", "no-cache"); // edits must show straight away
  res.json({ content: doc?.content ?? {} });
});

// GET /api/site/courses — the programmes offered now, with what the first year costs.
router.get("/courses", async (_req, res) => {
  const programmes = await Programme.find({ isActive: true, onWebsite: { $ne: false } }).sort({ name: 1 }).lean();
  const ids = programmes.map((p) => p._id);
  const structures = await FeeStructure.find({ programme: { $in: ids }, yearOfStudy: 1 }).lean();
  res.set("Cache-Control", "no-cache");
  res.json({
    courses: programmes.map((p) => ({
      id: String(p._id),
      name: p.name,
      level: p.level ?? undefined,
      duration: durationText(p.durationMonths),
      description: p.description ?? "",
      picture: p.picture ?? "",
      fees: courseFees(structures.filter((s) => String(s.programme) === String(p._id)) as unknown as TermFees[], p.type === "short"),
    })),
  });
});

// ---------- Admins ----------

// GET /api/site/pages — when each page was last changed and by whom.
router.get("/pages", ...adminOnly, async (req, res) => {
  const docs = (await PageContent.find().populate("updatedBy", "firstName lastName isSuperAdmin").lean()) as unknown as PageRecord[];
  res.json({
    pages: docs.map((d) => {
      // To other admins the super admin doesn't exist, so their name is left out.
      const by = d.updatedBy && (!d.updatedBy.isSuperAdmin || isSuperAdmin(req.user)) ? d.updatedBy : null;
      return {
        page: d.page,
        changedFields: Object.keys(d.content ?? {}).length,
        canUndo: Boolean(d.previous),
        updatedAt: d.updatedAt,
        updatedByName: by ? `${by.firstName} ${by.lastName}` : undefined,
      };
    }),
  });
});

// PUT /api/site/pages/home { content } — replaces the page's changes. { content: {} } restores the original.
router.put("/pages/:page", ...adminOnly, async (req, res) => {
  const page = pageId(req.params.page);
  const { content } = saveSchema.parse(req.body);
  const existing = await findPage(page);
  const isEmpty = Object.keys(content).length === 0;
  await PageContent.updateOne(
    { page },
    { $set: { content, previous: existing?.content ?? {}, updatedBy: req.user!._id } },
    { upsert: true },
  );
  res.locals.auditLabel = page;
  res.json({ content, message: isEmpty ? "The original page is back. It is live now." : "Page saved. It is live now." });
});

// POST /api/site/pages/home/undo — swaps the page back to how it was before the last save.
// Pressing it again swaps back, so an undo can itself be undone.
router.post("/pages/:page/undo", ...adminOnly, async (req, res) => {
  const page = pageId(req.params.page);
  const existing = await findPage(page);
  if (!existing?.previous) throw new ApiError(400, "There is no earlier version of this page to go back to.");
  await PageContent.updateOne(
    { page },
    { $set: { content: existing.previous, previous: existing.content ?? {}, updatedBy: req.user!._id } },
  );
  res.locals.auditLabel = page;
  res.json({ content: existing.previous, message: "Last save undone. The earlier version is live now." });
});

export default router;
