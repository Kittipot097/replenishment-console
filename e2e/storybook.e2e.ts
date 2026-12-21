// ทุก story ของ design system ในเบราว์เซอร์จริง (สัปดาห์ 4 วัน 4) · axe รวมกฎสี (jsdom ใน stories.test.tsx ตรวจสีไม่ได้)
// ไล่รายชื่อ story จาก index.json ของ Storybook ที่ build แล้ว → story ใหม่ถูกตรวจเองโดยไม่ต้องแก้ไฟล์นี้

import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'

const STORYBOOK = 'http://localhost:6007'
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test('ทุก story: render ได้และ axe (WCAG 2.2 AA รวมสี) ไม่มี violation', async ({ page, request, consoleGuard }) => {
  // iframe.html ของ Storybook ไม่ได้ระบุ favicon → Chrome ขอ /favicon.ico เองแล้วได้ 404 (ไม่ใช่ของแอป: index.html ระบุ favicon.svg)
  consoleGuard.allow(/404.*@ http:\/\/localhost:6007\/favicon\.ico$/)
  const index = (await (await request.get(`${STORYBOOK}/index.json`)).json()) as {
    entries: Record<string, { id: string; type: string; title: string; name: string }>
  }
  const stories = Object.values(index.entries).filter((e) => e.type === 'story')
  expect(stories.length).toBeGreaterThanOrEqual(20)

  for (const story of stories) {
    // a11y.manual: addon a11y ของ Storybook สั่ง axe ตรวจเองทุกครั้งที่เปิด story · ชนกับ axe ของ test → "Axe is already running"
    // ในเครื่องเร็วพอไม่ชน · บน CI ชน (สัปดาห์ 4 วัน 5) · ปิดการตรวจอัตโนมัติของ addon เฉพาะใน test (ใน Storybook ยังตรวจเหมือนเดิม)
    await page.goto(`${STORYBOOK}/iframe.html?id=${story.id}&viewMode=story&globals=a11y.manual:!true`)
    await expect(page.locator('#storybook-root > *').first()).toBeVisible()
    // รอ transition จบก่อนวัดสี (บทเรียนวัน 2 ข้อ 4.2)
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => !(a instanceof CSSTransition) || a.playState !== 'running'),
    )
    const { violations } = await new AxeBuilder({ page }).include('#storybook-root').withTags(TAGS).analyze()
    expect
      .soft(
        violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
        `${story.title} / ${story.name}`,
      )
      .toEqual([])
  }
})
