// สัปดาห์ 2 วัน 3: คอลัมน์ของหน้า All exceptions
//
// ต่างจาก proposalColumns.tsx ตรงที่ตารางนี้ "กรองและเรียงเอง" ฝั่ง client:
//   proposals  → ไม่มี row model ฝั่ง client + manualSorting/manualFiltering (ตารางถือ state แล้วเราส่งไปให้ API)
//   exceptions → ลงทะเบียน filteredRowModel + sortedRowModel (ตารางทำเองจากข้อมูล 50,000 แถวที่อยู่ในเครื่อง)

import { Box } from '@mui/material'
import {
  columnFilteringFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  constructFilterFn,
  constructSortFn,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  metaHelper,
  rowSortingFeature,
  sortFn_basic,
  tableFeatures,
} from '@tanstack/react-table'
import type { ExceptionStatus, ExceptionType, ReplenishmentException, Severity } from '../../domain/types'
import { EXCEPTION_STATUS_LABEL, SEVERITY_LABEL, TYPE_LABEL } from './search'

export interface ExceptionColumnMeta {
  /** คอลัมน์นี้กว้างเท่าที่เหลือ (ข้อความ) · คอลัมน์อื่นกว้างคงที่ตาม size */
  grow?: boolean
}

/**
 * ค่าในแถว "อยู่ในชุดที่เลือก" (ตัวกรองแบบเลือกหลายค่า: severity = [HIGH, MEDIUM])
 * built-in arrIncludes* ใช้กับค่าในแถวที่เป็น array (เช่น tags) ไม่ใช่กรณีนี้ จึงเขียนเอง
 * ไม่ใส่ autoRemove: ทำงานเฉพาะตอนตั้งค่าผ่าน column.setFilterValue ไม่มีผลกับ state ที่ส่งเข้ามาเอง (controlled)
 * ตัวกรองว่างจึงต้องตัดทิ้งก่อนส่งให้ตาราง (ExceptionTable) ไม่อย่างนั้น [] = ไม่มีแถวไหนผ่านเลย (mutation M7/M8 ใน notes)
 */
const filterFn_oneOf = constructFilterFn({
  filter: (value: unknown, selected: readonly unknown[]) => selected.includes(value),
})

/**
 * เรียงตามความหมาย ไม่ใช่ตามตัวอักษร: เรียงรหัสตามตัวอักษรได้ HIGH < LOW < MEDIUM ซึ่งไม่มีความหมาย
 * (หน้า proposals เจอปัญหาเดียวกันกับ status แต่ต้องปิดการเรียงไป เพราะเซิร์ฟเวอร์เรียงตามรหัส · ที่นี่เรียงเองได้)
 * comparator คืนค่าแบบน้อยไปมากเสมอ ตารางกลับด้านให้เองตอน desc
 */
const SEVERITY_RANK: Record<Severity, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 }
const STATUS_RANK: Record<ExceptionStatus, number> = { OPEN: 0, ACKNOWLEDGED: 1, RESOLVED: 2 }
const byRank = <T extends string>(rank: Record<T, number>) =>
  constructSortFn({ sort: (a: T, b: T) => rank[a] - rank[b] })
const THAI = new Intl.Collator('th')

export const exceptionTableFeatures = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  columnSizingFeature, // size ของคอลัมน์ (v9: ไม่ลงทะเบียน = ไม่มี option `size` ให้ใส่เลย TypeScript ฟ้อง)
  columnVisibilityFeature, // getVisibleLeafColumns / row.getVisibleCells
  globalFilteringFeature, // ช่องค้นหา: ค้นใน SKU และข้อความ (getColumnCanGlobalFilter ใน ExceptionTable)
  // ลงทะเบียน row model = ให้ตารางคำนวณเอง · ลำดับในตาราง: core → filtered → sorted (กรองก่อน แล้วเรียงเฉพาะที่เหลือ)
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  // ลงทะเบียนเฉพาะฟังก์ชันที่ใช้ (ส่ง registry ทั้งก้อนได้ แต่ bundle จะมีทุกฟังก์ชัน)
  filterFns: { includesString: filterFn_includesString, oneOf: filterFn_oneOf },
  sortFns: { basic: sortFn_basic },
  columnMeta: metaHelper<ExceptionColumnMeta>(),
})

const helper = createColumnHelper<typeof exceptionTableFeatures, ReplenishmentException>()

const DATE = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })

const SEVERITY_COLOR: Record<Severity, string> = { HIGH: 'error.main', MEDIUM: 'warning.main', LOW: 'text.disabled' }

export const defaultExceptionColumn = { enableSorting: false, enableColumnFilter: false, size: 110 } as const

export const exceptionColumns = helper.columns([
  helper.accessor('id', { header: 'ID', size: 120, enableSorting: true, sortFn: 'basic' }),
  helper.accessor('severity', {
    header: 'ความรุนแรง',
    size: 110,
    enableSorting: true,
    sortDescFirst: true, // คลิกครั้งแรก = สูงก่อน
    sortFn: byRank(SEVERITY_RANK),
    enableColumnFilter: true,
    filterFn: 'oneOf',
    // ไม่สื่อด้วยสีอย่างเดียว: จุดสี + คำ
    cell: (info) => (
      <>
        <Box
          component="span"
          aria-hidden
          sx={{
            display: 'inline-block',
            width: 8,
            height: 8,
            borderRadius: '50%',
            bgcolor: SEVERITY_COLOR[info.getValue()],
            mr: 1,
          }}
        />
        {SEVERITY_LABEL[info.getValue()]}
      </>
    ),
  }),
  helper.accessor('type', {
    header: 'ประเภท',
    size: 160,
    enableSorting: true,
    // เรียงตามป้ายภาษาไทยที่ผู้ใช้เห็น ไม่ใช่รหัส
    sortFn: constructSortFn({
      sort: (a: ExceptionType, b: ExceptionType) => THAI.compare(TYPE_LABEL[a], TYPE_LABEL[b]),
    }),
    enableColumnFilter: true,
    filterFn: 'oneOf',
    cell: (info) => TYPE_LABEL[info.getValue()],
  }),
  helper.accessor('sku', { header: 'SKU', size: 120, enableSorting: true, sortFn: 'basic' }),
  helper.accessor('locationId', { header: 'สาขา', size: 90, enableSorting: true, sortFn: 'basic' }),
  helper.accessor('message', { header: 'รายละเอียด', size: 360, meta: { grow: true } }),
  helper.accessor('status', {
    header: 'สถานะ',
    size: 120,
    enableSorting: true,
    sortFn: byRank(STATUS_RANK), // ตามลำดับงาน: เปิดอยู่ → รับทราบ → แก้แล้ว
    enableColumnFilter: true,
    filterFn: 'oneOf',
    cell: (info) => EXCEPTION_STATUS_LABEL[info.getValue()],
  }),
  helper.accessor('createdAt', {
    header: 'พบเมื่อ',
    size: 120,
    enableSorting: true,
    sortDescFirst: true,
    sortFn: 'basic', // ISO 8601 เรียงตามตัวอักษรได้ถูกลำดับเวลา (ไม่ต้องแปลงเป็น Date 50,000 ครั้ง)
    cell: (info) => DATE.format(new Date(info.getValue())),
  }),
])
