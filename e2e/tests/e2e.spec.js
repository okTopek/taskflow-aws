import { expect, test } from '@playwright/test'

test('użytkownik dodaje zadanie i widzi je na liście', async ({ page }) => {
  const title = `E2E ${Date.now()}`

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Lista zadań' })).toBeVisible()

  await page.getByTestId('task-title').fill(title)
  await page.getByTestId('task-due-date').fill('2026-12-01')
  await page.getByTestId('task-submit').click()

  await expect(page.getByText('Zadanie zostało dodane')).toBeVisible()
  const row = page.getByTestId('task-row').filter({ hasText: title })
  await expect(row).toBeVisible()

  await row.getByRole('button', { name: 'Usuń' }).click()
  await expect(page.getByText('Zadanie zostało usunięte')).toBeVisible()
  await expect(row).toHaveCount(0)
})

test('pusty formularz pokazuje błędy walidacji i nie dodaje zadania', async ({ page }) => {
  await page.goto('/')
  const rowsBefore = await page.getByTestId('task-row').count()

  await page.getByTestId('task-submit').click()

  await expect(page.getByText('Tytuł jest wymagany')).toBeVisible()
  await expect(page.getByText('Termin jest wymagany')).toBeVisible()
  await expect(page.getByTestId('task-row')).toHaveCount(rowsBefore)
})
