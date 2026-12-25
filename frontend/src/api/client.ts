// Small helper for calling the backend API.
// Usage: const data = await api<{ users: User[] }>("/users");
//        await api("/auth/login", { method: "POST", body: { login, password } });

export const API_BASE = import.meta.env.VITE_API_URL ?? "/api";

const NOT_RESPONDING = "The college server is not responding right now. Please try again in a few minutes.";

export class ApiRequestError extends Error {
  status: number;
  details: { field: string; message: string }[];

  constructor(status: number, message: string, details: { field: string; message: string }[] = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type ApiOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
};

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  return send<T>(path, {
    method: options.method ?? "GET",
    headers: { ...options.headers, ...(options.body ? { "Content-Type": "application/json" } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
}

// Sends a file as the request body (e.g. a picture for an announcement), with its own type.
// Usage: await uploadFile<{ media: Media }>(`/media?name=${encodeURIComponent(file.name)}`, file);
export async function uploadFile<T = unknown>(path: string, file: Blob, headers?: Record<string, string>): Promise<T> {
  return send<T>(path, { method: "POST", headers: { ...headers, "Content-Type": file.type }, body: file });
}

async function send<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, credentials: "include" }); // send the login cookie
  } catch {
    throw new ApiRequestError(0, "Cannot reach the server. Check your connection and try again.");
  }

  const data = await response.json().catch(() => null);

  // While no API is running, the web host answers with the website's own page instead of data.
  // That must count as a failure: the visitor would be told a lost message was sent.
  if (response.ok && data === null) throw new ApiRequestError(503, NOT_RESPONDING);

  // The portal was closed for maintenance: pages showing it check again at once.
  if (response.status === 503 && data?.maintenance) window.dispatchEvent(new Event("portal-maintenance")); // MAINTENANCE_EVENT

  // 502/503/504 come from the proxy or host when the backend itself is down.
  if ([502, 503, 504].includes(response.status) && !data?.error) {
    throw new ApiRequestError(response.status, NOT_RESPONDING);
  }

  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      data?.error ?? "Something went wrong. Please try again.",
      data?.details ?? [],
    );
  }

  return data as T;
}
