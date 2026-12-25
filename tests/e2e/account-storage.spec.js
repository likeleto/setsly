import { randomInt } from 'node:crypto';
import { test, expect } from '@playwright/test';

const email = process.env.SETSLY_E2E_EMAIL;
const password = process.env.SETSLY_E2E_PASSWORD;
const publishedUrl = process.env.PLAYWRIGHT_TEST_BASE_URL;

async function openWorkout(page) {
  await page.getByRole('button', { name: /^(Начать|Продолжить) тренировку$/ }).click();
  await expect(page.getByRole('heading', { name: 'Тренировка', exact: true })).toBeVisible();
}

async function reloadWorkout(page) {
  const [snapshot] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'GET'
      && new URL(response.url()).pathname === '/rest/v1/workout_snapshots'),
    page.reload(),
  ]);
  expect(snapshot.ok(), 'Supabase вернул снимок тренировки').toBe(true);
  await openWorkout(page);
}

test('аккаунт сохраняет подход в Supabase', async ({ page }) => {
  test.skip(!publishedUrl || (!email && !password), 'Нужны адрес сайта и секреты тестового аккаунта');
  expect(Boolean(email && password), 'Укажите оба секрета Setsly').toBe(true);
  test.setTimeout(60_000);

  await page.goto('./');
  await page.getByText('Войти', { exact: true }).click();
  await page.getByLabel('Почта', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByText('Аккаунт', { exact: true })).toBeVisible();
  await openWorkout(page);

  await expect(page.getByText('Подходов пока нет.')).toBeVisible();
  const reps = randomInt(100_000, 1_000_000);
  const testSet = page.getByRole('button', {
    name: `Удалить подход 1: Подтягивания, ${reps} повторений`,
    exact: true,
  });

  await page.getByRole('button', { name: 'Новый подход' }).click();
  await page.getByLabel('Повторения', { exact: true }).fill(String(reps));
  try {
    await page.getByRole('button', { name: 'Добавить подход' }).click();
    await expect(testSet).toHaveCount(1);
    await reloadWorkout(page);
    await expect(testSet).toHaveCount(1);
  } finally {
    await reloadWorkout(page);
    if (await testSet.count()) {
      await testSet.focus();
      await testSet.click();
      await expect(testSet).toHaveCount(0);
      await reloadWorkout(page);
      await expect(page.getByText('Подходов пока нет.')).toBeVisible();
    }
  }
});
