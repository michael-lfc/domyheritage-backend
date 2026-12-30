const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://domy-heritage-backend-cnux.vercel.app/api/v1";

const ACCESS_TOKEN_STORAGE_KEY = "access_token";
const REFRESH_TOKEN_STORAGE_KEY = "refresh_token";
const REFRESH_ENDPOINT = "/user/refresh-token";

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 4;
const INITIAL_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 8_000;
const MAX_RETRY_AFTER_MS = 10_000;
const MAX_WAIT_FOR_CONNECTION_MS = 15_000;

interface ApiErrorResponse {
  message?: string | string[];
  error?: string;
  data?: {
    message?: string | string[];
  };
}

interface RefreshTokenResponse {
  access_token?: string;
  refresh_token?: string;
  message?: string | string[];
  error?: string;
  data?: {
    access_token?: string;
    refresh_token?: string;
    message?: string | string[];
  };
}

interface ApiRequestError extends Error {
  status?: number;
  data?: unknown;
  code?: string;
}

interface RequestResult {
  response: Response;
  data: unknown;
}

interface CachedResponse {
  data: unknown;
  savedAt: number;
}

interface RequestOptions {
  retries?: boolean;
  timeoutMs?: number;
}

interface RefreshResult {
  accessToken: string | null;
  outcome: "success" | "unauthorized" | "network-error" | "server-error";
}

const GET_RESPONSE_CACHE = new Map<string, CachedResponse>();

const MAX_CACHE_ENTRIES = 150;
const MAX_CACHE_AGE_MS = 30 * 60 * 1000;

let refreshPromise: Promise<RefreshResult> | null = null;

const buildUrl = (endpoint: string): string => {
  const sanitizedBase = API_BASE_URL.replace(/\/+$/, "");
  const sanitizedEndpoint = endpoint.replace(/^\/+/, "");

  return `${sanitizedBase}/${sanitizedEndpoint}`;
};

const normalizeEndpoint = (endpoint: string): string =>
  endpoint.replace(/^\/+/, "").split("?")[0];

const isPublicAuthEndpoint = (endpoint: string): boolean => {
  const normalizedEndpoint = normalizeEndpoint(endpoint);

  const publicAuthEndpoints = new Set([
    "user/login",
    "user/signup",
    "user/google",
    "user/verify",
    "user/verify-phone",
    "user/resend-otp",
    "user/forgot-password",
    "user/verify-user",
    "user/reset-password",
    "user/reset-password-phone",
  ]);

  return publicAuthEndpoints.has(normalizedEndpoint);
};

const createApiError = (
  response: Response,
  data: unknown,
): ApiRequestError => {
  const errorData =
    typeof data === "object" && data !== null
      ? (data as ApiErrorResponse)
      : undefined;

  const rawMessage =
    errorData?.message ||
    errorData?.error ||
    errorData?.data?.message ||
    (typeof data === "string" && data
      ? data
      : `Request failed with status ${response.status}`);

  const message = Array.isArray(rawMessage)
    ? rawMessage.join(", ")
    : rawMessage;

  const error = new Error(message) as ApiRequestError;

  error.status = response.status;
  error.data = data;

  return error;
};

const parseResponseData = async (
  response: Response,
): Promise<unknown> => {
  if (response.status === 204 || response.status === 205) {
    return null;
  }

  const contentType = response.headers.get("content-type");

  if (contentType?.includes("application/json")) {
    return response.json();
  }

  return response.text();
};

const isRetryableStatus = (status: number): boolean =>
  status === 408 ||
  status === 425 ||
  status === 429 ||
  status >= 500;

const isSafeToRetry = (method: string): boolean =>
  ["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());

const isAbortError = (error: unknown): boolean =>
  error instanceof Error && error.name === "AbortError";

const isNetworkError = (error: unknown): boolean =>
  error instanceof TypeError;

const isTimeoutError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === "TimeoutError" ||
    (error as ApiRequestError).code === "REQUEST_TIMEOUT");

const isRetryableNetworkError = (error: unknown): boolean =>
  isNetworkError(error) || isTimeoutError(error);

const sleep = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });

