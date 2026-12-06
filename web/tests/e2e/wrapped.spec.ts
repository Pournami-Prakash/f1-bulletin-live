import { test, expect, type Page } from '@playwright/test'
import nextEnv from '@next/env'
import { readFile } from 'node:fs/promises'
nextEnv.loadEnvConfig(process.cwd())
test.skip(!Boolean(process.env.NEON_READ_DATABASE_URL || process.env.NEON_DATABASE_URL),'Wrapped integration checks require a read-only database connection')
async function chapter(page:Page,name:string){
  await page.getByRole('navigation',{name:'Jump to a chapter'}).getByRole('button',{name:new RegExp(name)}).click()
  return page.getByRole('article')
}
async function fits(page:Page){
  const overflow=await page.getByRole('article').evaluate(el=>Array.from(el.querySelectorAll('[class*=chapterContent], [class*=chapterContent]>div')).filter(e=>e.scrollHeight>e.clientHeight+2).map(e=>({class:e.className,client:e.clientHeight,scroll:e.scrollHeight})))
  expect(overflow,'the story card must fit without internal scrolling').toEqual([])
}
test('driver selection finds a story instead of leading with a points table',async({page})=>{
  await page.goto('/wrapped')
  await expect(page.getByRole('heading',{level:1})).toContainText('HAD STORIES')
  await page.getByRole('searchbox',{name:'Find a driver or team'}).fill('Antonelli')
  await expect(page.locator('ul[class*=driverShelf] li')).toHaveCount(1)
  await expect(page.locator('ul[class*=driverShelf]')).toContainText('outside the top 10')
  await page.getByRole('searchbox').fill('not-a-driver')
  await page.getByRole('button',{name:'Reset the grid'}).click()
  await page.getByRole('button',{name:'Super-subs',exact:true}).click()
  await expect(page.locator('ul[class*=driverShelf]')).toContainText('GUEST APPEARANCE')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
})
test('each chapter tells one idea in plain words and fits the card',async({page})=>{
  await page.goto('/wrapped/antonelli')
  // Approved editorial replaces the automatic season title.
  await expect(page.getByRole('article')).toContainText('Never count him out')
  await page.getByRole('button',{name:'Let’s go',exact:true}).click()
  await expect(page.getByRole('article')).toContainText('#1 on the grid')
  await expect(page.getByRole('article')).toContainText(/points scored after starting outside the top 10/i)
  await page.getByRole('button',{name:'Show the receipts'}).click()
  await expect(page.getByRole('heading',{name:'Behind this chapter.'})).toBeVisible()
  await expect(page.locator('a[href*="github.com"]')).toHaveCount(0)
  await page.getByRole('button',{name:'Spot an error? Copy chapter details'}).click()
  await expect(page.getByRole('status')).toContainText(/Chapter details copied|Mention ANT/)
  await page.getByRole('button',{name:'Close receipts'}).click()
  await expect(page.getByRole('button',{name:'Show the receipts'})).toBeFocused()
  const tabs=page.getByRole('navigation',{name:'Jump to a chapter'}).getByRole('button')
  for(let i=0;i<await tabs.count();i++){await tabs.nth(i).click();await test.step('fits: '+await tabs.nth(i).innerText(),()=>fits(page))}
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
})
test('the numbers chapter is the complete tally, grouped',async({page})=>{
  await page.goto('/wrapped/antonelli')
  const card=await chapter(page,'Your numbers')
  expect(await card.getByRole('definition').count()).toBeGreaterThanOrEqual(25)
  for(const group of ['Results','On track','Starts and finishes'])await expect(card.getByRole('heading',{name:group,exact:true})).toBeVisible()
  for(const label of ['Championship','Total points','GP laps','Kilometres','Laps led','Top-three laps'])await expect(card.getByRole('term').filter({hasText:new RegExp('^'+label+'$')})).toBeVisible()
})
test('a race told in one chapter is not retold in another',async({page})=>{
  await page.goto('/wrapped/antonelli')
  await expect(await chapter(page,'The stat nobody noticed')).toContainText('Won a Grand Prix from 19th on the grid.')
  const best=await chapter(page,'Your best Sunday')
  await expect(best).not.toContainText(/Italian GP/)
})
test('a tough season leads with its best moments, not its retirements',async({page})=>{
  await page.goto('/wrapped/stroll')
  const tabs=page.getByRole('navigation',{name:'Jump to a chapter'}).getByRole('button')
  // The story chapters never lead with retirements; the complete tally lists them as one neutral row.
  for(let i=0;i<await tabs.count();i++){await tabs.nth(i).click();if(/Your numbers/.test(await tabs.nth(i).innerText()))continue;await expect(page.getByRole('article')).not.toContainText(/retirements/i)}
})
test('rapid keyboard navigation, reduced motion and poster export preserve the story',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/wrapped/antonelli')
  await expect(page.getByRole('button',{name:'Let’s go',exact:true})).toBeEnabled()
  for(let i=0;i<9;i++)await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('article').getByRole('heading')).toContainText(/Lap \d+ of \d+/)
  await page.keyboard.press('End');await page.getByRole('button',{name:'night poster',exact:true}).click()
  await expect(page.getByRole('heading',{name:/Antonelli\.\s*Wrapped\./})).toBeVisible()
  const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'Save poster',exact:true}).click()
  const download=await downloading;const file=await download.path(),buffer=await readFile(file!)
  expect(buffer.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(buffer.readUInt32BE(16)).toBe(1080);expect(buffer.readUInt32BE(20)).toBe(1350)
  await expect(page.getByRole('status')).toContainText('Your season poster is saved.')
  await page.goto('/wrapped/ryo_hirakawa');await expect(page.getByRole('button',{name:'Let’s go',exact:true})).toBeEnabled();await page.keyboard.press('End')
  await expect(page.getByRole('button',{name:'Save poster'})).toBeVisible()
})

test('headline race charts start with a contributing race and have touch-sized navigation', async ({ page }) => {
  await page.goto('/wrapped/antonelli')
  await chapter(page, 'Your best stat')
  const readout = page.locator('[class*=barReadout]')
  await expect(readout).toContainText('started outside the top 10')
  const before = await readout.innerText()
  const previous = page.getByRole('button', { name: '← Previous race', exact: true })
  const next = page.getByRole('button', { name: 'Next race →', exact: true })
  for (const control of [previous, next]) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await previous.click()
  await expect(readout).not.toHaveText(before)
  await next.click()
  await expect(readout).toContainText('started outside the top 10')
})
