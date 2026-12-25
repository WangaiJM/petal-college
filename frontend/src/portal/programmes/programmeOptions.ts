import type { Programme, ProgrammeType, UnitKind } from "../../api/types";

export const programmeTypes: { value: ProgrammeType; label: string }[] = [
  { value: "cdacc", label: "TVET CDACC" },
  { value: "short", label: "College short course" },
];

// The levels a vocational college teaches.
export const cdaccLevels = [3, 4, 5, 6];

export const maxModules = 12; // same as the backend

export const unitKinds: { value: UnitKind; label: string }[] = [
  { value: "basic", label: "Basic" },
  { value: "common", label: "Common" },
  { value: "core", label: "Core" },
];

export function kindName(kind: UnitKind) {
  return unitKinds.find((k) => k.value === kind)?.label ?? kind;
}

// "CDACC Level 6" or "Short course"
export function levelName(programme: Programme) {
  return programme.type === "cdacc" ? `CDACC Level ${programme.level}` : "Short course";
}

// "Module 2: Networking", or "Module 2" when it has no name.
export function moduleName(modules: string[], number: number) {
  const name = modules[number - 1];
  return name ? `Module ${number}: ${name}` : `Module ${number}`;
}

export function durationName(months?: number) {
  if (!months) return "";
  if (months % 12 === 0) return months === 12 ? "1 year" : `${months / 12} years`;
  return months === 1 ? "1 month" : `${months} months`;
}
