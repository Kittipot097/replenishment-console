// สัปดาห์ 2 วัน 4: ฟอร์มแก้ replenishment parameter
// ครอบเกณฑ์ของ PLAN: validation ข้ามฟิลด์ · error จาก server ตรงช่องที่ผิด · เตือนเมื่อปิดหน้าโดยยังไม่บันทึก
// และกรณีที่ฟอร์มจริงเจอ: มีคนบันทึกก่อน (409) · สร้างใหม่ · ไม่มีสิทธิ์แก้ · เปลี่ยนคู่ SKU/สาขาในหน้าเดิม

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import type { ReplenishmentParameter } from '../../domain/types'
import { getDb, paramKey } from '../../mocks/db'
import { server } from '../../mocks/node'
import { loginAs, logout, renderRoute } from '../../test/utils'

afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

const LABEL = {
  min: 'สต๊อกขั้นต่ำ (minStock)',
  reorder: 'จุดสั่งซื้อ (reorderPoint)',
  max: 'สต๊อกสูงสุด (maxStock)',
  lead: 'ระยะเวลารอของ (วัน)',
}

/** parameter ตัวแรกในข้อมูลจำลอง (ทุก test ได้ตัวเดิม เพราะ seed ตายตัว และ db ถูกรีเซ็ตหลังทุก test) */
function existing(): ReplenishmentParameter {
  return getDb().parameters.values().next().value!
}
const urlOf = (p: { sku: string; locationId: string }) => `/parameters/${p.sku}/${p.locationId}`

async function openForm(p: { sku: string; locationId: string }, role: 'planner' | 'viewer' = 'planner') {
  loginAs(role)
  const result = await renderRoute(urlOf(p))
  await screen.findByRole('form', { name: 'แก้ replenishment parameter' })
  return result
}

const input = (label: string) => screen.getByLabelText(label) as HTMLInputElement
const saveButton = () => screen.getByRole('button', { name: /^(บันทึก|สร้าง parameter|กำลังบันทึก…)$/ })

async function replace(user: ReturnType<typeof userEvent.setup>, label: string, value: string) {
  await user.clear(input(label))
  await user.type(input(label), value)
}

/** PUT ครั้งถัดไปตอบ 400 VALIDATION_FAILED พร้อม fields ที่กำหนด (กฎที่มีแต่เซิร์ฟเวอร์รู้) */
function rejectSaveWith(fields: Record<string, string>) {
  server.use(
    http.put('*/api/parameters/:sku/:locationId', () =>
      HttpResponse.json(
        { error: { code: 'VALIDATION_FAILED', message: 'ข้อมูลไม่ถูกต้อง', requestId: 'req_test', fields } },
        { status: 400 },
      ),
    ),
  )
}

function spyPuts() {
  const bodies: Record<string, unknown>[] = []
  server.events.on('request:start', async ({ request }) => {
    if (request.method === 'PUT') bodies.push(await request.clone().json())
  })
  return bodies
}

