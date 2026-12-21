// หน้าเลือก parameter (สัปดาห์ 4 วัน 3) · กัน bug-1 ใน docs/debugging/
// รายการตัวอย่างสองชุดต้องเป็นคนละชุด: ถ้า query key ของสองชุดเหมือนกัน (ลืมใส่ `missing`) ทั้งสองจะอ่าน cache ก้อนเดียว
// ตรวจตามที่ผู้ใช้เห็น (รายการบนจอ + กดแล้วได้หน้าอะไร) ไม่ตรวจหน้าตาของ key: key ที่ "ถูก" มีได้หลายแบบ แต่อาการที่ผิดมีแบบเดียว

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import { loginAs, logout, renderRoute } from '../../test/utils'
import './ParameterLookupPage'

afterEach(() => logout())

const linksIn = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('link')

it('ตัวอย่าง "มี parameter แล้ว" กับ "ยังไม่มี parameter" เป็นคนละชุด · กดรายการที่ยังไม่มีแล้วได้ฟอร์มสร้างใหม่', async () => {
  const user = userEvent.setup()
  loginAs('planner')
  await renderRoute('/parameters')

  await waitFor(() => {
    expect(linksIn('มี parameter แล้ว (ตัวอย่าง)').length).toBeGreaterThan(0)
    expect(linksIn('ยังไม่มี parameter (สร้างใหม่)').length).toBeGreaterThan(0)
  })
  const existing = linksIn('มี parameter แล้ว (ตัวอย่าง)').map((l) => l.textContent)
  const missing = linksIn('ยังไม่มี parameter (สร้างใหม่)').map((l) => l.textContent)
  expect(missing.filter((pair) => existing.includes(pair))).toEqual([])

  await user.click(linksIn('ยังไม่มี parameter (สร้างใหม่)')[0]!)
  expect(await screen.findByText('ยังไม่มี parameter ของคู่นี้ · บันทึกแล้วจะสร้างใหม่')).toBeInTheDocument()
})
