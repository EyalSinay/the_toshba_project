import { createHash, randomBytes } from 'node:crypto';
import { expect, login, test, USERS } from './helpers';

const CALLBACK = 'http://127.0.0.1:45678/callback';

test('a computer is connected, reads the drafts, and is disconnected', async ({
  page,
  request,
}) => {
  const verifier = randomBytes(32).toString('base64url');
  const state = randomBytes(16).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  // Stands for the program that listens on the user's computer.
  await page.route(`${CALLBACK}*`, (route) => route.fulfill({ body: 'connected' }));

  await login(page, USERS.author);
  const title = `טיוטה ${Date.now()}`;
  const created = await page.request.post('/api/revisions', { data: { title } });
  const { revisionId } = (await created.json()).data;

  const name = `מחשב ${Date.now()}`;
  const query = new URLSearchParams({ port: '45678', state, challenge, name });
  await page.goto(`/cli-login?${query}`);
  await expect(page.getByLabel('שם לזיהוי המחשב')).toHaveValue(name);
  await page.getByRole('button', { name: 'אישור החיבור' }).click();
  await page.waitForURL(`${CALLBACK}*`);
  const answer = new URL(page.url()).searchParams;
  expect(answer.get('state')).toBe(state);

  // `request` has no cookies, like the program itself.
  const redeemed = await request.post('/api/cli-login/token', {
    data: { code: answer.get('code'), codeVerifier: verifier },
  });
  const { token } = (await redeemed.json()).data;
  const headers = { Authorization: `Bearer ${token}` };
  const draft = `/api/export/revisions/${revisionId}?format=markdown`;
  expect((await request.get(draft)).status()).toBe(404);
  expect(await (await request.get(draft, { headers })).text()).toContain(title);

  // Nowhere else does the token count.
  expect((await request.get('/api/me', { headers })).status()).toBe(401);
  expect((await request.get(`/api/revisions/${revisionId}`, { headers })).status()).toBe(404);
  const write = await request.post('/api/revisions', { headers, data: { title } });
  expect(write.status()).toBe(401);

  await page.goto('/access-tokens');
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByText('שימוש אחרון')).toBeVisible();
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button').click();
  await page.getByRole('dialog').getByRole('button', { name: 'ניתוק' }).click();
  await expect(page.getByText(name)).toBeHidden();

  // An error, and not what a guest would get.
  expect((await request.get(draft, { headers })).status()).toBe(401);
  const list = await request.get('/api/export?format=markdown', { headers });
  expect(list.status()).toBe(401);
});

test('a broken login link asks to run the command again', async ({ page }) => {
  await page.goto('/cli-login?port=80');
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fcli-login%3Fport%3D80/);
  await login(page, USERS.reader);
  await page.goto('/cli-login?port=80');
  await expect(page.getByText('הקישור אינו תקין')).toBeVisible();
});
