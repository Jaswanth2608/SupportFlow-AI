import { test, expect } from '@playwright/test';

const BASE_URL = 'https://supportflow-ai-5c7t.onrender.com';
const API_URL = 'https://supportflow-ai-m8d2.onrender.com';

test.describe('SupportFlow-AI Production E2E Tests', () => {
  test.describe('Authentication', () => {
    test('Customer login works', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.waitForSelector('input[type="email"]', { timeout: 30000 });
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`, { timeout: 15000 });
    });

    test('Agent login works', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-agent-1@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/agent/dashboard`, { timeout: 15000 });
    });

    test('JWT token persistence after refresh', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`);

      await page.reload();
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`);
    });

    test('Protected routes blocked without auth', async ({ page }) => {
      await page.goto(`${BASE_URL}/dashboard`);
      await expect(page).toHaveURL(`${BASE_URL}/login`);
    });

    test('Google OAuth rejects invalid token', async ({ page }) => {
      const response = await page.request.post('https://supportflow-ai-m8d2.onrender.com/api/auth/google', {
        data: { idToken: 'fake-invalid-token' }
      });
      // Rate limited to 429 or rejected with 401
      expect([401, 429]).toContain(response.status());
    });
  });

  test.describe('Ticket Management', () => {
    test('Customer can create ticket', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/tickets/new`);
      await page.waitForSelector('input[name="subject"]', { timeout: 30000 });
      await page.fill('input[name="subject"]', 'Test Ticket from Playwright');
      await page.fill('textarea[name="description"]', 'This is a test ticket created by Playwright');
      await page.selectOption('select[name="category"]', 'technical');
      await page.selectOption('select[name="priority"]', 'high');
      await page.click('button[type="submit"]');

      await expect(page.locator('text=Test Ticket from Playwright')).toBeVisible({ timeout: 15000 });
    });

    test('Customer can view ticket details', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/tickets`);
      await page.waitForSelector('a[href*="/tickets/"]', { timeout: 15000 });
      await page.click('a[href*="/tickets/"]:first-child');
      await expect(page.locator('text=Test Ticket from Playwright')).toBeVisible({ timeout: 15000 });
    });

    test('Customer can reply to ticket', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`);

      await page.goto(`${BASE_URL}/tickets`);
      await page.waitForSelector('a[href*="/tickets/"]', { timeout: 15000 });
      await page.click('a[href*="/tickets/"]:first-child');
      await page.fill('textarea[placeholder*="Reply"]', 'This is a test reply from customer');
      await page.click('button:has-text("Send")');
      await expect(page.locator('text=This is a test reply from customer')).toBeVisible({ timeout: 15000 });
    });

    test('Agent can view all tickets', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-agent-1@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/agent/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/agent/tickets`);
      await expect(page.locator('text=Ticket Queue')).toBeVisible({ timeout: 15000 });
    });

    test('Agent can claim ticket', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-agent-1@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/agent/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/agent/tickets`);
      await page.click('button:has-text("Start Working"):first-child');
      await expect(page.locator('text=in_progress')).toBeVisible({ timeout: 15000 });
    });

    test('Agent can resolve ticket', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-agent-1@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/agent/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/agent/tickets`);
      await page.click('button:has-text("Resolve"):first-child');
      await page.fill('textarea[name="resolution_note"]', 'Test resolution by Playwright');
      await page.click('button:has-text("Resolve Ticket")');
      await expect(page.locator('text=resolved')).toBeVisible({ timeout: 15000 });
    });

    test('Ticket filtering works', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`);

      await page.goto(`${BASE_URL}/tickets`);
      await page.waitForSelector('select:near(text("All Status"))', { timeout: 15000 });
      await page.selectOption('select:near(text("All Status"))', 'in_progress');
      await expect(page.locator('text=in_progress')).toBeVisible({ timeout: 15000 });
    });

    test('Ticket search works', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/tickets`);
      await page.fill('input[placeholder*="Search"]', 'Playwright');
      await expect(page.locator('text=Playwright')).toBeVisible({ timeout: 15000 });
    });
  });

  test.describe('AI Analysis', () => {
    test('Automatic AI analysis after ticket creation', async ({ page }) => {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`);

      await page.goto(`${BASE_URL}/tickets/new`);
      await page.waitForSelector('input[name="subject"]', { timeout: 30000 });
      await page.fill('input[name="subject"]', 'AI Analysis Test: API 500 error');
      await page.fill('textarea[name="description"]', 'Getting 500 Internal Server Error when calling the login API. Error: Cannot read property id of undefined. This is blocking all users.');
      await page.selectOption('select[name="category"]', 'technical');
      await page.selectOption('select[name="priority"]', 'urgent');
      await page.click('button[type="submit"]');

      // Wait for AI analysis to complete (up to 20 seconds)
      await page.waitForTimeout(20000);

      // Check AI analysis appears
      await page.goto(`${BASE_URL}/tickets/`);
      await page.waitForSelector('a[href*="/tickets/"]', { timeout: 15000 });
      await page.click('a[href*="/tickets/"]:first-child');
      await expect(page.locator('text=AI Analysis')).toBeVisible({ timeout: 15000 });
    });
  });

  test.describe('Console Errors & Network', () => {
    test('No console errors on dashboard', async ({ page }) => {
      const errors = [];
      page.on('console', msg => {
        if (msg.type() === 'error') errors.push(msg.text());
      }

      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/dashboard`);
      await page.waitForTimeout(3000);

      const criticalErrors = errors.filter(e => !e.includes('Warning') && !e.includes('DevTools') && !e.includes('SourceMap'));
      console.log('Console errors:', errors);
      expect(criticalErrors).toHaveLength(0);
    });

    test('No failed network requests', async ({ page }) => {
      const failedRequests = [];
      page.on('response', response => {
        if (!response.ok() && response.status() !== 401 && response.status() !== 429) {
          failedRequests.push(`${response.url()} - ${response.status()}`);
        }
      });

      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`, { timeout: 15000 });

      await page.goto(`${BASE_URL}/dashboard`);
      await page.waitForTimeout(3000);

      const unexpectedFailures = failedRequests.filter(r => !r.includes('401') && !r.includes('429'));
      console.log('Failed requests:', failedRequests);
      expect(unexpectedFailures).toHaveLength(0);
    });
  });

  test.describe('Mobile Viewport', () => {
    test('Mobile viewport works', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto(`${BASE_URL}/login`);
      await page.waitForSelector('input[type="email"]', { timeout: 30000 });
      await expect(page.locator('h1')).toContainText('Welcome back');
      await page.fill('input[type="email"]', 'test-customer-pw@example.com');
      await page.fill('input[type="password"]', 'TestPass123!');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(`${BASE_URL}/dashboard`, { timeout: 15000 });
    });
  });
});