export const TEST_AUTH_SECRET = 'only-for-end-to-end-tests';

// The name Auth.js gives the cookie over plain HTTP. It also salts the token.
const SESSION_COOKIE = 'authjs.session-token';

/**
 * The cookie of a user who signed in with Google, which tests cannot do. It is
 * signed with the secret of the test server, so no other server accepts it.
 */
export async function sessionCookie({ email, name }: { email: string; name: string }) {
  const { encode } = await import('next-auth/jwt');
  const value = await encode({
    // The end-to-end users are created with their address as their id.
    token: { id: email, email, name, provider: 'google' },
    secret: TEST_AUTH_SECRET,
    salt: SESSION_COOKIE,
  });
  return { name: SESSION_COOKIE, value };
}
