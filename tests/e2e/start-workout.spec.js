import { test, expect } from '@playwright/test';

test('гость может начать тренировку', async ({ page }) => {
  // Playwright открывает приложение в новом профиле браузера.
  await page.goto('./');

  // Нажимаем кнопку так же, как это сделал бы пользователь.
  await page.getByRole('button', { name: 'Начать тренировку' }).click();

  // Проверяем, что открылся экран тренировки.
  await expect(page.getByRole('heading', { name: 'Тренировка', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Новый подход' })).toBeVisible();
});
