import { clearAccessToken, getAccessToken } from "./auth-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

/** Authenticated fetch: sends the JWT and retries once after refreshing it. */
async function apiRequest<T>(
  path: string,
  { method = "GET", body }: RequestOptions = {},
  allowRetry = true,
): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");

  const response = await fetch(`${API_URL}${path}`, {
    method,
    credentials: "include",
    cache: "no-store",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // A 15-minute JWT can expire mid-session. Refresh from the cookie and try
  // once more before surfacing an error.
  if (response.status === 401 && token && allowRetry) {
    clearAccessToken();
    const fresh = await getAccessToken(true);
    if (fresh) return apiRequest<T>(path, { method, body }, false);
  }

  const payload = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: { message?: string; code?: string };
  };

  if (!response.ok) {
    throw new ApiError(
      payload.error?.message ?? "The request could not be completed",
      payload.error?.code,
    );
  }
if (payload.data === undefined) {
  throw new ApiError("The server returned no data");
}  return payload.data;
}

export const apiGet = <T>(path: string): Promise<T> => apiRequest<T>(path);

export const apiPost = <T>(path: string, body?: unknown): Promise<T> =>
  apiRequest<T>(path, { method: "POST", body });

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  allowRetry = true,
): Promise<T> {
  const token = await getAccessToken();

  const headers = new Headers();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers,
    body: formData,
  });

  if (response.status === 401 && token && allowRetry) {
    clearAccessToken();

    const fresh = await getAccessToken(true);

    if (fresh) {
      return apiUpload<T>(path, formData, false);
    }
  }

  const payload = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: {
      message?: string;
      code?: string;
    };
  };

  if (!response.ok) {
    throw new ApiError(
      payload.error?.message ?? "The upload could not be completed.",
      payload.error?.code,
    );
  }

  if (payload.data === undefined) {
    throw new ApiError("The server returned no data.");
  }

  return payload.data;
}

export const apiPatch = <T>(path: string, body: unknown): Promise<T> =>
  apiRequest<T>(path, { method: "PATCH", body });

export const apiDelete = <T>(path: string): Promise<T> => apiRequest<T>(path, { method: "DELETE" });

// export async function apiUpload<T>(
//   path: string,
//   formData: FormData,
// ): Promise<T> {
//   const token = await getAccessToken();
//   const headers = new Headers();

//   if (token) {
//     headers.set("Authorization", `Bearer ${token}`);
//   }

//   const response = await fetch(`${API_URL}${path}`, {
//     method: "POST",
//     credentials: "include",
//     cache: "no-store",
//     headers,
//     body: formData,
//   });

//   if (response.status === 401 && token) {
//     clearAccessToken();
//     const fresh = await getAccessToken(true);

//     if (fresh) {
//       return apiUpload<T>(path, formData);
//     }
//   }

//   const payload = (await response.json().catch(() => ({}))) as {
//     data?: T;
//     error?: { message?: string; code?: string };
//   };

//   if (!response.ok) {
//     throw new ApiError(
//       payload.error?.message ?? "The upload could not be completed",
//       payload.error?.code,
//     );
//   }

//   if (payload.data === undefined) {
//     throw new ApiError("The server returned no data");
//   }

//   return payload.data;
// }