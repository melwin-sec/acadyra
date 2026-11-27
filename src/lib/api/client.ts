export interface ApiErrorResponse {
  error?: { message?: string };
}

export interface ApiListResponse<T> {
  data: T[];
  meta: { count: number };
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorResponse;
    return body.error?.message ?? "The request could not be completed.";
  } catch {
    return "The request could not be completed.";
  }
}

export async function getApiList<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T[]> {
  const response = await fetch(path, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  const body = (await response.json()) as ApiListResponse<T>;
  if (!Array.isArray(body.data)) {
    throw new Error("The server returned an invalid response.");
  }
  return body.data;
}
