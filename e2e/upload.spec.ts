import { test, expect } from '@playwright/test';
import path from 'node:path';

/**
 * Exercises the asset upload flow (the most complex client flow involving form-data upload
 * + async scan status) against a live API (started separately - see e2e/README.md). Stops
 * at "scanning in progress" rather than waiting for the background scan job to flip the
 * asset to Approved, since that depends on ClamAV/Hangfire timing this test shouldn't be
 * coupled to.
 */
test('a contributor can upload an asset to their own project', async ({ page }) => {
  const uniqueEmail = `e2e-${Date.now()}@example.com`;
  const title = `E2E Upload Project ${Date.now()}`;

  await page.goto('/auth/register');
  await page.getByLabel('Display name').fill('E2E Upload User');
  await page.getByLabel('Email').fill(uniqueEmail);
  await page.getByLabel('Password').fill('Passw0rd!2345');
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto('/projects/create');
  await page.getByLabel('Title *').fill(title);
  await page.getByLabel('Project Type *').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Create Project' }).click();
  await expect(page).toHaveURL(/\/projects\/\d+$/);

  await page.getByLabel('File Type').selectOption({ label: 'Text' });
  await page.getByLabel('File').setInputFiles(path.join(__dirname, 'fixtures', 'sample-lyrics.txt'));
  await page.getByRole('button', { name: 'Upload' }).click();

  await expect(page.getByText('Upload completed, scanning in progress')).toBeVisible();
});