const getRetryDelay = (
  attempt: number,
  response?: Response,
): number => {
  const retryAfter = response?.headers.get("Retry-After");

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }

    const retryDate = Date.parse(retryAfter);

    if (!Number.isNaN(retryDate)) {
      return Math.min(
        Math.max(0, retryDate - Date.now()),
        MAX_RETRY_AFTER_MS,
      );
    }
  }

  const exponentialDelay = Math.min(
    INITIAL_RETRY_DELAY_MS * 2 ** (attempt - 1),
    MAX_RETRY_DELAY_MS,
  );

  // Small jitter prevents simultaneous requests from retrying together.
  const jitter = Math.floor(Math.random() * 300);

  return exponentialDelay + jitter;
};

const waitForConnection = async (
  maximumWaitMs = MAX_WAIT_FOR_CONNECTION_MS,
): Promise<boolean> => {
  if (typeof navigator === "undefined" || navigator.onLine) {
    return true;
  }

  console.info(
    "DomyHeritage is offline. Waiting for the connection to return.",
  );

  return new Promise<boolean>((resolve) => {
    let settled = false;

    const finish = (connected: boolean) => {
      if (settled) {
        return;
      }

      settled = true;

      window.clearTimeout(timeoutId);
      window.removeEventListener("online", handleOnline);

      resolve(connected);
    };

    const handleOnline = () => {
      finish(true);
    };

    const timeoutId = window.setTimeout(
      () => finish(navigator.onLine),
      maximumWaitMs,
    );

    window.addEventListener("online", handleOnline, {
      once: true,
    });

    // Handle connectivity returning between the initial check
    // and the registration of the event listener.
    if (navigator.onLine) {
      finish(true);
    }
  });
};

const getCacheKey = (
  url: string,
  method: string,
  accessToken: string | null,
): string => {
  // Keep responses belonging to different authenticated sessions separate.
  return `${method.toUpperCase()}:${url}:${
    accessToken ? `authenticated:${accessToken}` : "anonymous"
  }`;
};

const getCachedResponse = (
  cacheKey: string,
): CachedResponse | null => {
  const cached = GET_RESPONSE_CACHE.get(cacheKey);

  if (!cached) {
    return null;
  }

  if (Date.now() - cached.savedAt > MAX_CACHE_AGE_MS) {
    GET_RESPONSE_CACHE.delete(cacheKey);
    return null;
  }

  return cached;
};

const cacheSuccessfulResponse = (
  cacheKey: string,
  data: unknown,
): void => {
  // Refresh the entry's position so recently used responses survive
  // when the cache reaches its size limit.
  GET_RESPONSE_CACHE.delete(cacheKey);

  GET_RESPONSE_CACHE.set(cacheKey, {
    data,
    savedAt: Date.now(),
  });

  while (GET_RESPONSE_CACHE.size > MAX_CACHE_ENTRIES) {
    const oldestKey = GET_RESPONSE_CACHE.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    GET_RESPONSE_CACHE.delete(oldestKey);
  }
};

const clearCachedAuthenticationResponses = (): void => {
  for (const key of GET_RESPONSE_CACHE.keys()) {
    if (key.includes(":authenticated:")) {
      GET_RESPONSE_CACHE.delete(key);
    }
  }
};

const clearAuthentication = (): void => {
  localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
  localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);

  clearCachedAuthenticationResponses();
};

