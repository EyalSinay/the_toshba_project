import { z } from 'zod';

/** What the program sends to the login page, in the address it opens. */
export const cliLoginSchema = z.object({
  // Ports below 1024 belong to system services.
  port: z.coerce.number().int().min(1024).max(65_535),
  state: z.string().regex(/^[\w-]{16,200}$/),
  /** The base64url of a SHA-256. */
  challenge: z.string().regex(/^[\w-]{43}$/),
});

export type CliLoginRequest = z.infer<typeof cliLoginSchema>;

export const MAX_TOKEN_NAME_LENGTH = 80;

export const tokenNameSchema = z
  .string()
  .trim()
  .min(1, 'יש להזין שם למחשב')
  .max(MAX_TOKEN_NAME_LENGTH, `השם ארוך מדי (עד ${MAX_TOKEN_NAME_LENGTH} תווים)`);
