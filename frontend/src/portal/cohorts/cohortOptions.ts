export const intakeMonths = [
  { value: 1, label: "January" },
  { value: 5, label: "May" },
  { value: 9, label: "September" },
];

export const yearsOfStudy = [1, 2, 3, 4];

export function intakeName(month: number, year: number) {
  return `${intakeMonths.find((m) => m.value === month)?.label ?? ""} ${year}`;
}
