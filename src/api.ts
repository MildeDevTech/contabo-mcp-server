import { randomUUID } from "node:crypto";
import { API_BASE_URL } from "./constants.js";
import { getAccessToken } from "./auth.js";

function httpErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return "Authentication expired or invalid. The server will retry the token automatically.";
    case 403:
      return "Permission denied. Check your Contabo API user permissions.";
    case 404:
      return "Resource not found. Verify the ID is correct.";
    case 409:
      return "Conflict: the resource is in a state that prevents this operation.";
    case 429:
      return "Rate limit exceeded. Wait a moment before retrying.";
    default:
      return `Contabo API returned HTTP ${status}.`;
  }
}

class ApiError extends Error {
  constructor(readonly status: number, detail?: string) {
    const base = httpErrorMessage(status);
    super(detail ? `${base} Detail: ${detail}` : base);
  }
}

export async function apiRequest<T>(
  method: string,
  path: string,
  signal: AbortSignal,
  params?: Record<string, string | number>,
  body?: unknown
): Promise<T> {
  const token = await getAccessToken(signal);
  const url = new URL(`${API_BASE_URL}/${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "x-request-id": randomUUID(),
    Accept: "application/json",
  };

  const init: RequestInit = {
    method,
    headers,
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new Error("Contabo API did not respond within 30 seconds. Try again.");
    }
    throw error;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

export interface PaginatedResponse<T> {
  data: T[];
  _pagination: {
    size: number;
    totalElements: number;
    totalPages: number;
    page: number;
  };
}

export function formatPagination(p: { size: number; totalElements: number; totalPages: number; page: number }): string {
  return `Page ${p.page}/${p.totalPages} (${p.totalElements} total, ${p.size} per page)`;
}
