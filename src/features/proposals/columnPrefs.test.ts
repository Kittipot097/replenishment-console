// ค่าใน localStorage = ข้อมูลจากภายนอก: ทุกกรณีที่ผิด ต้องได้ค่าเริ่มต้นและไม่ throw

import { describe, expect, it } from 'vitest'
import { COLUMN_PREFS_KEY, DEFAULT_COLUMN_PREFS, loadColumnPrefs, saveColumnPrefs } from './columnPrefs'

const rules = { hideable: ['productName', 'onOrder'], resizable: ['sku', 'productName'] }

/** Storage ปลอมที่มีค่าเดียว (หรือ throw เหมือน localStorage ที่ถูกปิด) */
function storageWith(value: string | null, { throws = false } = {}): Storage {
  return {
    getItem: () => {
      if (throws) throw new DOMException('denied', 'SecurityError')
      return value
    },
    setItem: () => {
      if (throws) throw new DOMException('full', 'QuotaExceededError')
    },
  } as unknown as Storage
}
const json = (v: unknown) => storageWith(JSON.stringify(v))

describe('loadColumnPrefs', () => {
  it('ยังไม่เคยเก็บ → ค่าเริ่มต้น', () => {
    expect(loadColumnPrefs(rules, storageWith(null))).toEqual(DEFAULT_COLUMN_PREFS)
  })

  it('ค่าที่ถูกต้อง → ใช้ได้ แต่ทิ้ง id ที่ไม่รู้จักหรือไม่อนุญาต', () => {
    const prefs = loadColumnPrefs(
      rules,
      json({
        version: 1,
        visibility: { productName: false, sku: false, removedColumn: false },
        sizing: { productName: 300, select: 999, removedColumn: 50 },
      }),
    )
    expect(prefs).toEqual({ visibility: { productName: false }, sizing: { productName: 300 } })
  })

  it.each([
    ['JSON เสีย', storageWith('{oops')],
    ['รุ่นอื่น', json({ version: 2, visibility: {}, sizing: {} })],
    ['ไม่มี version', json({ visibility: {}, sizing: {} })],
    ['ความกว้างติดลบ', json({ version: 1, visibility: {}, sizing: { sku: -5 } })],
    ['ความกว้างเป็นข้อความ', json({ version: 1, visibility: {}, sizing: { sku: '200px' } })],
    ['visibility เป็น "false" (ข้อความ)', json({ version: 1, visibility: { onOrder: 'false' }, sizing: {} })],
    ['เป็น array', json([1, 2, 3])],
    ['localStorage ใช้ไม่ได้ (throw)', storageWith(null, { throws: true })],
  ])('%s → ค่าเริ่มต้น', (_, storage) => {
    expect(loadColumnPrefs(rules, storage)).toEqual(DEFAULT_COLUMN_PREFS)
  })
})

describe('saveColumnPrefs', () => {
  it('เขียนพร้อม version', () => {
    const writes: [string, string][] = []
    const storage = { setItem: (k: string, v: string) => writes.push([k, v]) } as unknown as Storage
    saveColumnPrefs({ visibility: { onOrder: false }, sizing: { sku: 150 } }, storage)
    expect(writes).toEqual([
      [COLUMN_PREFS_KEY, JSON.stringify({ version: 1, visibility: { onOrder: false }, sizing: { sku: 150 } })],
    ])
  })

  it('เขียนไม่ได้ (เต็ม / ถูกปิด) → ไม่ throw', () => {
    expect(() => saveColumnPrefs(DEFAULT_COLUMN_PREFS, storageWith(null, { throws: true }))).not.toThrow()
  })
})
