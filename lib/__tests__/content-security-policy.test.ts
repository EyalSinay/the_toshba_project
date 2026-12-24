import { expect, it } from 'vitest';
import { contentSecurityPolicy } from '../content-security-policy';

it('allows scripts by nonce only, and eval in development only', () => {
  const production = contentSecurityPolicy('abc', false);
  expect(production).toContain(`script-src 'self' 'nonce-abc' 'strict-dynamic';`);
  expect(production).not.toContain('unsafe-eval');
  expect(contentSecurityPolicy('abc', true)).toContain('unsafe-eval');
});