describe('โหลดและบันทึก', () => {
  it('แสดงค่าในระบบ · แก้แล้วบันทึก: ส่งตัวเลข + version ที่เริ่มแก้ · ได้เวอร์ชันใหม่ และกลับเป็น "ยังไม่ได้แก้"', async () => {
    const p = existing()
    const puts = spyPuts()
    const user = userEvent.setup()
    await openForm(p)

    expect(input(LABEL.min)).toHaveValue(String(p.minStock))
    expect(input(LABEL.max)).toHaveValue(String(p.maxStock))
    expect(saveButton()).toBeDisabled() // ยังไม่ได้แก้

    await replace(user, LABEL.max, '1,500') // จุลภาคได้
    await user.click(saveButton())

    expect(await screen.findByRole('status')).toHaveTextContent(`บันทึกแล้ว (เวอร์ชัน ${p.version + 1})`)
    expect(puts).toHaveLength(1)
    expect(puts[0]).toMatchObject({ maxStock: 1500, minStock: p.minStock, version: p.version })
    expect(typeof puts[0]!.minStock).toBe('number') // ไม่ใช่ข้อความ '12'
    expect(input(LABEL.max)).toHaveValue('1500')
    expect(saveButton()).toBeDisabled()
    expect(getDb().parameters.get(paramKey(p.sku, p.locationId))?.maxStock).toBe(1500)
  })

  it('คู่ที่ยังไม่มี parameter: เริ่มจากค่าเริ่มต้น · สร้างด้วย version 0', async () => {
    const db = getDb()
    const product = db.products.find((x) => !db.parameters.has(paramKey(x.sku, db.locations[0]!.id)))!
    const pair = { sku: product.sku, locationId: db.locations[0]!.id }
    const puts = spyPuts()
    const user = userEvent.setup()
    await openForm(pair)

    expect(screen.getByText(/ยังไม่มี parameter ของคู่นี้/)).toBeInTheDocument()
    await replace(user, LABEL.max, '300')
    await user.click(screen.getByRole('button', { name: 'สร้าง parameter' }))

    expect(await screen.findByRole('status')).toHaveTextContent('บันทึกแล้ว (เวอร์ชัน 1)')
    expect(puts[0]).toMatchObject({ version: 0, maxStock: 300 })
  })

  it('viewer: ดูได้อย่างเดียว ช่องทั้งหมด disabled และไม่มีปุ่มบันทึก', async () => {
    await openForm(existing(), 'viewer')
    expect(screen.getByText(/ดูได้อย่างเดียว/)).toBeInTheDocument()
    expect(input(LABEL.min)).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'บันทึก' })).not.toBeInTheDocument()
  })

  it('เปลี่ยนไปคู่อื่นในหน้าเดิม: ฟอร์มแสดงค่าของคู่ใหม่ (ไม่ค้างค่าของคู่ก่อน)', async () => {
    const [a, b] = [...getDb().parameters.values()].filter(
      (x, _i, all) => x.maxStock !== all[0]!.maxStock || x === all[0],
    )
    const { router } = await openForm(a!)
    expect(input(LABEL.max)).toHaveValue(String(a!.maxStock))

    await router.navigate({ to: '/parameters/$sku/$locationId', params: { sku: b!.sku, locationId: b!.locationId } })
    await waitFor(() => expect(input(LABEL.max)).toHaveValue(String(b!.maxStock)))

    // กลับไปคู่แรกที่อยู่ใน cache แล้ว: ไม่มีช่วง "กำลังโหลด" มาคั่น → ฟอร์มไม่ถูก unmount
    // ถ้าไม่มี key ตรงนี้ฟอร์มจะยังแสดงค่าของ b (mutation test: ไปคู่ใหม่ที่ยังไม่โหลดอย่างเดียวจับไม่ได้)
    await router.navigate({ to: '/parameters/$sku/$locationId', params: { sku: a!.sku, locationId: a!.locationId } })
    await screen.findByText(`${a!.sku} · ${a!.locationId}`) // breadcrumb ของคู่แรก = route เปลี่ยนแล้ว
    expect(input(LABEL.max)).toHaveValue(String(a!.maxStock))
  })
})

describe('validation ข้ามฟิลด์ (min ≤ reorderPoint ≤ max)', () => {
  it('ยังไม่เตือนระหว่างพิมพ์ครั้งแรก · ออกจากช่องแล้วเตือนที่ reorderPoint · แก้ min กลับ error หายเอง', async () => {
    const p = existing()
    const user = userEvent.setup()
    await openForm(p)
    const tooHigh = String(p.reorderPoint + 1)

    await replace(user, LABEL.min, tooHigh)
    expect(screen.queryByText(/ต้องไม่น้อยกว่าสต๊อกขั้นต่ำ/)).not.toBeInTheDocument() // mode onTouched
    await user.tab()
    expect(await screen.findByText(`ต้องไม่น้อยกว่าสต๊อกขั้นต่ำ (${Number(tooHigh).toLocaleString()})`)).toBeInTheDocument()
    expect(input(LABEL.reorder)).toHaveAttribute('aria-invalid', 'true')

    // แก้ที่ min (ไม่ได้แตะ reorderPoint): error ที่ reorderPoint ต้องหายด้วย (deps)
    await replace(user, LABEL.min, '0')
    await waitFor(() => expect(input(LABEL.reorder)).toHaveAttribute('aria-invalid', 'false'))
  })

  it('max น้อยกว่า reorderPoint → error ที่ max · กดบันทึกไม่ส่ง request และ focus ช่องที่ผิด', async () => {
    const p = existing()
    const puts = spyPuts()
    const user = userEvent.setup()
    await openForm(p)

    await replace(user, LABEL.max, String(p.reorderPoint - 1))
    await user.click(saveButton())

    expect(await screen.findByText(`ต้องไม่น้อยกว่าจุดสั่งซื้อ (${p.reorderPoint.toLocaleString()})`)).toBeInTheDocument()
    expect(input(LABEL.max)).toHaveFocus()
    expect(puts).toHaveLength(0)
  })
})

