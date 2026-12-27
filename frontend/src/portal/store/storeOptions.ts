// Choices and helpers for the store pages.
import type { StoreItem, StoreMove } from "../../api/types";
import type { User } from "../../auth/authContext";

// Admins and the storekeeper, as managesStore() in the backend's store.routes.ts.
export const managesStore = (user: User | null) => user?.role === "admin" || (user?.role === "staff" && /\bstore/i.test(user.position ?? ""));

export const kindNames: Record<StoreItem["kind"], string> = { tool: "Tool", material: "Material" };

export const moveNames: Record<StoreMove["kind"], string> = {
  received: "Received",
  issued: "Given out",
  returned: "Came back",
  lost: "Lost or broken",
  count: "Count corrected",
};

// How the move changed the store: "+5", "−2". Something lost had left the store before.
export function changeText({ kind, quantity }: StoreMove) {
  if (kind === "lost") return `(${quantity})`;
  const change = kind === "issued" ? -quantity : quantity;
  return change < 0 ? `−${-change}` : `+${change}`;
}
