import { parseOptionalApiResponse } from "./api.ts";
import { buildApiUrl } from "./apiConfig.ts";
import {
  clearStoredSession,
  getAccessToken,
  getRefreshToken,
  loadStoredUser,
  isTokenExpired,
  SessionResponse,
  storeSession,
} from "./session.ts";

export const AUTH_REDIRECT_ERROR = "__AUTH_REDIRECT__";

let refreshPromise: Promise<string> | null = null;

const redirectToLogin = (): never => {
  clearStoredSession();

  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.assign("/login");
  }

  throw new Error(AUTH_REDIRECT_ERROR);
};

const createRequestInit = (init: RequestInit, token: string): RequestInit => {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  return {
    ...init,
    headers,
  };
};

const refreshSession = async (): Promise<string> => {
  const refreshToken = getRefreshToken();
  const userId = loadStoredUser().id;

  if (!refreshToken) {
    return redirectToLogin();
  }

  if (!refreshPromise) {
    const renew = async () => {
      // Another tab may already have rotated this single-use token.
      if (refreshToken !== getRefreshToken()) {
        const current = getAccessToken();
        if (loadStoredUser().id === userId && current && !isTokenExpired(current)) return current;
        throw new Error("Session modifiée");
      }
      const response = await fetch(buildApiUrl("/api/users/refresh"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      });

      const payload = await parseOptionalApiResponse<SessionResponse>(response);

      if (refreshToken !== getRefreshToken()) throw new Error("Session modifiée");
      if (response.status === 429 || response.status >= 500) throw new Error("Connexion temporairement indisponible");
      if (!response.ok || !payload) {
        return redirectToLogin();
      }

      const user = storeSession(payload);
      const nextToken = getAccessToken();

      if (!user.email || !nextToken) {
        return redirectToLogin();
      }

      return nextToken;
    };
    refreshPromise = (navigator.locks ? navigator.locks.request("session-refresh", renew) : renew()).finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

const getValidAccessToken = async (): Promise<string> => {
  const accessToken = getAccessToken();

  if (accessToken && !isTokenExpired(accessToken)) {
    return accessToken;
  }

  return refreshSession();
};

export const fetchWithAuth = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
  const requestUrl = typeof input === "string" ? buildApiUrl(input) : input;
  let accessToken = await getValidAccessToken();
  let response = await fetch(requestUrl, createRequestInit(init, accessToken));

  if (response.status !== 401) {
    return response;
  }

  accessToken = await refreshSession();
  response = await fetch(requestUrl, createRequestInit(init, accessToken));

  if (response.status === 401) {
    return redirectToLogin();
  }

  return response;
};
