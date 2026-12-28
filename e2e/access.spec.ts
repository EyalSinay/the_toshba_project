import { expect, login, openAs, test, USERS } from './helpers';

test('protected pages ask to sign in and then come back', async ({ page }) => {
  for (const path of ['/admin', '/drafts', '/notifications', '/revisions/some-id/edit']) {
    await page.goto(path);
    await expect(page).toHaveURL(`/login?callbackUrl=${encodeURIComponent(path)}`);
  }
});

test('signing in goes through Google and comes back to the page', async ({ page }) => {
  // Google itself is replaced: its answer here is only where the browser goes next.
  let sent = new URLSearchParams();
  await page.route('**/api/auth/signin/google?*', (route) => {
    sent = new URLSearchParams(route.request().postData() ?? '');
    return route.fulfill({ json: { url: '/articles' } });
  });
  await page.goto('/drafts');
  await page.getByRole('button', { name: 'התחברות עם Google' }).click();
  await expect(page).toHaveURL('/articles');
  expect(sent.get('callbackUrl')).toBe('/drafts');
});

test('the login page never leads to another site', async ({ page }) => {
  await login(page, USERS.reader);
  await page.goto('/login?callbackUrl=/drafts');
  await expect(page).toHaveURL('/drafts');
  await page.goto('/login?callbackUrl=https://example.org/');
  await expect(page).toHaveURL('/articles');
});

test('a refused sign-in is explained, and passwords are not accepted', async ({ page }) => {
  await page.goto('/login?error=AccessDenied');
  await expect(page.getByText('ההתחברות עם Google נדחתה')).toBeVisible();
  const providers = await page.request.get('/api/auth/providers');
  expect(Object.keys(await providers.json())).toEqual(['google']);
});

test('an unverified user can read and ask for verification', async ({ page }) => {
  await login(page, USERS.unverified);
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

test('the export needs a format, and hides a draft from everyone but its author', async ({
  page,
  browser,
}) => {
  await login(page, USERS.author);
  const created = await page.request.post('/api/revisions', { data: { title: 'טיוטה לייצוא' } });
  const path = `/api/export/revisions/${(await created.json()).data.revisionId}`;
  const reader = await openAs(browser, USERS.reader);

  expect((await page.request.get('/api/export')).status()).toBe(400);
  expect((await page.request.get(path)).status()).toBe(400);
  expect((await reader.request.get(`${path}?format=markdown`)).status()).toBe(404);

  const response = await page.request.get(`${path}?format=markdown`);
  expect(response.headers()['content-type']).toContain('text/markdown');
  expect(await response.text()).toContain('title: "טיוטה לייצוא"');
  const headers = { 'If-None-Match': response.headers().etag };
  expect((await page.request.get(`${path}?format=markdown`, { headers })).status()).toBe(304);

  const list = await page.request.get('/api/export?format=markdown&since=2026-01-01T00:00:00Z');
  const { data } = await list.json();
  expect(data.exportVersion).toBe(1);
  expect(data.datasetId).toBeTruthy();
});
