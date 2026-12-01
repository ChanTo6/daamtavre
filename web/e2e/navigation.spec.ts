import { test, expect } from '@playwright/test';

test('root redirects to the open-projects feed', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/open-projects$/);
});

test('an unauthenticated visitor is redirected away from a guarded route', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/auth\/login/);
});

test('login and register pages link to each other', async ({ page }) => {
  await page.goto('/auth/login');
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();

  await page.locator('.auth-form').getByRole('link', { name: 'Register' }).click();
  await expect(page).toHaveURL(/\/auth\/register/);
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
});
