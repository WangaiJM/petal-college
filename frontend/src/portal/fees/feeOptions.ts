// Choices and helpers for the fee pages.
import { API_BASE } from "../../api/client";
import type { FeeItem, PaymentMethod } from "../../api/types";
import type { User } from "../../auth/authContext";

// Admins and the bursar, as isFinance() in the backend's middleware/auth.ts.
export function managesFees(user: User | null) {
  return user?.role === "admin" || (user?.role === "staff" && (user.position ?? "").trim().toLowerCase() === "bursar");
}

export const terms = [1, 2, 3];
// January to April is Term 1, May to August Term 2, and September to December Term 3.
export const termNow = () => Math.floor(new Date().getMonth() / 4) + 1;
export const yearNow = () => new Date().getFullYear();
export const feeYears = () => [yearNow() - 1, yearNow(), yearNow() + 1];

// M-Pesa is left out for now. Keep in step with payment.model.ts.
export const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank deposit" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];
export const methodName = (method: PaymentMethod) => paymentMethods.find((m) => m.value === method)?.label ?? method;
export const referenceLabel: Record<PaymentMethod, string> = {
  cash: "Reference (optional)",
  bank: "Bank slip number",
  cheque: "Cheque number",
  other: "Reference (optional)",
};

export const amountText = (amount: number) => amount.toLocaleString("en-KE");
export const kes = (amount: number) => `KES ${amountText(amount)}`;
export const balanceText = (balance: number) => (balance > 0 ? `${kes(balance)} due` : balance < 0 ? `${kes(-balance)} credit` : "Nothing owed");

export const receiptUrl = (paymentId: string) => `${API_BASE}/fees/payments/${paymentId}/receipt.pdf`;
export const statementUrl = (traineeId: string) => `${API_BASE}/fees/trainees/${traineeId}/statement.pdf`;

// Fee items while they are typed: the amount is text, so it can be empty.
export type ItemEdit = { name: string; amount: string };
export const toEdits = (items: FeeItem[]): ItemEdit[] => items.map((i) => ({ name: i.name, amount: String(i.amount) }));
export const toItems = (edits: ItemEdit[]): FeeItem[] => edits.map((e) => ({ name: e.name.trim(), amount: Number(e.amount) }));
export const editsTotal = (edits: ItemEdit[]) => edits.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
