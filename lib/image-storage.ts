import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const URL_PREFIX = '/uploads/images/';
const FILENAME = /^[\w-]+\.(jpg|png|webp|gif)$/;

const CONTENT_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
} as const;

type ImageExtension = keyof typeof CONTENT_TYPES;

function resolvePath(filename: string): string {
  return path.join(process.cwd(), 'public', 'uploads', 'images', filename);
}

/** Identifies the format from the file's own bytes; the client's MIME type can lie. */
export function detectImageExtension(bytes: Uint8Array): ImageExtension | null {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);

  if (startsWith([0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith([0x47, 0x49, 0x46, 0x38])) return 'gif';
  // "RIFF" <size> "WEBP"
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return 'webp';
  }
  return null;
}

/** Writes the file under a random name and returns its public URL. */
export async function storeImage(bytes: Uint8Array, extension: ImageExtension): Promise<string> {
  const filename = `${randomUUID()}.${extension}`;
  const target = resolvePath(filename);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, bytes);
  return `${URL_PREFIX}${filename}`;
}

/** Best effort: a file that is already gone is not an error. */
export async function removeStoredImage(url: string): Promise<void> {
  const filename = url.startsWith(URL_PREFIX) ? url.slice(URL_PREFIX.length) : '';
  if (!FILENAME.test(filename)) return;
  await fs.rm(resolvePath(filename), { force: true });
}

export async function readStoredImage(
  filename: string,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const extension = FILENAME.exec(filename)?.[1] as ImageExtension | undefined;
  if (!extension) return null;
  try {
    return {
      bytes: await fs.readFile(resolvePath(filename)),
      contentType: CONTENT_TYPES[extension],
    };
  } catch {
    return null;
  }
}
