import type { Role } from "../../auth/authContext";

// Roles an admin can pick from, with the names shown on screen.
export const roleOptions: { value: Role; label: string }[] = [
  { value: "staff", label: "Staff" },
  { value: "trainee", label: "Trainee" },
  { value: "guardian", label: "Guardian" },
  { value: "admin", label: "Administrator" },
];
