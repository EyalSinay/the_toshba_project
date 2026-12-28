import type { Browser, Page } from '@playwright/test';
import { expect, login, openAs, test, USERS } from './helpers';

const paragraph = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

async function call<T>(page: Page, method: 'POST' | 'PATCH', url: string, data = {}): Promise<T> {
  const response = await page.request.fetch(url, { method, data });
  expect(response.ok(), `${method} ${url}`).toBe(true);
  return (await response.json()).data;
}

/** Writes and submits a revision through the API, for tests of what comes after. */
async function submitRevision(author: Page, title: string): Promise<string> {
  const { revisionId } = await call<{ revisionId: string }>(author, 'POST', '/api/revisions', {
    title,
  });
  await call(author, 'PATCH', `/api/revisions/${revisionId}`, {
    title,
    content: paragraph('הנוסח הראשון'),
    snapshot: {},
  });
  await call(author, 'POST', `/api/revisions/${revisionId}/submit`);
  return revisionId;
}

async function publishArticle(author: Page, browser: Browser, title: string): Promise<string> {
  const revisionId = await submitRevision(author, title);
  const admin = await openAs(browser, USERS.admin);
  await call(admin, 'POST', `/api/revisions/${revisionId}/approve`);
  await author.goto(`/revisions/${revisionId}`);
  await author.waitForURL('**/articles/**');
  return new URL(author.url()).pathname.replace(/\/propose\/.*/, '');
}

test('an opinion is seen by others only after it is published', async ({ page, browser }) => {
  await login(page, USERS.author);
  const articlePath = await publishArticle(page, browser, `נטילת ידיים ${Date.now()}`);
  const reader = await openAs(browser, USERS.reader);

  await page.goto(articlePath);
  await page.getByRole('button', { name: 'כתיבת תגובת דעה' }).click();
  await page.waitForURL('**/opinion/**/edit');
  await page.getByRole('textbox', { name: 'תוכן' }).click();
  await page.keyboard.type('דעתי בנושא');
  await expect(page.getByText('כל השינויים נשמרו')).toBeVisible();

  await page.getByLabel('המקבץ של תגובת הדעה').waitFor();
  await page.getByRole('button', { name: /מקבץ חדש/ }).click();
  const clusterName = `דעות ${Date.now()}`;
  await page.getByLabel('שם המקבץ').fill(clusterName);
  await page.getByLabel('מי רואה את המקבץ').selectOption('Public');
  await page.getByRole('button', { name: 'יצירה' }).click();
  await expect(page.getByText('המקבץ נוצר')).toBeVisible();
  await page.getByLabel('המקבץ של תגובת הדעה').selectOption({ label: `${clusterName} (ציבורי)` });
  await expect(page.getByText('הדעה שויכה למקבץ')).toBeVisible();

  const opinionPath = new URL(page.url()).pathname.replace('/edit', '');
  expect((await reader.goto(opinionPath))?.status()).toBe(404);

  await page.goto(opinionPath);
  await page.getByRole('button', { name: 'פרסום', exact: true }).click();
  await expect(page.getByRole('button', { name: 'ביטול הפרסום' })).toBeVisible();
  await reader.goto(articlePath);
  await expect(reader.getByText('דעתי בנושא')).toBeVisible();

  await reader.goto(opinionPath);
  await reader.getByRole('button', { name: 'הסכמה', exact: true }).click();
  await expect(reader.getByText('הסכמת לדעה הזאת')).toBeVisible();
  await reader.getByRole('button', { name: 'ביטול ההסכמה' }).click();
  await expect(reader.getByText('0 הסכמות')).toBeVisible();
  await reader.getByRole('button', { name: 'הסכמה', exact: true }).click();
  await expect(reader.getByText('הסכמה אחת')).toBeVisible();
  await reader.goto(articlePath);
  await expect(reader.getByText('הסכמה אחת')).toBeVisible();

  // Editing hides it again, after a warning.
  await page.reload();
  await expect(page.getByText('הסכמה אחת')).toBeVisible();
  await expect(page.getByRole('button', { name: 'הסכמה', exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'עריכה', exact: true }).click();
  await expect(page.getByText('שינוי בטקסט ימחק את ההסכמות')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'מעבר לעריכה' }).click();
  await page.waitForURL('**/edit');
  expect((await reader.goto(opinionPath))?.status()).toBe(404);

  await page.getByRole('button', { name: 'מחיקת הדעה' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'מחיקה', exact: true }).click();
  await expect(page).toHaveURL(articlePath);
  expect((await page.goto(opinionPath))?.status()).toBe(404);
});

