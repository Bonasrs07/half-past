import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Picks the first free time of the first person. The booking it makes is cancelled again by the test. */
async function pickATime(page: Page) {
  await page.goto('/');
  const time = page.locator('.timetable button').first();
  const label = (await time.getAttribute('aria-label'))!; // "09:15 with Ines Varga"
  await time.click();
  return label;
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

test('two requests at once: one is booked, one is refused, and the code frees the time', async ({ page }) => {
  const label = await pickATime(page);
  await page.getByRole('button', { name: 'Send two at once' }).click();

  const results = page.locator('.results li');
  await expect(results).toHaveCount(2);
  expect((await results.locator('.status').allTextContents()).sort()).toEqual(['201', '409']);
  await expect(page.getByRole('button', { name: label })).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Cancel with the code' }).click();
  await expect(page.getByText('Cancelled. The time is free again.')).toBeVisible();
  await expect(page.getByRole('button', { name: label })).toBeVisible();
});

test('the owner sees the booking, and the key does not open the other shop', async ({ page }) => {
  const label = await pickATime(page);
  await page.getByLabel('Booking as').selectOption('Farid Lindqvist');
  await page.getByRole('button', { name: 'Book it' }).click();
  await expect(page.locator('.results .yes')).toBeVisible();

  const owner = await page.context().newPage();
  await owner.goto('/owner');
  const entry = owner.locator('.visitor', { hasText: 'Farid Lindqvist' });
  await expect(entry).toContainText(label.slice(0, 5));

  await owner.getByRole('button', { name: 'Try it on Marrow Lane Dogs' }).click();
  await expect(owner.locator('.results .status')).toHaveText('404');
  await expectAccessible(owner);

  await page.getByRole('button', { name: 'Cancel with the code' }).click();
  await expect(page.getByText('Cancelled. The time is free again.')).toBeVisible();
});

test('a longer service leaves fewer times, and another shop has its own people', async ({ page }) => {
  await page.goto('/');
  const times = page.locator('.timetable button');
  await expect(times.first()).toBeVisible();
  const short = await times.count();
  await page.getByLabel('Wall clock tuning').check();
  await expect.poll(() => times.count()).toBeLessThan(short);

  await page.getByLabel('Marrow Lane Dogs').check();
  await expect(page.getByRole('table', { name: 'Odile Marsh' })).toBeVisible();
});

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  const time = page.locator('.timetable button').first();
  await time.focus();
  await page.keyboard.press('Enter');
  await expect(time).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Book it' })).toBeEnabled();
});

test('says so when the desk does not answer, and recovers', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/');
  const problem = page.locator('.problem');
  await expect(problem).toContainText('did not answer');
  await page.unroute('**/api/**');
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.timetable').first()).toBeVisible();
});

test('nothing sticks out of the screen, the icon is there, and unknown addresses get a page', async ({ page }) => {
  for (const path of ['/', '/owner', '/no-such-page']) {
    const response = await page.goto(path);
    expect(response!.status()).toBe(path === '/no-such-page' ? 404 : 200);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  expect((await page.request.get(icon!)).status()).toBe(200);
});
