import { type Page, type Locator } from '@playwright/test';

/**
 * Page Object Model for the Workbench Overview (Home) page.
 */
export class DashboardPage {
  readonly page: Page;
  readonly heroHeading: Locator;
  readonly sidebar: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heroHeading = page.getByRole('heading', { level: 1 });
    this.sidebar = page.locator('aside');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  moduleLink(moduleSlug: string): Locator {
    return this.page.locator(`a[href="/curriculum/${moduleSlug}"]`).first();
  }

  simulatorLink(simType: 'osek' | 'can' | 'isotp' | 'uds'): Locator {
    return this.page.locator(`a[href="/simulators/${simType}"]`).first();
  }
}
