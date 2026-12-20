import { Button, Paper, Stack, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { login } from '../../api/auth'
import { setSession } from './session'
import { ErrorState } from '../../components/ErrorState'
import type { Role } from '../../domain/types'

const ROLES: Role[] = ['viewer', 'planner', 'approver']

/**
 * เนื้อหาของหน้า /login (routes/login.tsx) · สัปดาห์ 1–3 วัน 3 แต่ละ route render ตัวนี้แทนหน้าเองเมื่อยังไม่ login
 * login สำเร็จแล้วไม่ต้อง navigate: route guard พาไปหน้าที่ตั้งใจเปิดเอง (ดู login.tsx)
 */
export function LoginPanel() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: ({ accessToken, user }) => {
      // cache เป็นของผู้ใช้คนก่อน ห้ามแสดงให้คนใหม่เห็น จึงล้างทิ้งทั้งหมด
      // ล้างก่อน setSession เพราะ setSession ทำให้หน้าเปลี่ยนทันที และต้องไม่มีจังหวะไหนที่หน้าใหม่อ่าน cache เก่า
      queryClient.removeQueries()
      // แอปจริง: บทบาทและสิทธิ์มาจากเซิร์ฟเวอร์ (response ของ login หรือ /api/me) ไม่ถอดจาก token เอง
      // token เป็นของที่ส่งกลับไปให้เซิร์ฟเวอร์ตรวจ ฝั่งเราไม่ควรต้องรู้ว่าข้างในหน้าตาอย่างไร
      setSession({ user, accessToken })
    },
  })

  return (
    <Paper variant="outlined" sx={{ p: 3, maxWidth: 480 }}>
      <Typography variant="h6" component="h1" gutterBottom>
        เข้าสู่ระบบ (mock)
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        เลือกบทบาท ระบบ mock ใช้ชื่อบทบาทเป็นชื่อผู้ใช้
      </Typography>
      <Stack direction="row" spacing={1}>
        {ROLES.map((r) => (
          <Button key={r} variant="outlined" disabled={mutation.isPending} onClick={() => mutation.mutate(r)}>
            {r}
          </Button>
        ))}
      </Stack>
      {mutation.isError && (
        <Stack sx={{ mt: 2 }}>
          <ErrorState
            error={mutation.error}
            onRetry={() => mutation.variables && mutation.mutate(mutation.variables)}
          />
        </Stack>
      )}
    </Paper>
  )
}
