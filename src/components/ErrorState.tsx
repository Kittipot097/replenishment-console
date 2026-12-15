import { Alert, AlertTitle, Button, Stack, Typography } from '@mui/material'
import { isApiError } from '../api/client'
import { describeError } from './describeError'

interface Props {
  error: unknown
  onRetry?: () => void
  /** แสดงแบบแถบเล็ก ใช้ตอนที่ยังมีข้อมูลเก่าแสดงอยู่ แต่รีเฟรชล้มเหลว */
  compact?: boolean
}

export function ErrorState({ error, onRetry, compact = false }: Props) {
  const { title, detail, retryable } = describeError(error)
  const requestId = isApiError(error) ? error.requestId : null
  const action =
    onRetry && retryable ? (
      <Button color="inherit" size="small" onClick={onRetry}>
        ลองใหม่
      </Button>
    ) : undefined

  return (
    <Alert severity={compact ? 'warning' : 'error'} action={action} role="alert">
      <AlertTitle>{title}</AlertTitle>
      <Stack spacing={0.5}>
        <span>{detail}</span>
        {/* requestId ให้ผู้ใช้ส่งต่อให้ทีม support ได้ และใช้ค้นหา log ฝั่ง server (INTERVIEW ข้อ 22) */}
        {requestId && (
          <Typography variant="caption" component="span">
            รหัสอ้างอิง: <code>{requestId}</code>
          </Typography>
        )}
      </Stack>
    </Alert>
  )
}
