// ต่ออายุ token (สัปดาห์ 3 วัน 5) · ยิง request จริงผ่าน apiFetch ให้ mock API ตัวจริงตอบ
// ใช้ "ประตู" (createGate) กั้นบาง response ไว้ เพื่อจัดลำดับเวลาที่ต้องการได้แน่นอน: ใครได้ 401 ก่อน-หลัง, logout ตอนไหน

import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import type { OrderProposal, Paginated, User } from '../domain/types'
import { getSessionUser, sessionStore, setSession } from '../features/session/session'
import { issueTokens, USERS } from '../mocks/auth'
import { getDb } from '../mocks/db'
import { server } from '../mocks/node'
import { createGate, loginAs, loginWithExpiredToken } from '../test/utils'
import { ApiError, apiFetch, NetworkError } from './client'

afterEach(() => {
  setSession(null)
  server.events.removeAllListeners()
})

/** ทุก request ที่ไปถึง MSW: path + token ที่แนบมา */
function recordRequests() {
  const log: { method: string; path: string; token: string | null }[] = []
  server.events.on('request:start', ({ request }) => {
    const auth = request.headers.get('Authorization')
    log.push({ method: request.method, path: new URL(request.url).pathname, token: auth?.slice(7) ?? null })
  })
  return {
    log,
    count: (path: string) => log.filter((r) => r.path === path).length,
    refreshes: () => log.filter((r) => r.path === '/api/auth/refresh').length,
  }
}

const expired401 = () =>
  HttpResponse.json({ error: { code: 'TOKEN_EXPIRED', message: 'token หมดอายุ', requestId: 'req_x' } }, { status: 401 })

/** รอจนกว่า MSW เห็น request ที่ path นี้ (ใช้คู่กับประตู: รู้แน่ว่า request ไปถึงแล้วค่อยทำขั้นต่อไป) */
async function waitForRequest(requests: ReturnType<typeof recordRequests>, path: string, n = 1) {
  await expect.poll(() => requests.count(path)).toBeGreaterThanOrEqual(n)
}

describe('refresh ครั้งเดียว แม้หลาย request ชนกัน', () => {
  it('5 request พร้อมกันด้วย token หมดอายุ → /refresh ครั้งเดียว · ทุกตัวส่งซ้ำด้วย token ใหม่และสำเร็จ', async () => {
    const requests = recordRequests()
    loginWithExpiredToken('planner')

    const results = await Promise.all(Array.from({ length: 5 }, () => apiFetch<{ user: User }>('/api/me')))

    expect(results.map((r) => r.user.id)).toEqual(Array(5).fill('u-planner'))
    expect(requests.refreshes()).toBe(1)
    const me = requests.log.filter((r) => r.path === '/api/me')
    expect(me).toHaveLength(10) // 5 ครั้งแรกได้ 401 + 5 ครั้งที่ส่งซ้ำ
    // 2 token เท่านั้น: ตัวที่หมดอายุ (ครั้งแรกทั้ง 5) และตัวใหม่ตัวเดียวกัน (ส่งซ้ำทั้ง 5)
    expect(new Set(me.map((r) => r.token)).size).toBe(2)
  })

  it('request ที่ได้ 401 ช้า หลังอีกตัว refresh เสร็จแล้ว → ใช้ token ใหม่เลย ไม่ refresh ซ้ำ', async () => {
    const requests = recordRequests()
    const gate = createGate()
    server.use(
      http.get(
        '*/api/locations',
        async () => {
          await gate.promise
          return expired401()
        },
        { once: true },
      ),
    )
    loginWithExpiredToken('planner')

    const slow = apiFetch<unknown[]>('/api/locations') // ค้างที่ประตู
    await waitForRequest(requests, '/api/locations')
    await apiFetch('/api/me') // 401 → refresh → สำเร็จ
    expect(requests.refreshes()).toBe(1)

    gate.open() // ตอนนี้ตัวช้าเพิ่งได้ 401 (ของ token เก่า)
    expect((await slow).length).toBeGreaterThan(0)
    expect(requests.refreshes()).toBe(1)
  })

  it('ส่งซ้ำแล้วยัง 401 → ไม่ refresh อีก (ไม่วนไม่จบ) · ได้ 401 กลับไป', async () => {
    const requests = recordRequests()
    server.use(http.get('*/api/me', () => expired401()))
    loginAs('planner')

    const error = await apiFetch('/api/me').catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 401 })
    expect(requests.refreshes()).toBe(1)
    expect(requests.count('/api/me')).toBe(2)
  })

  it('POST ที่ได้ 401 ส่งซ้ำได้อย่างปลอดภัย: อนุมัติครั้งเดียว version +1 ครั้งเดียว', async () => {
    loginAs('approver')
    const list = await apiFetch<Paginated<OrderProposal>>('/api/proposals?status=PENDING_APPROVAL&pageSize=1')
    const target = list.items[0]!
    loginWithExpiredToken('approver')
    const requests = recordRequests()

    const approved = await apiFetch<OrderProposal>(`/api/proposals/${target.id}/approve`, { method: 'POST' })

    expect(approved.status).toBe('APPROVED')
    expect(getDb().proposalById.get(target.id)!.version).toBe(target.version + 1)
    expect(requests.count(`/api/proposals/${target.id}/approve`)).toBe(2) // 401 (ไม่ได้ทำอะไร) + ส่งซ้ำ
  })
})

