import { test, expect } from '@playwright/test';
import { DashboardPage } from './pages/DashboardPage';
import { LessonPage } from './pages/LessonPage';

test.describe('Learner Curriculum & Quiz Workflow', () => {
  test('dashboard loads with modules and simulator navigation', async ({ page }) => {
    const dashboard = new DashboardPage(page);
    await dashboard.goto();

    await expect(dashboard.heroHeading).toBeVisible();
    await expect(dashboard.sidebar).toBeVisible();
    await expect(dashboard.moduleLink('00-program-lifecycle')).toBeVisible();
    await expect(dashboard.moduleLink('01-firmware-c-cpp')).toBeVisible();
  });

  test('navigates to Module 01 (Embedded C/C++ & MISRA) and opens volatile lesson', async ({ page }) => {
    const lessonPage = new LessonPage(page);
    await lessonPage.gotoModule('01-firmware-c-cpp');

    await expect(lessonPage.heading).toBeVisible();
    const volatileLink = lessonPage.lessonLink('01-firmware-c-cpp', 'firmware-volatile-01');
    await expect(volatileLink).toBeVisible();
    await volatileLink.click();

    await expect(page).toHaveURL(/\/curriculum\/01-firmware-c-cpp\/firmware-volatile-01/);
    await expect(lessonPage.heading).toBeVisible();
  });

  test('renders Module 00 lesson content and interactive quiz block', async ({ page }) => {
    const lessonPage = new LessonPage(page);
    await lessonPage.gotoLesson('00-program-lifecycle', 'program-lifecycle-reset-01');

    await expect(lessonPage.heading).toBeVisible();
    await expect(lessonPage.submitQuizButton).toBeVisible();

    // Select first quiz option button inside the quiz card and submit
    const firstOption = page.getByRole('button', { name: /^\[/ }).first();
    await expect(firstOption).toBeVisible();
    await firstOption.click();
    await lessonPage.submitQuizButton.click();

    await expect(lessonPage.retryQuizButton).toBeVisible();
  });
});
