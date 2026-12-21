import { Alert, AlertTitle, Button, Stack, Typography } from '@mui/material'
import { useState, type ReactNode } from 'react'
import { isApiError } from '../api/client'
import { describeError } from './describeError'

interface Props {
  error: unknown
  onRetry?: () => void
  /** แสดงแบบแถบเล็ก ใช้ตอนที่ยังมีข้อมูลเก่าแสดงอยู่ แต่รีเฟรชล้มเหลว */
  compact?: boolean
  /** แทนหัวข้อจาก describeError เมื่อบริบทบอกได้ชัดกว่า เช่น "อนุมัติ PRP-1 ไม่สำเร็จ" */
  title?: string
  /** แสดงปุ่ม "ปิด" (MUI Alert ซ่อนปุ่มปิดของตัวเองเมื่อมี action จึงทำปุ่มเอง) */
  onClose?: () => void
  /** ข้อความเพิ่มเติมใต้รายละเอียด */
  children?: ReactNode
}

export function ErrorState({ error, onRetry, compact = false, title: titleOverride, onClose, children }: Props) {
  const described = describeError(error)
  const { detail, retryable } = described
  const title = titleOverride ?? described.title
  const requestId = isApiError(error) ? error.requestId : null
  const action =
    (onRetry && retryable) || onClose ? (
      <Stack direction="row" spacing={0.5}>
        {onRetry && retryable && (
          <Button color="inherit" size="small" onClick={onRetry}>
            ลองใหม่
          </Button>
        )}
        {onClose && (
          <Button color="inherit" size="small" onClick={onClose}>
            ปิด
          </Button>
        )}
      </Stack>
    ) : undefined

  return (
    <Alert severity={compact ? 'warning' : 'error'} action={action} role="alert">
      <AlertTitle>{title}</AlertTitle>
      <Stack spacing={0.5}>
        <span>{detail}</span>
        {children}
        {/* requestId ให้ผู้ใช้ส่งต่อให้ทีม support ได้ และใช้ค้นหา log ฝั่ง server (INTERVIEW ข้อ 22)
            หลัง retry หลายครั้ง ค่านี้คือ id ของ request "ครั้งสุดท้าย" ที่ล้ม */}
        {requestId && <RequestId id={requestId} />}
      </Stack>
    </Alert>
  )
}

function RequestId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Typography variant="caption" component="span">
        รหัสอ้างอิง: <code>{id}</code>
      </Typography>
      <Button
        size="small"
        color="inherit"
        sx={{ minWidth: 0, py: 0, fontSize: 12 }}
        // ชื่อต้องขึ้นต้นด้วยคำที่เห็นบนจอ (WCAG 2.5.3 Label in Name) · คนที่สั่งงานด้วยเสียงพูดคำที่เห็น
        // เดิม "คัดลอกรหัสอ้างอิง …" ตายตัว · กดแล้วจอเปลี่ยนเป็น "คัดลอกแล้ว" แต่ชื่อไม่เปลี่ยน (axe ใน Storybook เจอ สัปดาห์ 4 วัน 4)
        // เว้นวรรคหลังคำแรก: axe แยกคำด้วยช่องว่าง ภาษาไทยติดกันจะถูกนับเป็นคำเดียว
        aria-label={`${copied ? 'คัดลอกแล้ว' : 'คัดลอก'} รหัสอ้างอิง ${id}`}
        onClick={() => {
          // clipboard ใช้ได้เฉพาะ https / localhost · ถ้าไม่ได้ ผู้ใช้ยังเลือกข้อความเองได้
          navigator.clipboard?.writeText(id).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }}
      >
        {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
      </Button>
    </Stack>
  )
}
