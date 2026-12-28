import { expect, login, openAs, test, USERS } from './helpers';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

test('an article goes from a draft to a published text', async ({ page, browser }) => {
  const title = `הדלקת נרות ${Date.now()}`;
  // The text itself comes from another site.
  await page.route('**/api/source-text?**', (route) =>
    route.fulfill({ json: { data: { text: 'בראשית ברא אלהים את השמים' } } }),
  );
  await login(page, USERS.author);

  await page.getByRole('button', { name: 'הצע מאמר חדש' }).click();
  await page.waitForURL('**/edit');
  await page.getByLabel('כותרת', { exact: true }).fill(title);
  const text = page.getByRole('textbox', { name: 'תוכן' });
  await text.click();
  await page.keyboard.type('פתיחה ');

  await page.getByRole('button', { name: 'נושא', exact: true }).click();
  await page.getByRole('combobox').fill(title);
  await page.getByRole('button', { name: `יצירת "${title}"` }).click();
  await expect(text.getByText(title)).toBeVisible();

  await page.getByRole('button', { name: 'מקור', exact: true }).click();
  await page.getByLabel('חיפוש מקור').fill('בראשית א׳:ב');
  await page.getByRole('button', { name: 'בראשית א׳:ב׳' }).click();
  await page.getByRole('button', { name: 'סימון הכול' }).click();
  await expect(page.getByText('סומנו 5 מילים')).toBeVisible();
  await page.getByRole('button', { name: 'הוספה לטקסט' }).click();
  await expect(text.getByText('[1]')).toBeVisible();

  await page.getByRole('button', { name: 'מקור', exact: true }).click();
  await page.getByRole('button', { name: 'המקור לא נמצא ברשימה' }).click();
  await page.getByLabel('תיאור המקור החסר').fill('כתב יד');
  await page.getByRole('button', { name: 'הוספה', exact: true }).click();
  await expect(page.getByText('[2] כתב יד')).toBeVisible();

  await page
    .getByLabel('העלאת תמונה')
    .setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
  await expect(text.locator('img[src^="/uploads/"]')).toBeVisible();

  await expect(page.getByText('כל השינויים נשמרו')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('כותרת', { exact: true })).toHaveValue(title);
  await expect(text.getByText('[2]')).toBeVisible();
  await text.getByText('[1]').hover();
  await expect(page.getByRole('tooltip')).toContainText('בראשית ברא');

  const revisionPath = new URL(page.url()).pathname.replace('/edit', '');
  const reader = await openAs(browser, USERS.reader);
  expect((await reader.goto(revisionPath))?.status()).toBe(404);

  await page.getByRole('button', { name: 'הגשה לקהילה' }).click();
  await page.getByRole('button', { name: 'הגשה', exact: true }).click();
  await expect(page).toHaveURL(revisionPath);
  await expect(page.getByText('לא ניתן להסכים לגרסה שלך')).toBeVisible();

  await reader.goto(revisionPath);
  await expect(reader.getByText('תמונה שממתינה לאישור הנהלה')).toBeVisible();
  await reader.getByRole('button', { name: 'הסכמה' }).click();
  await expect(reader.getByText('הסכמת לגרסה הזאת')).toBeVisible();

  const admin = await openAs(browser, USERS.admin);
  await admin.goto(revisionPath);
  await admin.getByRole('button', { name: 'אשר', exact: true }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'אשר' }).click();
  await expect(admin).toHaveURL(/\/articles\/.+/);

  await page.goto('/articles');
  await page.getByLabel('חיפוש מאמרים').fill(title);
  await page.getByRole('link', { name: title }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('בראשית א׳:ב׳')).toBeVisible();
});

test('a draft is deleted only after it is confirmed', async ({ page }) => {
  await login(page, USERS.author);
  await page.getByRole('button', { name: 'הצע מאמר חדש' }).click();
  await page.waitForURL('**/edit');
  const draftPath = new URL(page.url()).pathname;
  const dialog = page.getByRole('dialog');

  await page.getByRole('button', { name: 'מחיקת הטיוטה' }).click();
  await dialog.getByRole('button', { name: 'ביטול', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(draftPath);

  await page.getByRole('button', { name: 'מחיקת הטיוטה' }).click();
  await dialog.getByRole('button', { name: 'מחיקה', exact: true }).click();
  await expect(page).toHaveURL('/articles');
  expect((await page.goto(draftPath))?.status()).toBe(404);
});

test('the Back button returns to the text as it was left', async ({ page }) => {
  await login(page, USERS.author);
  await page.getByRole('button', { name: 'הצע מאמר חדש' }).click();
  await page.waitForURL('**/edit');
  const text = page.getByRole('textbox', { name: 'תוכן' });
  await text.click();
  await page.keyboard.type('ראשון');
  await expect(page.getByText('כל השינויים נשמרו')).toBeVisible();
  await page.keyboard.type(' שני');
  const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByRole('link', { name: 'טיוטות והצעות' }).click();
  await saved;
  await expect(page).toHaveURL('/drafts');
  await page.waitForLoadState('networkidle');
  await page.goBack();
  await expect(text).toHaveText('ראשון שני');
});

test('leaving the editor right after typing keeps the text', async ({ page }) => {
  const title = `נשמר ביציאה ${Date.now()}`;
  await login(page, USERS.author);
  await page.getByRole('button', { name: 'הצע מאמר חדש' }).click();
  await page.waitForURL('**/edit');
  await expect(page.getByRole('button', { name: 'הגשה לקהילה' })).toBeEnabled();
  await page.getByLabel('כותרת', { exact: true }).fill(title);
  const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByRole('link', { name: 'טיוטות והצעות' }).click();
  await saved;
  await expect(page).toHaveURL('/drafts');
  await page.reload();
  await expect(page.getByText(title)).toBeVisible();
});
