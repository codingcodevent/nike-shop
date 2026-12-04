import { getTelegramInitData } from "@/shared/telegram/tgClient";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  bearerToken?: string | null;
}

/**
 * Shared typed HTTP client attaching Telegram initData and optional Bearer token.
 */
export async function apiRequest<T>(url: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, bearerToken, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  const initData = getTelegramInitData();
  if (initData && !headers.has("X-Telegram-Init-Data")) {
    headers.set("X-Telegram-Init-Data", initData);
  }
  if (bearerToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${bearerToken}`);
  }

  let preparedBody: BodyInit | undefined;
  if (body instanceof FormData) {
    preparedBody = body;
  } else if (body !== undefined) {
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    preparedBody = typeof body === "string" ? body : JSON.stringify(body);
  }

  const response = await fetch(url, {
    ...rest,
    headers,
    body: preparedBody,
  });

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const parsed: unknown = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const errRecord = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : null;
    const message =
      (typeof errRecord?.detail === "string" && errRecord.detail) ||
      (typeof errRecord?.message === "string" && errRecord.message) ||
      `HTTP ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return parsed as T;
}
