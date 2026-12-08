import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';

test('page, local assets, and section links work under the GitHub Pages subpath', async ({ page }) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Less hunting.');
  await page.evaluate(() => document.fonts.ready);
  for (const hash of await page.locator('a[href^="#"]').evaluateAll(links => links.map(link => link.getAttribute('href')).filter(href => href.length > 1))) {
    expect(await page.locator(hash).count()).toBe(1);
  }
  expect(failures).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `.cache/landing-${test.info().project.name}.png`, fullPage: true });
});

test('each preview locator resolves uniquely to the selected sample element', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'JavaScript', exact: true }).click();
  for (const target of ['create', 'name', 'settings']) {
    const element = page.locator(`[data-demo-target="${target}"]`);
    await element.focus();
    await expect(element).toHaveClass(/is-inspected/);
    const source = await page.locator('#locator-code').innerText();
    const locator = new Function('page', `return (${source})`)(page);
    await expect(locator).toHaveCount(1);
    await expect(locator).toHaveAttribute('data-demo-target', target);
  }
  await page.getByRole('button', { name: 'Python', exact: true }).click();
  await expect(page.locator('#locator-code')).toContainText('get_by_role');
  await expect(page.locator('#locator-code')).toContainText('Workspace settings');
  await expect(page.getByRole('button', { name: 'Python', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('copy uses the selected language and element', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./');
  await page.locator('[data-demo-target="name"]').focus();
  const expected = await page.locator('#locator-code').innerText();
  await page.getByRole('button', { name: 'Copy locator', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Python locator copied.');
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(expected);
});

test('theme persists and FAQ can be operated by keyboard', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toHaveAttribute('aria-pressed', 'true');
  const question = page.locator('summary').first();
  await question.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details').first()).toHaveAttribute('open', '');
  await page.screenshot({ path: `.cache/landing-dark-${test.info().project.name}.png`, fullPage: true });
});

test('download is a real extension ZIP and unknown socials have no invented links', async ({ page, request }) => {
  await page.goto('./');
  await expect(page.locator('[data-creator-name]')).toHaveText('Jawwad Umar');
  await expect(page.locator('[data-creator-name]')).toHaveAttribute('href', 'https://github.com/JawwadUmar');
  for (const network of ['linkedin', 'x', 'website']) {
    await expect(page.locator(`[data-social="${network}"]`)).not.toHaveAttribute('href');
  }
  const response = await request.get('locator-lens.zip');
  expect(response.ok()).toBe(true);
  const zip = await response.body();
  expect(zip.readUInt32LE(0)).toBe(0x04034b50);
  expect(zip.includes(Buffer.from('locator-lens/manifest.json'))).toBe(true);
  expect(zip.includes(Buffer.from('locator-lens/THIRD_PARTY_NOTICES.md'))).toBe(true);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download Locator Lens', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('locator-lens.zip');
  expect(await fs.stat(await download.path()).then(stat => stat.size)).toBe(zip.length);
});
