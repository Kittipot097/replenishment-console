// ตารางกลางสำหรับข้อมูลชุดเล็กที่อ่านอย่างเดียว (สัปดาห์ 4 วัน 4) · มี 4 สถานะในตัว: กำลังโหลด · ไม่มีข้อมูล · error · มีข้อมูล
//
// ไม่ได้ตั้งใจให้แทนตารางทุกตัวในแอป:
//   ตาราง Proposals (keyboard grid, เลือกแถว, เรียงที่เซิร์ฟเวอร์, memo รายแถว) และ Exceptions (virtual 50,000 แถว)
//   มีพฤติกรรมเฉพาะมากเกินจะอยู่หลัง props ชุดเดียว · ถ้ายัดลงตัวนี้ จะได้ component ที่มี option 30 ตัวที่ไม่มีใครเข้าใจ
//   ตารางพวกนั้นใช้ชิ้นส่วนกลางแทน (EmptyState, ErrorState, StatusChip) · ดู notes วัน 4 ข้อ 2.2
//
// ใช้กับ: ตารางของกราฟใน Dashboard (ดูเป็นตาราง) · ตารางสรุปเล็กๆ ที่จะเพิ่มในอนาคต

import { Skeleton, Stack, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import type { ReactNode } from 'react'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'

export interface DataColumn<T> {
  key: string
  header: ReactNode
  /** ตัวเลขชิดขวา (อ่านหลักเทียบกันได้) */
  align?: 'left' | 'right'
  cell: (row: T) => ReactNode
}

interface Props<T> {
  /** ชื่อตารางที่ screen reader อ่าน (aria-label) */
  label: string
  columns: DataColumn<T>[]
  /** undefined = ยังไม่มีข้อมูล (กำลังโหลด หรือโหลดไม่ได้) */
  rows: T[] | undefined
  getRowKey: (row: T) => string
  /** error ล่าสุด · ถ้ายังมีข้อมูลเก่า แสดงแถบเตือนเหนือตารางแทนการซ่อนข้อมูล */
  error?: unknown
  onRetry?: () => void
  /** ข้อความเมื่อไม่มีแถว · บอกเหตุผล ไม่ใช่แค่ "ไม่มีข้อมูล" */
  emptyTitle?: string
  /** ข้อความเพิ่มเติมหรือปุ่ม (เช่น ล้างตัวกรอง) ใต้ข้อความว่าง */
  emptyAction?: ReactNode
  /** จำนวนแถว skeleton ตอนกำลังโหลด · ใกล้ความสูงจริง = หน้าไม่กระโดดตอนข้อมูลมา */
  skeletonRows?: number
}

export function DataTable<T>({
  label,
  columns,
  rows,
  getRowKey,
  error,
  onRetry,
  emptyTitle = 'ไม่มีข้อมูล',
  emptyAction,
  skeletonRows = 5,
}: Props<T>) {
  // error และไม่มีข้อมูลเลย: ตารางว่างไม่มีประโยชน์ บอกว่าเกิดอะไรขึ้นและลองใหม่ได้ไหม
  if (rows === undefined && error) return <ErrorState error={error} onRetry={onRetry} />
  if (rows !== undefined && rows.length === 0) return <EmptyState title={emptyTitle}>{emptyAction}</EmptyState>

  const loading = rows === undefined
  const table = (
    // aria-busy: screen reader รู้ว่ายังโหลดอยู่ · ไม่ใช่ตารางว่าง
    <Table size="small" aria-label={label} aria-busy={loading}>
      <TableHead>
        <TableRow>
          {columns.map((c) => (
            <TableCell key={c.key} align={c.align}>
              {c.header}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {loading
          ? Array.from({ length: skeletonRows }, (_, i) => (
              <TableRow key={i}>
                {columns.map((c) => (
                  <TableCell key={c.key}>
                    <Skeleton aria-hidden />
                  </TableCell>
                ))}
              </TableRow>
            ))
          : rows.map((row) => (
              <TableRow key={getRowKey(row)}>
                {columns.map((c) => (
                  <TableCell key={c.key} align={c.align}>
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
      </TableBody>
    </Table>
  )

  // มีข้อมูลเก่าแต่โหลดใหม่ไม่ได้: แสดงข้อมูลเก่าไว้ (ยังมีประโยชน์) พร้อมบอกว่าอาจไม่ใช่ล่าสุด · แบบเดียวกับ QueryBoundary
  if (error && !loading) {
    return (
      <Stack spacing={1}>
        <ErrorState error={error} onRetry={onRetry} compact title="ข้อมูลอาจไม่ใช่ล่าสุด" />
        {table}
      </Stack>
    )
  }
  return table
}