describe('refresh ไม่ผ่าน', () => {
  it('ถูกปฏิเสธ (401) → logout ครั้งเดียว ("หมดอายุ") · ทุก request ได้ 401 · request ต่อไปไม่มี token และไม่ลอง refresh', async () => {
    const requests = recordRequests()
    let expiredEvents = 0
    sessionStore.subscribe((s, prev) => {
      if (prev.user && !s.user && s.ended === 'expired') expiredEvents++
    })
    server.use(
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'x', requestId: 'r' } }, { status: 401 }),
      ),
    )
    loginWithExpiredToken('planner')

    const errors = await Promise.all(Array.from({ length: 3 }, () => apiFetch('/api/me').catch((e: unknown) => e)))

    for (const e of errors) expect(e).toMatchObject({ status: 401 })
    expect(requests.refreshes()).toBe(1)
    expect(expiredEvents).toBe(1)
    expect(sessionStore.getState()).toMatchObject({ user: null, ended: 'expired' })

    await apiFetch('/api/me').catch(() => {})
    expect(requests.log.at(-1)).toMatchObject({ path: '/api/me', token: null })
    expect(requests.refreshes()).toBe(1)
  })

  it.each([
    [
      'เซิร์ฟเวอร์ล่ม (503)',
      () => HttpResponse.json({ error: { code: 'UNAVAILABLE', message: 'x' } }, { status: 503 }),
      ApiError,
    ],
    ['เน็ตหลุด', () => HttpResponse.error(), NetworkError],
  ] as const)(
    '%s → ไม่ logout · request ได้ error นั้น (retry policy ลองใหม่ได้) · ครั้งหน้า refresh ใหม่แล้วสำเร็จ',
    async (_name, fail, ErrorType) => {
      const requests = recordRequests()
      server.use(http.post('*/api/auth/refresh', fail, { once: true }))
      loginWithExpiredToken('planner')

      const error = await apiFetch('/api/me').catch((e: unknown) => e)
      expect(error).toBeInstanceOf(ErrorType)
      expect(getSessionUser()?.id).toBe('u-planner')
      expect(sessionStore.getState().ended).toBeNull()

      await expect(apiFetch<{ user: User }>('/api/me')).resolves.toMatchObject({ user: { id: 'u-planner' } })
      expect(requests.refreshes()).toBe(2)
    },
  )
})

