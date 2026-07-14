import { test, expect } from '@playwright/test';

/**
 * Exercises the real register -> authenticated session flow against a live API
 * (started separately - see e2e/README.md). Each run registers a fresh user since
 * the backend has no test-only reset endpoint.
 */
test('registering a new account logs the user in and unlocks the dashboard', async ({ page }) => {
  const uniqueEmail = `e2e-${Date.now()}@example.com`;

  await page.goto('/auth/register');
  await page.getByLabel('Display name').fill('E2E Test User');
  await page.getByLabel('Email').fill(uniqueEmail);
  await page.getByLabel('Password').fill('Passw0rd!2345');
  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page).toHaveURL(/\/dashboard/);
});
