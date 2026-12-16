import axios, { AxiosError, type AxiosInstance } from "axios";

/**
 * The single HTTP layer for the app. Pages never call axios directly: they go through
 * the typed modules in src/api, which use the client below (it carries the session token).
 */

/** Set VITE_API_BASE_URL when building for the web (e.g. https://shiny-api.onrender.com/api/v1). */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1";

type TokenGetter = () => string | null;
type UnauthorizedHandler = () => void;

interface ClientHooks {
  getToken: TokenGetter;
  onUnauthorized: UnauthorizedHandler;
}

let hooks: ClientHooks = { getToken: () => null, onUnauthorized: () => {} };

/** Called by AuthProvider so the clients can read the current session. */
export const registerSessionHooks = (next: ClientHooks) => {
  hooks = next;
};

const createClient = (): AxiosInstance => {
  const client = axios.create({ baseURL: API_BASE_URL, timeout: 30_000 });

  client.interceptors.request.use((config) => {
    const token = hooks.getToken();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      // A 401 on an authenticated call means the session is gone (expired, revoked or
      // the password changed): drop it so the UI falls back to the sign-in screen.
      if (error.response?.status === 401 && hooks.getToken()) {
        hooks.onUnauthorized();
      }
      return Promise.reject(error);
    },
  );

  return client;
};

export const api = createClient();

/** The API wraps payloads as `{ status, data }`; return `data`. */
export const unwrap = <T>(response: { data: { data: T } }): T => response.data.data;

/** Turn any thrown value into a message that is safe and useful to show. */
/** The machine-readable reason the API gave (for example EMAIL_NOT_VERIFIED), if any. */
export const getErrorCode = (error: unknown): string | undefined => {
  if (!axios.isAxiosError(error)) return undefined;
  const code = (error.response?.data as { code?: unknown } | undefined)?.code;
  return typeof code === "string" ? code : undefined;
};

export const getErrorMessage = (error: unknown, fallback = "Something went wrong. Please try again."): string => {
  if (axios.isAxiosError(error)) {
    if (!error.response) return "We couldn't reach the server. Check your connection and try again.";
    const message = (error.response.data as { message?: unknown } | undefined)?.message;
    if (typeof message === "string" && message.trim()) return message;
    if (error.response.status === 429) return "Too many attempts. Please wait a moment and try again.";
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};
