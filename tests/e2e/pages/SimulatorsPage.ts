import { type Page, type Locator } from '@playwright/test';

/**
 * Page Object Model for the 4 interactive Automotive Simulator Labs.
 */
export class SimulatorsPage {
  readonly page: Page;
  readonly heading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1 });
  }

  async gotoHub(): Promise<void> {
    await this.page.goto('/simulators');
  }

  async gotoOsek(): Promise<void> {
    await this.page.goto('/simulators/osek');
  }

  async gotoCan(): Promise<void> {
    await this.page.goto('/simulators/can');
  }

  async gotoIsoTp(): Promise<void> {
    await this.page.goto('/simulators/isotp');
  }

  async gotoUds(): Promise<void> {
    await this.page.goto('/simulators/uds');
  }

  buttonByName(name: string | RegExp): Locator {
    return this.page.getByRole('button', { name }).first();
  }
}