test('a minor change is reviewed and keeps the agreements', async ({ page, browser }) => {
  await login(page, USERS.author);
  const revisionId = await submitRevision(page, `ברכת המזון ${Date.now()}`);
  const reader = await openAs(browser, USERS.reader);
  await call(reader, 'POST', `/api/revisions/${revisionId}/agree`);

  await page.goto(`/revisions/${revisionId}`);
  await page.getByRole('link', { name: 'בקשת שינוי מינורי' }).click();
  const text = page.getByRole('textbox', { name: 'תוכן' });
  await expect(text).toHaveText('הנוסח הראשון');
  await text.click();
  await page.keyboard.press('End');
  await page.keyboard.type(' המתוקן');
  // Giving up a change that wasn't sent asks first.
  page.once('dialog', (dialog) => void dialog.dismiss());
  await page.getByRole('link', { name: 'ביטול', exact: true }).click();
  await expect(text).toHaveText('הנוסח הראשון המתוקן');
  await page.getByLabel('הסבר השינוי').fill('תיקון ניסוח');
  await page.getByRole('button', { name: 'שליחת הבקשה' }).click();
  await expect(page.getByText('בקשת שינוי מינורי ממתינה לאישור')).toBeVisible();

  const admin = await openAs(browser, USERS.admin);
  await admin.goto(`/revisions/${revisionId}`);
  await admin.getByRole('link', { name: 'צפייה בשינויים' }).click();
  await expect(admin.getByText('הנוסח הראשון המתוקן')).toBeVisible();
  await admin.getByRole('button', { name: 'אשר', exact: true }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'אשר' }).click();
  await expect(admin.getByRole('dialog')).toBeHidden();

  await page.goto(`/revisions/${revisionId}`);
  await expect(page.getByText('הנוסח הראשון המתוקן')).toBeVisible();
  await expect(page.getByText('1 מתוך 2 הסכמות')).toBeVisible();
});

test('agreeing to a text that has changed since is refused', async ({ page, browser }) => {
  const title = `קריאת שמע ${Date.now()}`;
  await login(page, USERS.author);
  const revisionId = await submitRevision(page, title);
  const reader = await openAs(browser, USERS.reader);
  await reader.goto(`/revisions/${revisionId}`);
  await call(page, 'PATCH', `/api/revisions/${revisionId}`, {
    title,
    content: paragraph('נוסח אחר'),
    snapshot: {},
  });

  await reader.getByRole('button', { name: 'הסכמה' }).click();
  await expect(reader.getByText('הטקסט השתנה מאז שהדף נפתח')).toBeVisible();
  await reader.reload();
  await expect(reader.getByText('נוסח אחר')).toBeVisible();
  await reader.getByRole('button', { name: 'הסכמה' }).click();
  await expect(reader.getByText('הסכמת לגרסה הזאת')).toBeVisible();
});

test('a print list holds articles in their order', async ({ page, browser }) => {
  const title = `תפילת שחרית ${Date.now()}`;
  await login(page, USERS.author);
  await publishArticle(page, browser, title);

  await page.goto('/print-lists');
  await page.getByRole('button', { name: 'רשימה חדשה' }).click();
  await page.getByLabel('הוספת מאמר').fill(title);
  await page.getByRole('button', { name: `+ ${title}` }).click();
  await page.getByRole('button', { name: 'שמירה', exact: true }).click();
  await expect(page.getByText('הרשימה נשמרה')).toBeVisible();
  await page.getByRole('link', { name: 'תצוגת הדפסה' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('הנוסח הראשון')).toBeVisible();
});

test('verification is asked for, granted and announced', async ({ page, browser }) => {
  await login(page, USERS.newcomer);
  await page.goto('/verification/request');
  await page.getByRole('combobox').fill(USERS.reader.name);
  await page.getByRole('option', { name: USERS.reader.name }).click();
  await page.locator('textarea').fill('נעים להכיר');
  await page.locator('main button[type=submit]').click();
  await expect(page.getByText('הבקשה נשלחה')).toBeVisible();

  const verifier = await openAs(browser, USERS.reader);
  await verifier.goto('/verification-requests');
  await verifier.getByRole('link', { name: new RegExp(USERS.newcomer.name) }).click();
  await verifier.getByRole('button', { name: 'אשר', exact: true }).click();
  // The button changes its text while it waits, but the page moves on only once it's approved.
  await expect(verifier).toHaveURL('/verification-requests');

  await page.goto('/notifications');
  await expect(page.getByText('בקשת האימות שלך אושרה')).toBeVisible();
  await page.goto('/articles');
  await expect(page.getByRole('button', { name: 'הצע מאמר חדש' })).toBeVisible();
});
