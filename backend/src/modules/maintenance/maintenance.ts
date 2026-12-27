// Maintenance mode: the super admin closes the portal for everyone else while work is done
// (e.g. importing data or checking an update). The public website stays open.
// While it is on:
// - the super admin uses the portal as normal;
// - everyone else's portal requests get 503 { maintenance: true }, and they can't log in;
// - the public website's pages, pictures, news and events still load; the contact and application forms say to try later.
import type { NextFunction, Request, Response } from "express";
import { Schema, model } from "mongoose";
import { optionalUser } from "../../middleware/auth.js";

// One document, found by its key.
const maintenanceSchema = new Schema(
  {
    key: { type: String, default: "maintenance", unique: true },
    on: { type: Boolean, default: false },
    message: { type: String, trim: true },
    until: { type: String }, // "2027-01-04T18:00", Kenyan time, optional
    changedBy: { type: Schema.Types.ObjectId, ref: "User" },
    changedAt: { type: Date },
  },
  { timestamps: true },
);

export const Maintenance = model("Maintenance", maintenanceSchema, "maintenance");

export type MaintenanceState = { on: boolean; message: string; until?: string; changedAt?: Date };

export const DEFAULT_MESSAGE =
  "We are making improvements to the college portal. Please try again later. The college website is open as usual.";

// Every request checks the state, so it is kept in memory and re-read every 10 seconds
// (in case another copy of the server changed it).
let cached: { state: MaintenanceState; readAt: number } | null = null;

export async function getMaintenance(): Promise<MaintenanceState> {
  if (cached && Date.now() - cached.readAt < 10_000) return cached.state;
  const doc = await Maintenance.findOne({ key: "maintenance" }).lean().catch(() => null);
  const state: MaintenanceState = {
    on: Boolean(doc?.on),
    message: doc?.message || DEFAULT_MESSAGE,
    until: doc?.until || undefined,
    changedAt: doc?.changedAt ?? undefined,
  };
  cached = { state, readAt: Date.now() };
  return state;
}

export async function setMaintenance(data: { on: boolean; message: string; until?: string }, userId: unknown) {
  await Maintenance.updateOne(
    { key: "maintenance" },
    { on: data.on, message: data.message, until: data.until || undefined, changedBy: userId, changedAt: new Date() },
    { upsert: true },
  );
  cached = null;
  return getMaintenance();
}

// Requests that keep working during maintenance. Only reading, apart from
// logging in and out (the login route itself lets only the super admin in).
const OPEN_ALWAYS = [/^\/api\/health$/, /^\/api\/maintenance$/, /^\/api\/auth\/(login|logout)$/];
const OPEN_FOR_READING = [
  /^\/api\/auth\/me$/, // so the site knows who is logged in and can show the right page
  /^\/api\/announcements\/(public|files\/)/,
  /^\/api\/events\/public$/,
  // The website: its edited pages, courses, uploaded files and published albums.
  /^\/api\/site\/(pages\/[a-z]+|courses)$/,
  /^\/api\/media\/[a-f0-9]{24}$/,
  /^\/api\/gallery\/(albums|photos)(\/|$)/,
];

export async function maintenanceGate(req: Request, res: Response, next: NextFunction) {
  const state = await getMaintenance();
  if (!state.on) return next();

  const path = req.path;
  if (OPEN_ALWAYS.some((p) => p.test(path))) return next();
  if (req.method === "GET" && OPEN_FOR_READING.some((p) => p.test(path))) return next();

  const user = await optionalUser(req);
  if (user?.isSuperAdmin) return next();

  // The website's own forms are closed too: say so in their own words.
  const error = /^\/api\/(contact|applications)/.test(path) && !user
    ? "This can't be used while the college system is being updated. Please try again later, or call the college office."
    : closedMessage(state);
  res.status(503).json({ error, maintenance: true });
}

// "The college portal is closed for maintenance until Mon 4 Jan, 6:00 pm."
export function closedMessage(state: MaintenanceState) {
  return `The college portal is closed for maintenance${state.until ? ` until ${kenyanTime(state.until)}` : ""}. Please try again later.`;
}

function kenyanTime(value: string) {
  const date = new Date(`${value}:00+03:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
