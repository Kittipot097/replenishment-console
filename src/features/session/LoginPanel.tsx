import { Button, Paper, Stack, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { login } from '../../api/auth'
import { setAccessToken } from '../../api/client'
import { ErrorState } from '../../components/ErrorState'
import type { Role, User } from '../../domain/types'

const ROLES: Role[] = ['viewer', 'planner', 'approver']

/** ชั่วคราวสำหรับสัปดาห์ 1 · สัปดาห์ 3 วัน 4 จะเปลี่ยนเป็นหน้า login + route guard จริง */
export function LoginPanel({ onLogin }: { onLogin: (user: User) => void }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: ({ accessToken, user }) => {
      setAccessToken(accessToken)
      // cache เป็นของผู้ใช้คนก่อน ห้ามแสดงให้คนใหม่เห็น จึงล้างทิ้งทั้งหมด
      queryClient.removeQueries()
      onLogin(user)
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
