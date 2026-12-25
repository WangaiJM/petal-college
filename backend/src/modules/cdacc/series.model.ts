import { Schema, model } from "mongoose";

// One of CDACC's assessment series, e.g. "July/August 2027". Its dates are typed in from CDACC's
// notice and can be changed when CDACC moves them. Dates are kept as YYYY-MM-DD.
const seriesSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    opens: { type: String }, // registration
    closes: { type: String, required: true }, // the last day of registration
    starts: { type: String }, // assessment
    ends: { type: String },
    note: { type: String, trim: true },
  },
  { timestamps: true },
);

export const Series = model("Series", seriesSchema);

export type SeriesRecord = {
  _id: unknown;
  name: string;
  opens?: string | null;
  closes: string;
  starts?: string | null;
  ends?: string | null;
  note?: string | null;
};

export function seriesView(s: SeriesRecord) {
  return {
    id: String(s._id),
    name: s.name,
    opens: s.opens ?? undefined,
    closes: s.closes,
    starts: s.starts ?? undefined,
    ends: s.ends ?? undefined,
    note: s.note ?? undefined,
  };
}
