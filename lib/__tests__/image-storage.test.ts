import { expect, it } from 'vitest';
import { detectImageExtension, readStoredImage } from '../image-storage';

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (value: string) => new TextEncoder().encode(value);

it('recognizes an image by its content', () => {
  expect(detectImageExtension(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpg');
  expect(detectImageExtension(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('png');
  expect(detectImageExtension(text('GIF89a'))).toBe('gif');
  expect(detectImageExtension(text('RIFF1234WEBP'))).toBe('webp');
});

it('refuses anything else', () => {
  for (const content of ['', '<svg onload="alert(1)">', '<html>', 'RIFF1234WAVE']) {
    expect(detectImageExtension(text(content))).toBeNull();
  }
});

it('reads only files of the uploads folder', async () => {
  for (const name of ['../../.env', '..\\..\\package.json', 'a.svg', 'missing.png']) {
    expect(await readStoredImage(name)).toBeNull();
  }
});
