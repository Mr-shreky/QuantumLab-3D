import { test,expect } from '@playwright/test'

test('Дополнительные 3D-сцены загружаются с лучами и поддерживают отмену',async({page})=>{
  await page.goto('/')
  const menu=page.getByLabel('Сцена',{exact:true})
  for(const [id,count] of [['sagnac_square',6],['sagnac_triangle',5],['michelson_folded',8],['mach_zehnder_cascade',12]] as const){
    await menu.selectOption(id)
    await expect(page.locator('.tree button')).toHaveCount(count)
    await expect(page.locator('.outcomes')).toContainText('d0')
    await page.getByRole('button',{name:'Пути',exact:true}).click()
    await expect(page.locator('.paths tbody tr').first()).toContainText('source')
    await page.keyboard.press('Escape')
  }
  await page.keyboard.press('Control+z')
  await expect(page.locator('.scene-title')).toContainText('сложенные плечи')
})
