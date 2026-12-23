// การตั้งค่าคอลัมน์ของผู้ใช้ (ซ่อน/แสดง + ความกว้าง) เก็บใน localStorage (สัปดาห์ 2 วัน 2)
//
// ทำไม localStorage ไม่ใช่ URL: เป็นความชอบส่วนตัว ไม่ใช่ "สิ่งที่กำลังดู"
//   ส่งลิงก์ให้เพื่อนแล้วเพื่อนควรเห็นตัวกรองและการเรียงเดียวกัน (URL) แต่ไม่ควรโดนซ่อนคอลัมน์ตามเรา
//
// ข้อมูลที่อ่านจาก localStorage = ข้อมูลจากภายนอก ต้องตรวจเหมือนข้อมูลจาก API:
//   - เขียนโดยแอปรุ่นเก่า (คอลัมน์ที่ถูกลบหรือเปลี่ยนชื่อไปแล้ว)
//   - ถูกแก้มือใน DevTools / JSON เสีย / โดน extension อื่นเขียนทับ
//   - localStorage ใช้ไม่ได้เลย (Safari private mode บางรุ่น, นโยบายองค์กร) → getItem/setItem throw
//   อะไรผิด → ใช้ค่าเริ่มต้น ห้ามทำให้หน้าพัง (ตารางใช้ไม่ได้เพราะค่าตั้งความกว้างเสีย ไม่คุ้ม)

// zod/mini: ไฟล์นี้อยู่ใน chunk ของหน้า proposals · ใช้ zod ตัวเต็มที่นี่ = ทั้งตัวติดมากับหน้าแรกอีก (สัปดาห์ 3 วัน 2)
import * as z from 'zod/mini'

export const COLUMN_PREFS_KEY = 'rc.proposals.columns'

export interface ColumnPrefs {
  visibility: Record<string, boolean>
  sizing: Record<string, number>
}

export const DEFAULT_COLUMN_PREFS: ColumnPrefs = { visibility: {}, sizing: {} }

// version: ถ้าวันหน้าเปลี่ยนรูปแบบ ค่าเก่าจะไม่ผ่าน schema แล้วกลับเป็นค่าเริ่มต้น (หรือเขียนตัวแปลงจาก v1 → v2)
const storedSchema = z.object({
  version: z.literal(1),
  visibility: z.record(z.string(), z.boolean()),
  // Zod 4: z.number() ไม่รับ Infinity / NaN อยู่แล้ว (เดิมเขียน .finite() ซึ่ง v4 ไม่ต้องใช้)
  sizing: z.record(z.string(), z.number().check(z.positive())),
})

interface Rules {
  /** id ของคอลัมน์ที่ผู้ใช้ซ่อนได้ (คอลัมน์อื่นเช่น SKU ห้ามซ่อน แม้ค่าที่เก็บไว้จะบอกให้ซ่อน) */
  hideable: readonly string[]
  /** id ของคอลัมน์ที่ปรับความกว้างได้ */
  resizable: readonly string[]
}

const pick = <T>(record: Record<string, T>, allowed: readonly string[]) =>
  Object.fromEntries(Object.entries(record).filter(([id]) => allowed.includes(id)))

export function loadColumnPrefs(rules: Rules, storage: Storage | undefined = globalThis.localStorage): ColumnPrefs {
  try {
    const raw = storage?.getItem(COLUMN_PREFS_KEY)
    if (!raw) return DEFAULT_COLUMN_PREFS
    const parsed = storedSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) return DEFAULT_COLUMN_PREFS
    // ทิ้ง id ที่ไม่รู้จักหรือไม่อนุญาต (ความกว้างที่เกิน min/max ตารางบีบให้เองตอน getSize())
    return {
      visibility: pick(parsed.data.visibility, rules.hideable),
      sizing: pick(parsed.data.sizing, rules.resizable),
    }
  } catch {
    return DEFAULT_COLUMN_PREFS
  }
}

export function saveColumnPrefs(prefs: ColumnPrefs, storage: Storage | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(COLUMN_PREFS_KEY, JSON.stringify({ version: 1, ...prefs }))
  } catch {
    // เก็บไม่ได้ (เต็ม / ถูกปิด) → ยังใช้ได้ในหน้านี้ แค่จำไม่ได้หลัง refresh ไม่ต้องแจ้ง error
  }
}
