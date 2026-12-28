import type { JsonObject } from '@/domain/json';
import type { ApiErrorDetail } from '@/lib/api-types';

const FALLBACK_MESSAGE = 'אירעה שגיאה. יש לנסות שוב';

/** A failed API call. The message is ready to be shown to the user. */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly details?: JsonObject,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Sent as JSON, except FormData, which is sent as is. */
  body?: object;
  signal?: AbortSignal;
}

/**
 * Calls the internal API and returns `data`, or throws an ApiRequestError. A
 * caller that uses the data names its type.
 */
export async function api<T = void>(
  url: string,
  { body, ...options }: ApiOptions = {},
): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiRequestError('אין חיבור לשרת. יש לנסות שוב', 'NETWORK_ERROR');
  }

  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    error?: ApiErrorDetail;
  } | null;
  if (!response.ok || !payload) {
    const error = payload?.error;
    throw new ApiRequestError(
      error?.message ?? FALLBACK_MESSAGE,
      error?.code ?? 'UNKNOWN',
      error?.details,
    );
  }
  return payload.data as T;
}

export function toErrorMessage(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : FALLBACK_MESSAGE;
}
