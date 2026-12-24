import { readStoredImage } from '@/lib/image-storage';

/**
 * `next start` serves only the public files that existed at build time, so
 * images uploaded since then are served from here.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
): Promise<Response> {
  const image = await readStoredImage((await params).filename);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      'Content-Type': image.contentType,
      // Every upload gets a new random name, so a URL never changes content.
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
