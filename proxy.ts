import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { contentSecurityPolicy } from '@/lib/content-security-policy';

// A first redirect to the login page. Every page and API route also checks the
// session itself, against the database.
const PROTECTED_PATHS = [
  /^\/(access-tokens|admin|cli-login|drafts|notifications|print-lists|verification|verification-requests)(\/|$)/,
  /^\/(articles|revisions)\/.*\/edit$/,
];

export const proxy = auth((request) => {
  const { pathname, search } = request.nextUrl;
  if (!request.auth && PROTECTED_PATHS.some((path) => path.test(pathname))) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === 'development');
  // Next.js reads the nonce from the request's policy and puts it on its scripts.
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
});

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|uploads|favicon.ico).*)'],
};
