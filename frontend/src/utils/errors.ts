import { ApiRequestError } from "../api/client";

// What to tell the user when a request fails: the problem with each field if the backend named
// them, otherwise its message.
export function errorText(err: unknown, fallback: string) {
  if (err instanceof ApiRequestError && err.details.length > 0) {
    return err.details.map((detail) => detail.message).join(". ");
  }
  return err instanceof Error ? err.message : fallback;
}
