// สัปดาห์ 2 วัน 6: เลื่อนในตารางด้วยปุ่มลูกศร (ARIA grid pattern แบบ roving tabindex)
// อ้างอิง: WAI-ARIA Authoring Practices "Data Grid" (www.w3.org/WAI/ARIA/apg/patterns/grid/)
//
// ปัญหาของตารางเดิม: ทุกปุ่มในตารางอยู่ในลำดับ Tab → หน้า 25 แถว มีจุดหยุด Tab ~75 จุด (เลือก + ID + อนุมัติ + ปฏิเสธ ทุกแถว)
// คนใช้คีย์บอร์ดต้องกด Tab ผ่านทั้งตารางเพื่อไปถึงปุ่มเปลี่ยนหน้า
//
// grid: ทั้งตารางเป็นจุดหยุด Tab "จุดเดียว" (เซลล์ที่ active) · ข้างในเลื่อนด้วยลูกศร · Tab อีกครั้ง = ออกจากตาราง
//   tabIndex=0 อยู่ที่เซลล์ active เซลล์เดียว ที่เหลือ -1 (roving tabindex) · กลับเข้าตารางแล้วอยู่ที่เดิม
//
// เซลล์ไหน focus อะไร:
//   ไม่มีปุ่ม (ตัวเลข ข้อความ)         → ตัวเซลล์ (screen reader อ่านค่าในเซลล์)
//   มีปุ่มเดียว (checkbox, ID, หัวคอลัมน์ที่เรียงได้) → ตัวปุ่มเลย (กด Space/Enter ได้ทันที ไม่ต้องเข้าไปอีกชั้น)
//   มีหลายปุ่ม (อนุมัติ + ปฏิเสธ)       → ตัวเซลล์ · Enter = เข้าไปที่ปุ่มแรก · ←/→ ระหว่างปุ่ม · Escape = กลับมาที่เซลล์
//
// ปุ่ม: ←↑→↓ ทีละเซลล์ · Home/End ต้น/ท้ายแถว · Ctrl+Home/End เซลล์แรก/สุดท้ายของตาราง
//
// ทำ tabIndex ด้วย DOM ตรงๆ หลัง render (ไม่ใช่ prop): ปุ่มอยู่ใน cell renderer ของ TanStack Table + component ของ MUI
// ถ้าทำเป็น prop ทุก renderer ต้องรู้ว่าตัวเองเป็นเซลล์ active ไหม (ลืมตัวเดียว = จุดหยุด Tab เกินมา)
// และกดลูกศร 1 ครั้งจะ render ทั้งตารางใหม่ · แบบนี้กดลูกศรไม่ render อะไรเลย
// ข้อแลกเปลี่ยน: React ไม่รู้เรื่อง tabIndex ที่เราตั้ง → ถ้า prop tabIndex ของปุ่มเปลี่ยน (disabled ↔ ไม่ disabled) React เขียนทับ
// จึงต้อง sync ใหม่หลัง "ทุก" render ของตาราง (layout effect ไม่มี deps · หน้า 50 แถว × 13 คอลัมน์ = 663 เซลล์ · กดลูกศร 1 ครั้งทั้งหมด ~0.6ms ใน Chrome วัดใน notes)

import { useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent, type RefObject } from 'react'
import { isDisabled, useFocusRescue } from './useFocusRescue'

/** สิ่งที่นับเป็น "ปุ่ม" ในเซลล์ · MUI Checkbox มี <span> ห่อ input (ไม่มี role) จึงนับเฉพาะ input ข้างใน */
const WIDGET = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="checkbox"]'

const enabledWidgets = (cell: Element) =>
  Array.from(cell.querySelectorAll<HTMLElement>(WIDGET)).filter((w) => !isDisabled(w))

/** element ที่ควรได้ focus เมื่อเซลล์นี้ active */
export function focusTargetOf(cell: HTMLTableCellElement): HTMLElement {
  const widgets = enabledWidgets(cell)
  return widgets.length === 1 ? widgets[0]! : cell
}