describe('error จากเซิร์ฟเวอร์', () => {
  it('400 + fields → ข้อความลงที่ช่องนั้นและ focus · แก้ช่องนั้นแล้ว error ของเซิร์ฟเวอร์หาย', async () => {
    // กฎที่ฟอร์มไม่รู้ (เช่น ความจุของคลัง) → เซิร์ฟเวอร์เป็นคนตรวจ
    rejectSaveWith({ maxStock: 'เกินความจุของสาขา (800)', version: 'เก่าเกินไป' })
    const p = existing()
    const user = userEvent.setup()
    await openForm(p)

    await replace(user, LABEL.max, '900')
    await user.click(saveButton())

    expect(await screen.findByText('เกินความจุของสาขา (800)')).toBeInTheDocument()
    expect(input(LABEL.max)).toHaveFocus()
    // field ที่ไม่ใช่ช่องในฟอร์มไม่หายไปเงียบๆ
    expect(screen.getByRole('alert')).toHaveTextContent('version: เก่าเกินไป')

    await user.type(input(LABEL.max), '0')
    await waitFor(() => expect(screen.queryByText('เกินความจุของสาขา (800)')).not.toBeInTheDocument())
  })

  it('400 หลายช่อง → focus ช่องบนสุดของฟอร์ม ไม่ใช่ตามลำดับ key ที่เซิร์ฟเวอร์ส่ง', async () => {
    rejectSaveWith({ maxStock: 'เกินความจุ', minStock: 'ต่ำกว่านโยบายของสาขา' })
    const user = userEvent.setup()
    await openForm(existing())

    await replace(user, LABEL.max, '900')
    await user.click(saveButton())

    expect(await screen.findByText('ต่ำกว่านโยบายของสาขา')).toBeInTheDocument()
    expect(screen.getByText('เกินความจุ')).toBeInTheDocument()
    expect(input(LABEL.min)).toHaveFocus()
  })

  it('400 ที่ช่องรอบทบทวน (radio ผ่าน Controller) → focus ปุ่มแรกของกลุ่ม', async () => {
    // Controller เรียก ref.focus() ตรงๆ (ไม่หา input ข้างในให้เหมือน register) → ต้องส่ง ref ถึง <input type=radio>
    rejectSaveWith({ reviewCycle: 'สาขานี้ต้องทบทวนทุกวัน' })
    const user = userEvent.setup()
    await openForm(existing())

    await replace(user, LABEL.max, '900')
    await user.click(saveButton())

    expect(await screen.findByText('สาขานี้ต้องทบทวนทุกวัน')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'ทุกวัน' })).toHaveFocus()
  })

  it('409 มีคนบันทึกก่อน → แสดงช่องที่ต่าง · "ใช้ค่าในระบบ" ทิ้งที่แก้', async () => {
    const p = existing()
    const user = userEvent.setup()
    await openForm(p)
    await replace(user, LABEL.max, String(p.maxStock + 10))

    // อีกคนบันทึก leadTimeDays ไปก่อน (เขียนลง db ของ mock ตรงๆ เหมือนอีกแท็บ)
    const other = { ...p, leadTimeDays: p.leadTimeDays === 1 ? 2 : 1, version: p.version + 1, updatedBy: 'u-other' }
    getDb().parameters.set(paramKey(p.sku, p.locationId), other)
    await user.click(saveButton())

    const panel = await screen.findByRole('alert')
    expect(panel).toHaveTextContent(`มีคนบันทึก parameter นี้ไปก่อนแล้ว (เวอร์ชัน ${other.version} โดย u-other)`)
    const diff = within(panel).getByRole('table', { name: 'ค่าที่ต่างกัน' })
    expect(within(diff).getAllByRole('row')).toHaveLength(3) // หัวตาราง + leadTime + maxStock
    expect(saveButton()).toBeDisabled() // ต้องเลือกก่อน

    await user.click(screen.getByRole('button', { name: 'ใช้ค่าในระบบ (ทิ้งที่ฉันแก้)' }))
    expect(input(LABEL.max)).toHaveValue(String(p.maxStock))
    expect(input(LABEL.lead)).toHaveValue(String(other.leadTimeDays))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('409 → "เก็บค่าของฉันไว้" แล้วบันทึกทับด้วยเวอร์ชันล่าสุด', async () => {
    const p = existing()
    const puts = spyPuts()
    const user = userEvent.setup()
    await openForm(p)
    await replace(user, LABEL.max, String(p.maxStock + 10))
    getDb().parameters.set(paramKey(p.sku, p.locationId), { ...p, version: p.version + 1 })
    await user.click(saveButton())

    await user.click(await screen.findByRole('button', { name: 'เก็บค่าของฉันไว้ แล้วบันทึกทับ' }))
    expect(input(LABEL.max)).toHaveValue(String(p.maxStock + 10))
    await user.click(saveButton())

    expect(await screen.findByRole('status')).toHaveTextContent(`บันทึกแล้ว (เวอร์ชัน ${p.version + 2})`)
    expect(puts.map((b) => b.version)).toEqual([p.version, p.version + 1])
  })
})

