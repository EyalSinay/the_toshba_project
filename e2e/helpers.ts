import { expect, test as base, type Browser, type Page } from '@playwright/test';

export const PASSWORD = 'end-to-end password';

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

export async function login(page: Page, { email }: { email: string }) {
  await page.goto('/login');
  await page.getByLabel('אימייל').fill(email);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'התחברות', exact: true }).click();
  await page.waitForURL((url) => url.pathname !== '/login');
}

/** A page of another user, beside the one the test already has. */
export async function openAs(browser: Browser, as: { email: string }): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, as);
  return page;
}

export { expect };
