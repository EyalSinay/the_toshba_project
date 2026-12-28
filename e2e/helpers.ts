import { expect, test as base, type Browser, type Page } from '@playwright/test';
import { sessionCookie } from '../tests/support/session';

export const USERS = {
  author: user('author', 'דנה המחברת', 'User', 'VerifiedUser'),
  reader: user('reader', 'יוסי הקורא', 'User', 'VerifiedUser'),
  admin: user('admin', 'מנהלת המערכת', 'Admin', 'VerifiedUser'),
  newcomer: user('newcomer', 'משתמש חדש', 'User', 'PendingVerification'),
  unverified: user('unverified', 'משתמש לא מאומת', 'User', 'PendingVerification'),
};

function user(id: string, name: string, role: string, status: string) {
  return { email: `${id}@example.com`, name, role, status };
}

/** Fails a test whose page logs an error, such as a script the security policy blocked. */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const errors = collectErrors(page);
    await provide(page);
    expect(errors).toEqual([]);
  },
});

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // A refused request is logged too, and tests check those by what is shown.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
      errors.push(message.text());
    }
  });
  return errors;
}

/** Opens the site as a user who is already signed in. */
export async function login(page: Page, user: { email: string; name: string }) {
  await page.goto('/articles');
  const { origin } = new URL(page.url());
  await page.context().addCookies([{ ...(await sessionCookie(user)), url: origin }]);
  await page.reload();
}

/** A page of another user, beside the one the test already has. */
export async function openAs(browser: Browser, as: { email: string; name: string }): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, as);
  return page;
}

export { expect };