describe('session เปลี่ยนระหว่าง refresh', () => {
  it('กดออกจากระบบระหว่างรอ refresh → ผลของ refresh ถูกทิ้ง ไม่ login กลับเข้าไปเอง และไม่ขึ้นว่า "หมดอายุ"', async () => {
    const requests = recordRequests()
    const gate = createGate()
    server.use(
      http.post(
        '*/api/auth/refresh',
        async () => {
          await gate.promise
          return undefined // ไปต่อที่ handler จริง → ได้ token ใหม่ตามปกติ
        },
        { once: true },
      ),
    )
    loginWithExpiredToken('planner')

    const pending = apiFetch('/api/me').catch((e: unknown) => e)
    await waitForRequest(requests, '/api/auth/refresh')
    setSession(null) // ออกจากระบบ
    gate.open()

    expect(await pending).toMatchObject({ status: 401 })
    expect(sessionStore.getState()).toEqual({ user: null, ended: null })
    await apiFetch('/api/me').catch(() => {})
    expect(requests.log.at(-1)).toMatchObject({ path: '/api/me', token: null })
  })

  it('กดออกจากระบบระหว่างรอ แล้ว refresh ตอบ 401 → ไม่ขึ้นว่า "หมดอายุ" (ผู้ใช้ออกเอง ไม่ได้หมดอายุ)', async () => {
    const requests = recordRequests()
    const gate = createGate()
    server.use(
      http.post(
        '*/api/auth/refresh',
        async () => {
          await gate.promise
          return HttpResponse.json(
            { error: { code: 'UNAUTHENTICATED', message: 'x', requestId: 'r' } },
            { status: 401 },
          )
        },
        { once: true },
      ),
    )
    loginWithExpiredToken('planner')

    const pending = apiFetch('/api/me').catch((e: unknown) => e)
    await waitForRequest(requests, '/api/auth/refresh')
    setSession(null)
    gate.open()

    expect(await pending).toMatchObject({ status: 401 })
    expect(sessionStore.getState().ended).toBeNull()
  })

  it('กดออกจากระบบตอน header ของ refresh มาแล้วแต่ body ยังมาไม่ครบ → ผลก็ยังถูกทิ้ง', async () => {
    // อีกจังหวะหนึ่ง: ในเบราว์เซอร์ fetch resolve ทันทีที่ได้ header · body มาทีหลัง (เน็ตช้า) → เช็กครั้งแรกผ่านไปแล้ว
    // MSW ใน Node รอ body ครบก่อนค่อย resolve (ลองแล้ว) จึงสร้างจังหวะนี้ผ่าน MSW ไม่ได้
    // → แทน fetch เฉพาะ /refresh ด้วย Response จริงที่ body เป็น stream ค้างที่ประตู
    const bodyGate = createGate()
    let refreshResolved = false
    const realFetch = globalThis.fetch
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (!String(input).endsWith('/api/auth/refresh')) return realFetch(input, init)
      const body = JSON.stringify({ ...issueTokens('planner'), user: USERS.planner })
      const stream = new ReadableStream({
        async start(controller) {
          await bodyGate.promise
          controller.enqueue(new TextEncoder().encode(body))
          controller.close()
        },
      })
      refreshResolved = true
      return new Response(stream, { headers: { 'Content-Type': 'application/json' } })
    })
    onTestFinished(() => spy.mockRestore())
    loginWithExpiredToken('planner')

    const pending = apiFetch('/api/me').catch((e: unknown) => e)
    await expect.poll(() => refreshResolved).toBe(true) // fetch ของ refresh resolve แล้ว (ได้ header) · body ยังไม่มา
    setSession(null)
    bodyGate.open()

    expect(await pending).toMatchObject({ status: 401 })
    expect(sessionStore.getState()).toEqual({ user: null, ended: null })
  })

  it('login ใหม่ระหว่างที่ refresh ของ session เก่ายังค้าง → request ของ session ใหม่ refresh ของตัวเอง ไม่รอตัวเก่า', async () => {
    const requests = recordRequests()
    const gate = createGate()
    server.use(
      http.post(
        '*/api/auth/refresh',
        async () => {
          await gate.promise
          return undefined
        },
        { once: true },
      ),
    )
    loginWithExpiredToken('planner')
    const old = apiFetch('/api/me').catch((e: unknown) => e)
    await waitForRequest(requests, '/api/auth/refresh')

    setSession(null)
    loginWithExpiredToken('approver') // session ใหม่ token ก็หมดอายุเหมือนกัน
    // ถ้าไปรอ refresh ตัวเก่า (ที่ค้างที่ประตู) ตัวนี้จะค้างไปด้วย แล้วสุดท้ายได้ 401 เพราะผลของตัวเก่าถูกทิ้ง
    await expect(apiFetch<{ user: User }>('/api/me')).resolves.toMatchObject({ user: { id: 'u-approver' } })
    expect(requests.refreshes()).toBe(2)

    gate.open()
    expect(await old).toMatchObject({ status: 401 })
    expect(getSessionUser()?.id).toBe('u-approver')
  })

  it('request ของคนเก่าได้ 401 หลังคนใหม่ login → ไม่ส่งซ้ำด้วย token ของคนใหม่', async () => {
    const requests = recordRequests()
    const gate = createGate()
    server.use(
      http.post(
        '*/api/proposals/:id/approve',
        async () => {
          await gate.promise
          return expired401()
        },
        { once: true },
      ),
    )
    loginWithExpiredToken('approver')

    const pending = apiFetch('/api/proposals/PRP-000001/approve', { method: 'POST' }).catch((e: unknown) => e)
    await waitForRequest(requests, '/api/proposals/PRP-000001/approve')
    setSession(null)
    const next = issueTokens('approver')
    setSession({ user: { ...USERS.approver, id: 'u-approver-2', name: 'Bee (approver)' }, ...next })
    gate.open()

    expect(await pending).toMatchObject({ status: 401 })
    expect(requests.count('/api/proposals/PRP-000001/approve')).toBe(1)
    expect(requests.refreshes()).toBe(0)
  })

  it('ยกเลิก request ที่รอ refresh อยู่ → ตัวนั้นได้ AbortError · ตัวอื่นที่รอ refresh เดียวกันยังสำเร็จ', async () => {
    const requests = recordRequests()
    const gate = createGate()
    server.use(
      http.post(
        '*/api/auth/refresh',
        async () => {
          await gate.promise
          return undefined
        },
        { once: true },
      ),
    )
    loginWithExpiredToken('planner')
    const controller = new AbortController()

    const cancelled = apiFetch('/api/me', { signal: controller.signal }).catch((e: unknown) => e)
    const other = apiFetch<{ user: User }>('/api/me')
    await waitForRequest(requests, '/api/auth/refresh')
    controller.abort()
    expect(await cancelled).toMatchObject({ name: 'AbortError' })

    gate.open()
    await expect(other).resolves.toMatchObject({ user: { id: 'u-planner' } })
    expect(requests.refreshes()).toBe(1)
  })
})

describe('ผลของ refresh กับ user ใน session', () => {
  it('บทบาทถูกเปลี่ยนที่เซิร์ฟเวอร์ → ได้ user ใหม่จาก refresh', async () => {
    server.use(
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({ ...issueTokens('approver'), user: { ...USERS.viewer, role: 'approver' } }),
      ),
    )
    loginWithExpiredToken('viewer')
    await apiFetch('/api/me').catch(() => {})
    expect(getSessionUser()?.role).toBe('approver')
  })

  it('คนเดิม บทบาทเดิม → user object ตัวเดิม (ไม่ทำให้ component ที่อ่าน user render ใหม่ทุกครั้งที่ต่ออายุ)', async () => {
    loginWithExpiredToken('planner')
    const before = getSessionUser()
    await apiFetch('/api/me')
    expect(getSessionUser()).toBe(before)
  })
})