const performFetch = async (
  url: string,
  options: RequestInit,
  requestOptions: RequestOptions = {},
): Promise<Response> => {
  const method = (options.method || "GET").toUpperCase();

  const canRetry =
    requestOptions.retries !== false && isSafeToRetry(method);

  const timeoutMs =
    requestOptions.timeoutMs ?? REQUEST_TIMEOUT_MS;

  const maxAttempts = canRetry ? MAX_ATTEMPTS : 1;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const connected = await waitForConnection();

      if (!connected) {
        const offlineError = new Error(
          "No internet connection is available.",
        ) as ApiRequestError;

        offlineError.code = "NETWORK_OFFLINE";

        throw offlineError;
      }
    }

    const controller = new AbortController();

    const originalSignal = options.signal;
    let timedOut = false;

    const abortFromOriginalSignal = () => {
      controller.abort(originalSignal?.reason);
    };

    if (originalSignal?.aborted) {
      throw new DOMException(
        "The request was cancelled.",
        "AbortError",
      );
    }

    originalSignal?.addEventListener(
      "abort",
      abortFromOriginalSignal,
      { once: true },
    );

    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      if (
        canRetry &&
        isRetryableStatus(response.status) &&
        attempt < maxAttempts
      ) {
        const retryDelay = getRetryDelay(attempt, response);

        console.warn(
          `Request returned HTTP ${response.status}. ` +
            `Retrying in ${retryDelay}ms ` +
            `(attempt ${attempt + 1}/${maxAttempts}).`,
        );

        // Release the current response body before retrying.
        await response.body?.cancel().catch(() => undefined);

        await sleep(retryDelay);

        continue;
      }

      return response;
    } catch (error) {
      lastError = error;

      // Respect cancellations initiated by the caller.
      if (originalSignal?.aborted) {
        throw error;
      }

      if (
        !timedOut &&
        isAbortError(error)
      ) {
        throw error;
      }

      const retryable =
        timedOut || isRetryableNetworkError(error);

      if (!retryable || attempt >= maxAttempts) {
        if (timedOut) {
          const timeoutError = new Error(
            `The request timed out after ${timeoutMs / 1000} seconds.`,
          ) as ApiRequestError;

          timeoutError.code = "REQUEST_TIMEOUT";

          throw timeoutError;
        }

        throw error;
      }

      const retryDelay = getRetryDelay(attempt);

      console.warn(
        `Network request failed. Retrying in ${retryDelay}ms ` +
          `(attempt ${attempt + 1}/${maxAttempts}).`,
      );

      await sleep(retryDelay);
    } finally {
      window.clearTimeout(timeoutId);

      originalSignal?.removeEventListener(
        "abort",
        abortFromOriginalSignal,
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("The request could not be completed.");
};

const refreshAccessToken = async (): Promise<RefreshResult> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async (): Promise<RefreshResult> => {
    const refreshToken = localStorage.getItem(
      REFRESH_TOKEN_STORAGE_KEY,
    );

    if (!refreshToken) {
      return {
        accessToken: null,
        outcome: "unauthorized",
      };
    }

    const refreshUrl = buildUrl(REFRESH_ENDPOINT);

    try {
      // Do not automatically retry token rotation: a refresh may succeed
      // on the server even if its response is lost.
      const response = await performFetch(
        refreshUrl,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            refresh_token: refreshToken,
          }),
        },
        {
          retries: false,
          timeoutMs: REQUEST_TIMEOUT_MS,
        },
      );

      const data = await parseResponseData(response);

      if (!response.ok) {
        console.error("Access token refresh failed:", {
          status: response.status,
          data,
        });

        if (
          response.status === 400 ||
          response.status === 401 ||
          response.status === 403
        ) {
          return {
            accessToken: null,
            outcome: "unauthorized",
          };
        }

        return {
          accessToken: null,
          outcome: "server-error",
        };
      }

      const responseData =
        typeof data === "object" && data !== null
          ? (data as RefreshTokenResponse)
          : {};

      const nextAccessToken =
        responseData.access_token ||
        responseData.data?.access_token ||
        null;

      const nextRefreshToken =
        responseData.refresh_token ||
        responseData.data?.refresh_token ||
        null;

      if (!nextAccessToken) {
        console.error(
          "Token refresh response did not contain an access token.",
          data,
        );

        return {
          accessToken: null,
          outcome: "server-error",
        };
      }

      localStorage.setItem(
        ACCESS_TOKEN_STORAGE_KEY,
        nextAccessToken,
      );

      if (nextRefreshToken) {
        localStorage.setItem(
          REFRESH_TOKEN_STORAGE_KEY,
          nextRefreshToken,
        );
      }

      console.info("Access token refreshed successfully.");

      return {
        accessToken: nextAccessToken,
        outcome: "success",
      };
    } catch (error) {
      console.warn(
        "Token refresh could not complete. Existing tokens are preserved.",
        error,
      );

      return {
        accessToken: null,
        outcome: "network-error",
      };
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
};

const makeApiRequest = async (
  url: string,
  options: RequestInit,
  accessToken: string | null,
  cacheKey: string,
  cacheable: boolean,
): Promise<RequestResult> => {
  const isFormData =
    typeof FormData !== "undefined" &&
    options.body instanceof FormData;

  const headers = new Headers(options.headers);

  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  headers.set("Accept", "application/json");

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  } else {
    headers.delete("Authorization");
  }

  const response = await performFetch(
    url,
    {
      ...options,
      headers,
    },
    {
      timeoutMs: normalizeEndpoint(url).endsWith("ai/assistant")
        ? 35_000
        : undefined,
    },
  );

  const data = await parseResponseData(response);

  if (!response.ok) {
    throw createApiError(response, data);
  }

  if (cacheable) {
    cacheSuccessfulResponse(cacheKey, data);
  }

  return {
    response,
    data,
  };
};

