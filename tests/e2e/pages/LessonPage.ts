import { type Page, type Locator } from '@playwright/test';

/**
 * Page Object Model for Module Overview & Lesson / Quiz pages.
 */
export class LessonPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly submitQuizButton: Locator;
  readonly retryQuizButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1 });
    this.submitQuizButton = page.getByRole('button', { name: 'Submit Answer' }).first();
    this.retryQuizButton = page.getByRole('button', { name: 'Try Again' }).first();
  }

  async gotoModule(moduleSlug: string): Promise<void> {
    await this.page.goto(`/curriculum/${moduleSlug}`);
  }

  async gotoLesson(moduleSlug: string, lessonSlug: string): Promise<void> {
    await this.page.goto(`/curriculum/${moduleSlug}/${lessonSlug}`);
  }

  lessonLink(moduleSlug: string, lessonSlug: string): Locator {
    return this.page.locator(`a[href="/curriculum/${moduleSlug}/${lessonSlug}"]`).first();
  }
}