interface Position {
  rowKey?: string
  colKey?: string
  rowIndex: number
  colIndex: number
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max))

/** สิ่งที่ component แม่สั่งตารางได้ (ผ่าน ref) */
export interface GridHandle {
  /** focus เซลล์ของแถว rowKey คอลัมน์ colKey · ไม่มีแถวนั้นแล้ว → แถวที่อยู่ตำแหน่ง active เดิม */
  focus: (rowKey?: string, colKey?: string) => void
}

/**
 * ตารางต้องมี: `data-row-key` ที่ <tr> (id ของแถว ไม่ใช่ index) และ `data-col` ที่ <th>/<td> (id ของคอลัมน์)
 * key ใช้หาเซลล์เดิมหลัง render ใหม่ (เรียงใหม่ ซ่อนคอลัมน์) · index ใช้เมื่อแถวนั้นหายไป (อนุมัติแล้วหลุดจากตัวกรอง เปลี่ยนหน้า)
 *
 * @param initialRow แถวเริ่มต้นก่อนผู้ใช้เลื่อนเอง (1 = แถวข้อมูลแรก ข้ามหัวตาราง: Tab เข้ามาแล้วอยู่ที่ข้อมูลเลย)
 */
export function useGridNavigation(gridRef: RefObject<HTMLTableElement | null>, { initialRow = 1 } = {}) {
  const active = useRef<Position>({ rowIndex: initialRow, colIndex: 0 })

  /** เซลล์ active ตอนนี้: หาด้วย key ก่อน ไม่เจอค่อยใช้ index เดิม (บีบให้อยู่ในตาราง) */
  function resolve(): HTMLTableCellElement | null {
    const rows = Array.from(gridRef.current?.rows ?? [])
    if (rows.length === 0) return null
    const a = active.current
    const row = rows.find((r) => r.dataset.rowKey === a.rowKey) ?? rows[clamp(a.rowIndex, rows.length - 1)]!
    const cells = Array.from(row.cells)
    if (cells.length === 0) return null
    return cells.find((c) => c.dataset.col === a.colKey) ?? cells[clamp(a.colIndex, cells.length - 1)]!
  }

  function setActive(cell: HTMLTableCellElement) {
    const row = cell.parentElement as HTMLTableRowElement
    active.current = {
      rowKey: row.dataset.rowKey,
      colKey: cell.dataset.col,
      rowIndex: row.rowIndex,
      colIndex: cell.cellIndex,
    }
  }

  /** ให้ทั้งตารางมี tabIndex=0 แค่ที่เดียว */
  function sync() {
    const grid = gridRef.current
    if (!grid) return
    for (const row of Array.from(grid.rows)) {
      for (const cell of Array.from(row.cells)) {
        cell.tabIndex = -1
        for (const w of cell.querySelectorAll<HTMLElement>(WIDGET)) w.tabIndex = -1
      }
    }
    const cell = resolve()
    if (!cell) return
    setActive(cell) // แถวเดิมหายไป → แถวที่มาแทนที่ index เดิมคือ active ใหม่
    focusTargetOf(cell).tabIndex = 0
  }

  function focusCell(cell: HTMLTableCellElement) {
    setActive(cell)
    sync()
    // ไม่ให้ focus() เลื่อนเอง: Chrome เลื่อนเฉพาะเมื่อ element "มองไม่เห็น" โดยไม่นับ scroll-padding
    // → เซลล์ที่อยู่ใต้หัวตาราง sticky ครึ่งหนึ่งถือว่าเห็นแล้ว ไม่เลื่อน (วัดใน notes: 1 ใน 24 ก้าว ซ่อนใต้หัวตาราง)
    // scrollIntoView({ block: 'nearest' }) นับ scroll-padding ของกล่อง และเลื่อนเท่าที่จำเป็น
    focusTargetOf(cell).focus({ preventScroll: true })
    cell.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  function move(cell: HTMLTableCellElement, key: string, ctrl: boolean): HTMLTableCellElement | null {
    const rows = gridRef.current!.rows
    const lastRow = rows.length - 1
    let r = (cell.parentElement as HTMLTableRowElement).rowIndex
    let c = cell.cellIndex
    switch (key) {
      case 'ArrowUp':
        r -= 1
        break
      case 'ArrowDown':
        r += 1
        break
      case 'ArrowLeft':
        c -= 1
        break
      case 'ArrowRight':
        c += 1
        break
      case 'Home':
        c = 0
        if (ctrl) r = 0
        break
      case 'End':
        c = Number.MAX_SAFE_INTEGER
        if (ctrl) r = lastRow
        break
      default:
        return null
    }
    const row = rows[clamp(r, lastRow)]!
    return row.cells[clamp(c, row.cells.length - 1)] ?? null
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    // defaultPrevented: เซลล์จัดการปุ่มนี้เองแล้ว (เช่น Shift+ลูกศร ปรับความกว้างที่หัวคอลัมน์)
    if (e.defaultPrevented || e.altKey || e.metaKey) return
    const el = e.target as HTMLElement
    const cell = el.closest<HTMLTableCellElement>('td, th')
    if (!cell || !gridRef.current?.contains(cell)) return

    if (el !== focusTargetOf(cell)) {
      // อยู่ "ใน" เซลล์ที่มีหลายปุ่ม (กด Enter เข้ามา) → ลูกศรซ้ายขวาเลื่อนระหว่างปุ่ม ไม่ออกจากเซลล์
      const widgets = enabledWidgets(cell)
      const i = widgets.indexOf(el)
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation() // ไม่ให้ Escape ไปปิดอย่างอื่นต่อ
        cell.focus()
      } else if (i >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        widgets[i + (e.key === 'ArrowRight' ? 1 : -1)]?.focus()
      }
      return
    }

    if ((e.key === 'Enter' || e.key === 'F2') && el === cell) {
      const first = enabledWidgets(cell)[0]
      if (first) {
        e.preventDefault()
        first.focus()
      }
      return
    }

    const next = move(cell, e.key, e.ctrlKey)
    if (!next) return
    e.preventDefault() // ไม่อย่างนั้นลูกศรเลื่อนกล่องตารางไปด้วย (เลื่อน 2 ต่อ: focus + scroll)
    focusCell(next)
  }

  /** focus เข้าตารางด้วยวิธีไหนก็ตาม (Tab, คลิก, โค้ด) → เซลล์นั้นเป็น active · กลับเข้ามาด้วย Tab แล้วอยู่ที่เดิม */
  function onFocus(e: FocusEvent<HTMLElement>) {
    const cell = (e.target as HTMLElement).closest<HTMLTableCellElement>('td, th')
    if (!cell || !gridRef.current?.contains(cell)) return
    setActive(cell)
    sync()
  }

  /** focus เซลล์ของแถว rowKey คอลัมน์ colKey · ไม่มีแถวนั้นแล้ว → แถวที่อยู่ตำแหน่งเดิม */
  function focus(rowKey?: string, colKey?: string) {
    const rows = Array.from(gridRef.current?.rows ?? [])
    if (rowKey && rows.some((r) => r.dataset.rowKey === rowKey)) active.current.rowKey = rowKey
    if (colKey) active.current.colKey = colKey
    const cell = resolve()
    if (cell) focusCell(cell)
  }

  // หลังทุก render: แถว/ปุ่มอาจเปลี่ยน (เปลี่ยนหน้า, อนุมัติแล้วปุ่มหาย, disabled) → จัด tabIndex ใหม่
  useLayoutEffect(() => sync())

  // ปุ่มที่ถือ focus หายไป (อนุมัติในแถว → ปุ่มอนุมัติไม่ถูก render) → กลับมาที่เซลล์ active ไม่หล่นไป <body>
  useFocusRescue(gridRef, activeTarget)

  /** element ที่ได้ focus ถ้าเข้าตารางตอนนี้ · ใช้เป็นที่วาง focus สำรองของส่วนอื่นในหน้า */
  function activeTarget() {
    const cell = resolve()
    return cell && focusTargetOf(cell)
  }

  return { onKeyDown, onFocus, focus, activeTarget }
}
