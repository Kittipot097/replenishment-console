// แผงทดลองของวันที่ 4: บังคับให้ API ตอบ error ชนิดที่ต้องการ แล้วดูว่าแอปทำอะไร
// อยู่ "นอก" QueryBoundary ตั้งใจ ไม่อย่างนั้นพอ error แผงนี้จะหายไปพร้อมตาราง และปิดสวิตช์ไม่ได้
// แสดงเฉพาะตอน dev (mock API ทำงานเฉพาะตอน dev)

import { Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { proposalKeys } from '../../api/queryKeys'
import { FORCED_ERRORS } from '../../mocks/config'

const KEY = 'mock.forceError'
const RATE_KEY = 'mock.errorRate'
// วัน 5: เปิด 0.5 แล้วกดอนุมัติหลายๆ แถว จะเห็นบางแถวย้อนกลับ (mutation ไม่ retry) · GET ยัง retry จึงไม่ค่อยเห็น error ของตาราง
const RATES = ['0', '0.5', '1']

export function ErrorLab() {
  const queryClient = useQueryClient()
  const [forced, setForced] = useState(() => localStorage.getItem(KEY) ?? '')
  const [rate, setRate] = useState(() => localStorage.getItem(RATE_KEY) ?? '0')

  return (
    <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'grey.50' }} aria-label="Error lab">
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>
          Error lab
        </Typography>
        <TextField
          select
          size="small"
          label="mock.forceError"
          value={forced}
          onChange={(e) => {
            setForced(e.target.value)
            if (e.target.value) localStorage.setItem(KEY, e.target.value)
            else localStorage.removeItem(KEY)
          }}
          // ค่า '' (ปิด) MUI ถือว่า "ว่าง" จะไม่แสดง "ปิด" และ label จะทับช่อง → บังคับให้แสดงค่าว่างและยก label ขึ้น
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">ปิด</MenuItem>
          {FORCED_ERRORS.map((e) => (
            <MenuItem key={e} value={e}>
              {e}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="mock.errorRate (สุ่ม)"
          value={rate}
          onChange={(e) => {
            setRate(e.target.value)
            localStorage.setItem(RATE_KEY, e.target.value)
          }}
          sx={{ minWidth: 150 }}
        >
          {RATES.map((r) => (
            <MenuItem key={r} value={r}>
              {r === '0' ? '0 (ปิด)' : r}
            </MenuItem>
          ))}
        </TextField>
        {/* มีข้อมูลอยู่แล้ว → ล้มแล้วยังแสดงข้อมูลเดิม + แถบเตือน (ไม่ throw)
            type: 'active' สำคัญ: ค่าเริ่มต้นของ refetchQueries คือ 'all' ซึ่งยิงใหม่ทุก key ที่ค้างใน cache ด้วย
            (ต่างจาก invalidateQueries / resetQueries ที่ยิงใหม่เฉพาะ active) */}
        <Button
          size="small"
          onClick={() => void queryClient.refetchQueries({ queryKey: proposalKeys.lists(), type: 'active' })}
        >
          รีเฟรชเบื้องหลัง
        </Button>
        {/* ล้างข้อมูลทิ้งก่อน → เหมือนเปิดหน้าครั้งแรก ล้มแล้วจะ throw ไปที่ QueryBoundary */}
        <Button size="small" onClick={() => void queryClient.resetQueries({ queryKey: proposalKeys.lists() })}>
          ล้าง cache แล้วโหลดใหม่
        </Button>
        <Typography variant="caption" color="text.secondary">
          เปิด Network ดูจำนวน request: 4xx ยิงครั้งเดียว · 5xx / 429 / network ยิงสูงสุด 3 ครั้ง
        </Typography>
      </Stack>
    </Paper>
  )
}
