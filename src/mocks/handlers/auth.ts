import { http } from 'msw'
import { issueTokens, isRole, permissionsOf, USERS, verifyToken } from '../auth'
import { apiError, ok, readJson, route } from '../http'

export const authHandlers = [
  // ชื่อผู้ใช้ = บทบาท (viewer / planner / approver) ไม่มีรหัสผ่าน
  http.post(
    '/api/auth/login',
    route({ auth: false }, async ({ request }) => {
      const body = await readJson<{ username?: string }>(request)
      const username = body?.username
      if (!isRole(username)) {
        return apiError(400, 'VALIDATION_FAILED', 'ไม่รู้จักผู้ใช้นี้', {
          fields: { username: 'ใช้ viewer, planner หรือ approver' },
        })
      }
      return ok({ ...issueTokens(username), user: USERS[username] })
    }),
  ),

  http.post(
    '/api/auth/refresh',
    route({ auth: false }, async ({ request }) => {
      const body = await readJson<{ refreshToken?: string }>(request)
      const check = verifyToken(body?.refreshToken, 'refresh')
      if (!check.ok) return apiError(401, 'UNAUTHENTICATED', 'refresh token ใช้ไม่ได้ กรุณาเข้าสู่ระบบใหม่')
      return ok({ ...issueTokens(check.user.role), user: check.user })
    }),
  ),

  http.get(
    '/api/me',
    route({}, ({ user }) => ok({ user, permissions: permissionsOf(user.role) })),
  ),
]
