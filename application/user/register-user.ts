import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { conflict } from '@/domain/errors';
import { createUser, findUserByEmail, type DbUser } from '@/db/user-repository';

// bcrypt ignores everything past 72 bytes, so a longer password would be
// accepted with any ending.
const MAX_PASSWORD_BYTES = 72;

export const registrationSchema = z.object({
  email: z.email('כתובת האימייל אינה תקינה').max(254, 'כתובת האימייל ארוכה מדי'),
  password: z
    .string()
    .min(8, 'הסיסמה חייבת להכיל לפחות 8 תווים')
    .refine((value) => Buffer.byteLength(value) <= MAX_PASSWORD_BYTES, 'הסיסמה ארוכה מדי'),
  name: z
    .string()
    .trim()
    .min(2, 'השם חייב להכיל לפחות 2 תווים')
    .max(80, 'השם ארוך מדי (עד 80 תווים)'),
});

export type Registration = z.infer<typeof registrationSchema>;

export async function registerUser({ email, password, name }: Registration): Promise<DbUser> {
  if (await findUserByEmail(email)) throw conflict('כתובת האימייל כבר רשומה במערכת');
  return createUser({ email, name, password: await bcrypt.hash(password, 12) });
}
