// โครงของแอป · วันที่ 2 จะเปลี่ยนการสลับหน้าจาก useState เป็น TanStack Router
// state ในไฟล์นี้เป็น client state ล้วนๆ (หน้าที่เปิดอยู่, ผู้ใช้ที่ login) ไม่มีข้อมูลจาก server

import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { setAccessToken } from './api/client'
import type { User } from './domain/types'
import { PlaygroundPage } from './features/playground/PlaygroundPage'
import { ProposalsPage } from './features/proposals/ProposalsPage'
import { LoginPanel } from './features/session/LoginPanel'

type Page = 'proposals' | 'playground'

export default function App() {
  const [page, setPage] = useState<Page>('proposals')
  const [user, setUser] = useState<User | null>(null)
  const queryClient = useQueryClient()

  function logout() {
    setAccessToken(null)
    queryClient.removeQueries()
    setUser(null)
  }

  return (
    <>
      <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar variant="dense" sx={{ gap: 1 }}>
          <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600, mr: 2 }}>
            Replenishment Console
          </Typography>
          <nav aria-label="เมนูหลัก">
            {(['proposals', 'playground'] as const).map((p) => (
              <Button key={p} onClick={() => setPage(p)} aria-current={page === p ? 'page' : undefined}>
                {p === 'proposals' ? 'Proposals' : 'API Playground'}
              </Button>
            ))}
          </nav>
          <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1 }}>
            {user && (
              <>
                <Typography variant="body2">{user.name}</Typography>
                <Button size="small" onClick={logout}>
                  ออกจากระบบ
                </Button>
              </>
            )}
          </Box>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: 3 }}>
        {page === 'playground' ? <PlaygroundPage /> : user ? <ProposalsPage /> : <LoginPanel onLogin={setUser} />}
      </Container>
    </>
  )
}
