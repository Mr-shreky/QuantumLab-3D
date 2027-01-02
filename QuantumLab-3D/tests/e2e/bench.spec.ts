import { test, expect } from '@playwright/test'

test('Стенд НТО сохраняет положение пьезопривода при закрытии',async ({page})=>{
  await page.goto('/')
  const open=page.getByRole('button',{name:'Стенд НТО'})
  await open.click()
  const dial=page.getByLabel('Пьезопривод, В')
  await dial.fill('3.164')
  await dial.press('Enter')
  await expect(page.getByText(/Сигнал d0 · 0\.000/)).toBeVisible()
  await page.getByRole('button',{name:'Закрыть',exact:true}).click()
  await open.click()
  await expect(dial).toHaveValue('3.164')
})
