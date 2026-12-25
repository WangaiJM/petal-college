// Fee reminders to everyone who owes at least a chosen amount, at most once a week.
import { ApiError } from "../../utils/ApiError.js";
import type { UserDoc } from "../users/user.model.js";
import { emailReminder, recipientsOf } from "./feeEmails.js";
import { FeeReminder } from "./feeReminder.model.js";
import { feeTraineeView, findFeeTrainees, totalsOf } from "./statement.js";

const WAIT_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

// Those still at the college. Whoever has left is chased by phone.
export async function planReminders(minBalance: number) {
  const trainees = await findFeeTrainees({ status: { $in: ["active", "deferred"] } });
  const [totals, recipients] = await Promise.all([totalsOf(trainees.map((t) => t._id)), recipientsOf(trainees)]);
  return trainees
    .map((trainee) => ({ trainee, balance: totals(trainee._id).balance, recipients: recipients.get(String(trainee._id)) ?? [] }))
    .filter((row) => row.balance >= minBalance);
}

export async function reminderPreview(minBalance: number) {
  const plan = await planReminders(minBalance);
  const last = await FeeReminder.findOne().sort({ createdAt: -1 }).lean();
  const next = last ? last.createdAt.getTime() + WAIT_DAYS * DAY : 0;
  return {
    rows: plan.map(({ trainee, balance, recipients }) => ({ ...feeTraineeView(trainee), balance, emails: recipients.length })),
    last: last ? { at: last.createdAt, trainees: last.trainees, emails: last.emails, minBalance: last.minBalance } : undefined,
    canSendAt: next > Date.now() ? new Date(next) : undefined,
  };
}

export async function sendReminders(minBalance: number, sentBy: UserDoc) {
  const plan = (await planReminders(minBalance)).filter((row) => row.recipients.length > 0);
  if (plan.length === 0) throw new ApiError(400, "Nobody who owes that much has an email address.");
  const emails = plan.reduce((sum, row) => sum + row.recipients.length, 0);

  // Saved before the emails go, so of two people pressing at once only the first one sends.
  const reminder = await FeeReminder.create({ minBalance, trainees: plan.length, emails, sentBy: sentBy._id });
  const recent = await FeeReminder.findOne({ createdAt: { $gt: new Date(Date.now() - WAIT_DAYS * DAY) } }).sort({ createdAt: 1, _id: 1 });
  if (recent && recent.id !== reminder.id) {
    await reminder.deleteOne();
    throw new ApiError(429, `Reminders were sent less than ${WAIT_DAYS} days ago.`);
  }
  for (const row of plan) await emailReminder(row.trainee, row.recipients, row.balance, `fee-reminder-${reminder.id}`);
  return { trainees: plan.length, emails };
}
