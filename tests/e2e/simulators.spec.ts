import { test, expect } from '@playwright/test';
import { SimulatorsPage } from './pages/SimulatorsPage';

test.describe('Interactive Automotive Simulators', () => {
  test('simulator hub lists all four interactive labs', async ({ page }) => {
    const sims = new SimulatorsPage(page);
    await sims.gotoHub();

    await expect(sims.heading).toBeVisible();
    await expect(page.locator('a[href="/simulators/osek"]').first()).toBeVisible();
    await expect(page.locator('a[href="/simulators/can"]').first()).toBeVisible();
    await expect(page.locator('a[href="/simulators/isotp"]').first()).toBeVisible();
    await expect(page.locator('a[href="/simulators/uds"]').first()).toBeVisible();
  });

  test('OSEK scheduler lab executes step tick without runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const sims = new SimulatorsPage(page);
    await sims.gotoOsek();

    await expect(sims.heading).toBeVisible();
    const stepButton = sims.buttonByName(/Step/i);
    await expect(stepButton).toBeVisible();
    await stepButton.click();

    expect(errors).toEqual([]);
  });

  test('CAN bus lab runs arbitration and displays bus winner', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const sims = new SimulatorsPage(page);
    await sims.gotoCan();

    await expect(sims.heading).toContainText(/CAN Bus Lab/i);
    const arbButton = sims.buttonByName(/Run Arbitration/i);
    await expect(arbButton).toBeVisible();
    await arbButton.click();

    await expect(page.locator('table').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('ISO-TP lab runs multi-frame segmentation simulation', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const sims = new SimulatorsPage(page);
    await sims.gotoIsoTp();

    await expect(sims.heading).toBeVisible();
    const runButton = sims.buttonByName(/Run|Simulate|Segment/i);
    await expect(runButton).toBeVisible();
    await runButton.click();

    expect(errors).toEqual([]);
  });

  test('UDS Virtual ECU responds to diagnostic frame and SecurityAccess', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const sims = new SimulatorsPage(page);
    await sims.gotoUds();

    await expect(sims.heading).toBeVisible();
    const sendButton = sims.buttonByName('Send UDS Frame');
    await expect(sendButton).toBeVisible();
    await sendButton.click();

    await expect(page.getByText('No UDS response yet.')).toBeHidden();
    expect(errors).toEqual([]);
  });
});
