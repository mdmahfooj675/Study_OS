import { useAuthStore } from "@/store/authStore";
import type { AuthTokenResponse } from "@/types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export function hasSessionHint(): boolean {
  return Boolean(useAuthStore.getState().csrfToken || readCookie("studyos_csrf"));
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const csrf = useAuthStore.getState().csrfToken || readCookie("studyos_csrf");
      const headers: Record<string, string> = {};
      if (csrf) headers["X-CSRF-Token"] = csrf;

      const resp = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers,
      });

      if (!resp.ok) {
        useAuthStore.getState().clearSession();
        return null;
      }

      const data: AuthTokenResponse = await resp.json();
      useAuthStore.getState().setSession(data.user, data.access_token, data.csrf_token);
      return data.access_token;
    } catch {
      useAuthStore.getState().clearSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions extends RequestInit {
  skipAuthRetry?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuthRetry = false, headers: customHeaders, body, ...rest } = options;
  const token = useAuthStore.getState().accessToken;
  const isFormData = body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(customHeaders as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    body,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && !skipAuthRetry && !path.startsWith("/auth/login") && !path.startsWith("/auth/register") && !path.startsWith("/auth/refresh")) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      headers["Authorization"] = `Bearer ${newToken}`;
      response = await fetch(`${API_BASE}${path}`, {
        ...rest,
        body,
        headers,
        credentials: "include",
      });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const errPayload = isJson && data?.error ? data.error : null;
    throw new ApiError(
      response.status,
      errPayload?.code || "REQUEST_FAILED",
      errPayload?.message || (typeof data === "string" ? data : "Something went wrong."),
      errPayload?.details
    );
  }

  return data as T;
}
