import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { AppError, badRequest, invalid, type AppErrorKind } from '@/domain/errors';
import { apiError, ApiErrors } from './api-error';

const STATUS_BY_KIND: Record<AppErrorKind, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  BAD_REQUEST: 400,
  VALIDATION_ERROR: 422,
  CONFLICT: 409,
};

function databaseErrorCode(error: unknown): string | null {
  if (!(error instanceof Error) || error.name !== 'PrismaClientKnownRequestError') return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

/** Maps any thrown value to the standard error envelope. */
export function toErrorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return apiError(error.code, error.message, STATUS_BY_KIND[error.kind], error.details);
  }
  if (error instanceof z.ZodError) {
    return ApiErrors.validationError('הנתונים שנשלחו אינם תקינים', {
      fields: z.flattenError(error).fieldErrors,
    });
  }

  switch (databaseErrorCode(error)) {
    case 'P2002': // unique constraint
    case 'P2034': // write conflict or deadlock
      return ApiErrors.conflict('הפעולה מתנגשת עם שינוי אחר. יש לרענן ולנסות שוב');
    case 'P2025': // row disappeared
      return ApiErrors.notFound('הפריט לא נמצא');
    case 'P2003': // foreign key
      return ApiErrors.badRequest('הבקשה מפנה לפריט שאינו קיים');
  }

  console.error('[api] unhandled error', error);
  return ApiErrors.internal();
}

interface HandlerInput<P> {
  request: NextRequest;
  params: P;
}

/** Wraps a route handler with the shared error mapping. */
export function route<P extends Record<string, string> = Record<never, string>>(
  handler: (input: HandlerInput<P>) => Promise<Response>,
) {
  return async (request: NextRequest, context: { params: Promise<P> }): Promise<Response> => {
    try {
      return await handler({ request, params: await context.params });
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

/** Reads and validates a JSON body: malformed JSON is a 400, a bad shape a 422. */
export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw badRequest('גוף הבקשה אינו JSON תקין');
  }
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;

  const { fieldErrors } = z.flattenError(parsed.error);
  throw invalid(parsed.error.issues[0]?.message ?? 'הנתונים שנשלחו אינם תקינים', {
    fields: fieldErrors,
  });
}

/** Validates one query parameter, treating a missing or empty one as undefined. */
export function parseQueryParam<T extends z.ZodType>(
  url: URL,
  name: string,
  schema: T,
): z.output<T> | undefined {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === '') return undefined;
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw badRequest(`ערך לא תקין בפרמטר ${name}`);
  return parsed.data;
}