describe('เตือนเมื่อออกจากหน้าโดยยังไม่บันทึก', () => {
  it('แก้แล้วกดเมนูอื่น → ถาม · "อยู่ต่อ" ค่ายังอยู่ · "ออกโดยไม่บันทึก" ไปหน้าใหม่', async () => {
    const p = existing()
    const user = userEvent.setup()
    const { router } = await openForm(p)
    await replace(user, LABEL.max, '999')

    await user.click(screen.getByRole('link', { name: 'Proposals' }))
    const dialog = await screen.findByRole('dialog', { name: 'ออกจากหน้านี้โดยไม่บันทึก?' })
    expect(within(dialog).getByRole('button', { name: 'อยู่ต่อ' })).toHaveFocus() // ปุ่มที่ปลอดภัยได้ focus

    await user.click(within(dialog).getByRole('button', { name: 'อยู่ต่อ' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe(urlOf(p))
    expect(input(LABEL.max)).toHaveValue('999')

    await user.click(screen.getByRole('link', { name: 'Proposals' }))
    await user.click(await screen.findByRole('button', { name: 'ออกโดยไม่บันทึก' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/proposals'))
  })

  it('ไม่ได้แก้ หรือบันทึกแล้ว → ออกได้เลยไม่ถาม', async () => {
    const p = existing()
    const user = userEvent.setup()
    const { router } = await openForm(p)
    await replace(user, LABEL.max, String(p.maxStock + 1))
    await user.click(saveButton())
    await screen.findByRole('status')

    await user.click(screen.getByRole('link', { name: 'Proposals' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/proposals'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('แก้กลับเป็นค่าเดิม = ไม่ถือว่าแก้ (isDirty เทียบค่า ไม่ใช่นับว่าเคยพิมพ์)', async () => {
    const p = existing()
    const user = userEvent.setup()
    const { router } = await openForm(p)
    await replace(user, LABEL.max, '1')
    await replace(user, LABEL.max, String(p.maxStock))

    expect(saveButton()).toBeDisabled()
    await user.click(screen.getByRole('link', { name: 'Proposals' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/proposals'))
  })
})

describe('หน้าเลือก SKU และสาขา', () => {
  it('พิมพ์ตัวเล็กได้ · รูปแบบผิดเตือนที่ช่อง · ถูกแล้วไปหน้าแก้', async () => {
    loginAs('planner')
    const user = userEvent.setup()
    const { router } = await renderRoute('/parameters')
    const form = await screen.findByRole('form', { name: 'เลือก SKU และสาขา' })

    await user.type(within(form).getByLabelText('SKU'), 'abc')
    await user.click(within(form).getByRole('button', { name: 'เปิด' }))
    expect(await within(form).findByText('รูปแบบ SKU-000123')).toBeInTheDocument()
    expect(within(form).getByText('เลือกสาขา')).toBeInTheDocument()

    await user.clear(within(form).getByLabelText('SKU'))
    await user.type(within(form).getByLabelText('SKU'), 'sku-000123')
    await user.click(within(form).getByRole('combobox', { name: 'สาขา' }))
    await user.click(await screen.findByRole('option', { name: /^ST-001/ }))
    await user.click(within(form).getByRole('button', { name: 'เปิด' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/parameters/SKU-000123/ST-001'))
  })
})
