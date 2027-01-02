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

test('Юстировка m1 и возврат к опоре',async ({page})=>{
  await page.goto('/')
  await page.locator('.tree button').filter({hasText:'m1'}).click()
  await page.getByText('Юстировка и линейка').click()
  const panel=page.locator('.align')
  await panel.getByRole('button',{name:'Y',exact:true}).click()
  await panel.getByLabel('Шаг юстировки').selectOption('100')
  await panel.getByText('+ 100 мкрад').click()
  await expect(panel).toContainText('d0 · расхождение')
  await panel.getByText('Вернуть').click()
  await expect(panel).toContainText('d0 · совмещены')
})

test('Кольца и поляризация на экране',async ({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Стенд НТО'}).click()
  await page.getByText('Кольца',{exact:true}).click()
  await expect(page.locator('.fringes')).toContainText('Разность кривизн, 1/м · 1')
  await page.getByLabel('Анализатор, °').fill('90')
  await page.getByLabel('Анализатор, °').press('Enter')
  await expect(page.locator('.fringes')).toContainText('не определена')
})

test('Самостоятельное измерение и проверка результата',async ({page})=>{
  await page.goto('/')
  await page.getByLabel('Сцена',{exact:true}).selectOption('michelson')
  await page.getByRole('button',{name:'Тренировка'}).click()
  const panel=page.getByRole('dialog',{name:'Практикум Майкельсона'})
  for(const v of ['0','2.59','5.19']){
    await panel.getByLabel('Привод, В').fill(v)
    await panel.getByRole('button',{name:'Измерить'}).click()
  }
  await expect(panel.locator('tbody tr')).toHaveCount(3)
  await panel.getByLabel('Ответ, нм/В').fill('61')
  await panel.getByRole('button',{name:'Проверить'}).click()
  await expect(panel.locator('output')).toContainText('Верно')
  await panel.getByRole('button',{name:'Новый вариант'}).click()
  await expect(panel.locator('tbody tr')).toHaveCount(0)
})
