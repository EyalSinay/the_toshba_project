import { expect, login, PASSWORD, test, USERS } from './helpers';

test('protected pages ask to sign in and then come back', async ({ page }) => {
  for (const path of ['/admin', '/drafts', '/notifications', '/revisions/some-id/edit']) {
    await page.goto(path);
    await expect(page).toHaveURL(`/login?callbackUrl=${encodeURIComponent(path)}`);
  }
  await page.goto('/drafts');
  await page.getByLabel('אימייל').fill(USERS.author.email);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'התחברות', exact: true }).click();
  await expect(page).toHaveURL('/drafts');
});

test('signing in never leads to another site', async ({ page }) => {
  await page.goto('/login?callbackUrl=https://example.org/');
  await page.getByLabel('אימייל').fill(USERS.author.email);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'התחברות', exact: true }).click();
  await expect(page).toHaveURL('/articles');
});

test('a wrong password is refused', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('אימייל').fill(USERS.author.email);
  await page.getByLabel('סיסמה').fill('not the password');
  await page.getByRole('button', { name: 'התחברות', exact: true }).click();
  await expect(page.getByText('אימייל או סיסמה שגויים')).toBeVisible();
});

test('a new user can register, read, and ask for verification', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('שם').fill('נרשמת חדשה');
  await page.getByLabel('אימייל').fill(`registered-${Date.now()}@example.com`);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await expect(page).toHaveURL('/articles');
  await expect(page.getByRole('button', { name: 'הצע מאמר חדש' })).toBeHidden();
  await page.getByRole('link', { name: 'בקשת אימות' }).click();
  await expect(page).toHaveURL('/verification/request');
});

test('the admin area and its API are closed to regular users', async ({ page }) => {
  await login(page, USERS.reader);
  for (const path of ['/admin', '/admin/users', '/admin/revisions', '/admin/images']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/ניהול|משתמשים|ממתינות/);
  }
  for (const path of ['/api/admin/users', '/api/admin/revisions', '/api/admin/images']) {
    expect((await page.request.get(path)).status()).toBe(403);
  }
});

test('an unverified user cannot write through the API', async ({ page }) => {
  await login(page, USERS.unverified);
  const response = await page.request.post('/api/revisions', { data: { title: 'שבת' } });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
});

test('responses carry the security headers', async ({ request }) => {
  const page = await request.get('/articles');
  const policy = page.headers()['content-security-policy'];
  expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(policy).toContain(`frame-ancestors 'none'`);
  for (const response of [page, await request.get('/api/topics')]) {
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['x-frame-options']).toBe('DENY');
    expect(response.headers()['x-powered-by']).toBeUndefined();
  }
});

test('an unknown address shows a page in Hebrew', async ({ page }) => {
  const response = await page.goto('/articles/no-such-article');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'הדף לא נמצא' })).toBeVisible();
});
