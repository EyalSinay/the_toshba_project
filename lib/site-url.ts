import type { NextRequest } from 'next/server';

/**
 * The address the site is reached at, for links that leave it. Behind a proxy
 * the request may show an inner address, so the configured one comes first.
 */
export function siteUrl(request: NextRequest): string {
  return new URL(process.env.AUTH_URL || request.nextUrl.origin).origin;
}
