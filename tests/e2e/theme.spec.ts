import { expect, test } from '@playwright/test';

test('defaults to Phosphor and remembers the theme across pages and reloads', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto('/playbook/');
  const root = page.locator('html');
  const phosphor = page.getByRole('button', { name: 'Phosphor', exact: true });
  const retro = page.getByRole('button', { name: 'Retro', exact: true });

  await expect(root).toHaveAttribute('data-theme', 'phosphor');
  await expect(phosphor).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(6, 11, 18)');

  await retro.click();
  await expect(root).toHaveAttribute('data-theme', 'retro');
  await expect(page.getByRole('link', { name: 'COPILOT PLAYBOOK' })).toHaveCSS('color', 'rgb(0, 240, 255)');

  await page.locator('[data-playbook-tile][href="/playbook/github/"]').click();
  await expect(page).toHaveURL(/\/playbook\/github\/$/);
  await expect(retro).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'retro');

  await phosphor.click();
  await expect(phosphor).toHaveAttribute('aria-pressed', 'true');
  await expect(root).toHaveAttribute('data-theme', 'phosphor');
});
