import { expect, login, test, USERS } from './helpers';

test('anyone can read the list of articles', async ({ page }) => {
  await page.goto('/articles');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('מאמרים');
  await expect(page.getByLabel('חיפוש מאמרים')).toBeVisible();
  await expect(page.getByLabel('תצוגה')).toBeHidden();
});

test('the table is filtered by a source that is searched for', async ({ page }) => {
  await page.goto('/articles');
  await page.getByRole('button', { name: 'סינון מקורות' }).click();
  await page.getByLabel('חיפוש מקור').fill("בראשית א':ג");
  await page.getByRole('button', { name: 'בראשית א׳:ג׳', exact: true }).click();
  await expect(page.getByRole('button', { name: 'הסרת בראשית א׳:ג׳' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'סינון מקורות, 1 נבחרו' })).toBeVisible();
});

test('a view can be saved, comes back after a reload, and can be deleted', async ({ page }) => {
  const viewName = `התצוגה שלי ${Date.now()}`;
  await login(page, USERS.reader);
  await page.goto('/articles');

  await page.getByRole('button', { name: 'סינון מקורות' }).click();
  await page.getByRole('checkbox', { name: 'בראשית' }).check();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'כותרת' }).click();
  await expect(page.getByRole('columnheader', { name: 'כותרת' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );

  await page.getByRole('button', { name: 'שמירה כתצוגה חדשה' }).click();
  await page.getByLabel('שם התצוגה').fill(viewName);
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('תצוגה').locator('option:checked')).toHaveText(viewName);

  // A change to a saved view is kept by itself.
  const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'כותרת' }).click();
  await saved;
  await page.reload();
  await expect(page.getByLabel('תצוגה').locator('option:checked')).toHaveText(viewName);
  await expect(page.getByRole('button', { name: 'סינון מקורות, 1 נבחרו' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'כותרת' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );

  await page.getByRole('button', { name: 'מחיקה' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'מחיקה' }).click();
  await expect(page.getByLabel('תצוגה').locator('option:checked')).toHaveText('ברירת מחדל');
});
