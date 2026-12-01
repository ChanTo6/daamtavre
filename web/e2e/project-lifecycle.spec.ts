import { test, expect } from '@playwright/test';

/**
 * Exercises create -> publish -> unpublish -> delete against a live API (started separately
 * - see e2e/README.md). This is the highest-traffic owner flow in the app and previously had
 * no e2e coverage at all.
 */
test('a logged-in user can create, publish, unpublish, and delete a project', async ({ page }) => {
  const uniqueEmail = `e2e-${Date.now()}@example.com`;
  const title = `E2E Project ${Date.now()}`;

  await page.goto('/auth/register');
  await page.getByLabel('Display name').fill('E2E Lifecycle User');
  await page.getByLabel('Email').fill(uniqueEmail);
  await page.getByLabel('Password').fill('Passw0rd!2345');
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto('/projects/create');
  await page.getByLabel('Title *').fill(title);
  await page.getByLabel('Project Type *').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Create Project' }).click();
  await expect(page).toHaveURL(/\/projects\/\d+$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('button', { name: 'Unpublish' })).toBeVisible();

  await page.getByRole('button', { name: 'Unpublish' }).click();
  await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete project' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page).not.toHaveURL(/\/projects\/\d+$/);
});
