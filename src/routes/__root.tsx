// โครงของทุกหน้า: แถบบน + เนื้อหาของ route ลูก (<Outlet />)
// วันที่ 1 สลับหน้าด้วย useState · วันที่ 2 เปลี่ยนเป็น URL จริง จึงกด back/forward, bookmark และส่งลิงก์ให้คนอื่นได้

import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { createLink, createRootRouteWithContext, Outlet, useRouter } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { useEffect } from 'react'
import { sessionStore, setSession, useSessionUser } from '../features/session/session'
import type { RouterContext } from '../router'

// ปุ่มของ MUI ที่ทำงานเป็น <Link> ของ router (type-safe ทั้ง to และ search)
const NavButton = createLink(Button)

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
})

function RootLayout() {
  const user = useSessionUser()
  const queryClient = useQueryClient()
  const router = useRouter()

  // route guard ตัดสินใน beforeLoad ซึ่งทำงานเฉพาะตอนเปลี่ยนหน้า · session เปลี่ยนโดยไม่มีการเปลี่ยนหน้า (login / ออกจากระบบ /
  // วัน 5: refresh ไม่ผ่าน) → สั่ง invalidate ให้ beforeLoad ของหน้าปัจจุบันทำงานอีกรอบ
  //   ออกจากระบบอยู่หน้า /proposals → _authenticated พาไป /login?redirect=/proposals
  //   login อยู่หน้า /login        → login.tsx พากลับไปหน้าใน redirect
  // เทียบแค่ id + role: วัน 5 ต่ออายุ token จะได้ user object ใหม่แต่คนเดิม ไม่ต้องให้ router ทำงานซ้ำ
  useEffect(
    () =>
      sessionStore.subscribe((next, prev) => {
        if (next.user?.id !== prev.user?.id || next.user?.role !== prev.user?.role) void router.invalidate()
      }),
    [router],
  )

  function logout() {
    queryClient.removeQueries()
    setSession(null)
  }

  return (
    <>
      <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar variant="dense" sx={{ gap: 1 }}>
          <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600, mr: 2 }}>
            Replenishment Console
          </Typography>
          {/* ยังไม่ login = ทุกลิงก์พาไปหน้า login อยู่ดี จึงไม่แสดง */}
          {user && (
            <nav aria-label="เมนูหลัก">
              {/* activeProps: router ใส่ aria-current="page" ให้ลิงก์ของหน้าปัจจุบันเอง */}
              <NavButton to="/dashboard" activeProps={{ variant: 'outlined' }}>
                Dashboard
              </NavButton>
              <NavButton to="/proposals" activeProps={{ variant: 'outlined' }}>
                Proposals
              </NavButton>
              <NavButton to="/exceptions" activeProps={{ variant: 'outlined' }}>
                Exceptions
              </NavButton>
              <NavButton to="/parameters" activeProps={{ variant: 'outlined' }}>
                Parameters
              </NavButton>
              <NavButton to="/race-lab" activeProps={{ variant: 'outlined' }}>
                Race Lab
              </NavButton>
              <NavButton to="/playground" activeProps={{ variant: 'outlined' }}>
                API Playground
              </NavButton>
            </nav>
          )}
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

      {/* <main>: landmark ของเนื้อหาหลัก · screen reader กระโดดมาได้ด้วยปุ่มเดียว (ข้ามเมนูด้านบน)
          ก่อนวัน 6 เป็น <div> → axe: region "เนื้อหาไม่อยู่ใน landmark" ทุกหน้า */}
      <Container component="main" maxWidth="xl" sx={{ py: 3 }}>
        <Outlet />
      </Container>

      {/* ตัดออกเองใน production build */}
      <TanStackRouterDevtools position="bottom-left" />
    </>
  )
}