export const api = async <T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> => {
  const url = buildUrl(endpoint);

  const method = (options.method || "GET").toUpperCase();

  const normalizedEndpoint = normalizeEndpoint(endpoint);

  const isRefreshRequest =
    normalizedEndpoint ===
    REFRESH_ENDPOINT.replace(/^\//, "");

  const isPublicAuthRequest = isPublicAuthEndpoint(endpoint);

  const cacheable =
    method === "GET" &&
    !isPublicAuthRequest &&
    !isRefreshRequest &&
    !options.signal?.aborted;

  let accessToken = localStorage.getItem(
    ACCESS_TOKEN_STORAGE_KEY,
  );

  let cacheKey = getCacheKey(url, method, accessToken);

  try {
    const result = await makeApiRequest(
      url,
      options,
      accessToken,
      cacheKey,
      cacheable,
    );

    return result.data as T;
  } catch (initialError) {
    const initialApiError = initialError as ApiRequestError;

    /*
     * A temporary connection failure must never trigger token removal.
     * Use the last successful GET response when available.
     */
    if (
      cacheable &&
      (isRetryableNetworkError(initialError) ||
        initialApiError.code === "NETWORK_OFFLINE")
    ) {
      const cached = getCachedResponse(cacheKey);

      if (cached) {
        console.warn(
          "The server is temporarily unreachable. " +
            "Returning the last successfully loaded response.",
        );

        return cached.data as T;
      }
    }

    /*
     * Only protected requests should attempt token refresh.
     * Public authentication endpoints must return their own errors.
     */
    if (
      initialApiError.status === 401 &&
      !isRefreshRequest &&
      !isPublicAuthRequest
    ) {
      console.info(
        "Access token rejected. Attempting token refresh.",
      );

      const refreshResult = await refreshAccessToken();

      if (refreshResult.accessToken) {
        accessToken = refreshResult.accessToken;

        cacheKey = getCacheKey(url, method, accessToken);

        try {
          const result = await makeApiRequest(
            url,
            options,
            accessToken,
            cacheKey,
            cacheable,
          );

          return result.data as T;
        } catch (retryError) {
          const retryApiError = retryError as ApiRequestError;

          if (
            cacheable &&
            (isRetryableNetworkError(retryError) ||
              retryApiError.code === "NETWORK_OFFLINE")
          ) {
            const cached = getCachedResponse(cacheKey);

            if (cached) {
              return cached.data as T;
            }
          }

          /*
           * Do not clear tokens because of another network error.
           * Clear them only when the server definitively rejects
           * the refreshed authentication credentials.
           */
          if (
            retryApiError.status === 401 ||
            retryApiError.status === 403
          ) {
            clearAuthentication();
          }

          throw retryError;
        }
      }

      if (refreshResult.outcome === "unauthorized") {
        clearAuthentication();
      }

      /*
       * The original protected request returned 401.
       * If refresh failed due to a network/server issue, preserve
       * credentials and report the original request error.
       */
      throw initialError;
    }

    console.error("API request failed:", {
      url,
      method,
      error: initialError,
    });

    if (
      cacheable &&
      (isRetryableNetworkError(initialError) ||
        initialApiError.code === "NETWORK_OFFLINE")
    ) {
      const cached = getCachedResponse(cacheKey);

      if (cached) {
        console.warn(
          "Using previously loaded data because the connection failed.",
        );

        return cached.data as T;
      }
    }

    if (
      isRetryableNetworkError(initialError) ||
      initialApiError.code === "NETWORK_OFFLINE"
    ) {
      const connectionMessage =
        typeof navigator !== "undefined" && !navigator.onLine
          ? "You are offline. Your session has been preserved. " +
            "Reconnect to the internet and try again."
          : "The server could not be reached after several attempts. " +
            "Your session has been preserved. Please try again.";

      const connectionError = new Error(
        connectionMessage,
      ) as ApiRequestError;

      connectionError.code = initialApiError.code || "NETWORK_ERROR";

      throw connectionError;
    }

    throw initialError;
  }
};

export default api;
