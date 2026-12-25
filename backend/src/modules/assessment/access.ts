import { isPrincipal } from "../../middleware/auth.js";
import type { UserDoc } from "../users/user.model.js";

// Who can see all of a cohort's results: admins, the principal, and the cohort's coordinator.
export function seesResults(user: UserDoc, cohort: { coordinator?: unknown } | null | undefined) {
  return isPrincipal(user) || (user.role === "staff" && Boolean(cohort?.coordinator) && String(cohort?.coordinator) === user.id);
}
