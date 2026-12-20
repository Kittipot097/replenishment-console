// หน้า "API Playground" ของสัปดาห์ 0
// ตั้งใจเขียนด้วย fetch + useState ธรรมดา ยังไม่ใช้ TanStack Query
// สัปดาห์ 1 ให้สร้างหน้า Proposals ใหม่ด้วย Query แล้วเทียบกับหน้านี้ว่าโค้ดเรื่อง loading / error / cache หายไปเท่าไร

import { useState } from 'react'
import type { Role } from '../../domain/types'

interface CallResult {
  method: string
  path: string
  status: number
  ms: number
  requestId: string | null
  body: unknown
}

const PRESETS: { label: string; method: string; path: string; body?: unknown }[] = [
  { label: 'GET /api/me', method: 'GET', path: '/api/me' },
  { label: 'Proposals หน้า 1', method: 'GET', path: '/api/proposals?page=1&pageSize=5' },
  { label: 'Proposals รออนุมัติ', method: 'GET', path: '/api/proposals?status=PENDING_APPROVAL&pageSize=5' },
  { label: 'Proposal detail', method: 'GET', path: '/api/proposals/PRP-000002' },
  { label: 'Approve PRP-000002', method: 'POST', path: '/api/proposals/PRP-000002/approve' },
  {
    label: 'Bulk approve',
    method: 'POST',
    path: '/api/proposals/bulk-approve',
    body: { ids: ['PRP-000002', 'PRP-000003', 'PRP-000007', 'PRP-999999'] },
  },
  { label: 'Parameters ที่ขาด', method: 'GET', path: '/api/parameters?missing=true&locationId=DC-01&pageSize=5' },
  { label: 'Exceptions HIGH', method: 'GET', path: '/api/exceptions?severity=HIGH&status=OPEN&pageSize=5' },
  { label: 'Dashboard summary', method: 'GET', path: '/api/dashboard/summary' },
  {
    label: 'Forecast รายสัปดาห์',
    method: 'GET',
    path: '/api/dashboard/forecast?sku=SKU-000001&locationId=DC-01&granularity=week',
  },
]

const LS = {
  get: (k: string, fallback: string) => localStorage.getItem(k) ?? fallback,
  set: (k: string, v: string) => localStorage.setItem(k, v),
}

export function PlaygroundPage() {
  const [token, setToken] = useState<string | null>(null)
  const [role, setRole] = useState<Role | null>(null)
  const [latency, setLatency] = useState(() => LS.get('mock.latency', 'random'))
  const [errorRate, setErrorRate] = useState(() => LS.get('mock.errorRate', '0'))
  const [ttl, setTtl] = useState(() => LS.get('mock.tokenTtlSec', '900'))
  const [results, setResults] = useState<CallResult[]>([])
  const [pending, setPending] = useState(false)

  async function call(method: string, path: string, body?: unknown, auth = token) {
    setPending(true)
    const started = performance.now()
    try {
      const res = await fetch(path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(auth && { Authorization: `Bearer ${auth}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const json: unknown = await res.json().catch(() => null)
      const result: CallResult = {
        method,
        path,
        status: res.status,
        ms: Math.round(performance.now() - started),
        requestId: res.headers.get('x-request-id'),
        body: json,
      }
      setResults((prev) => [result, ...prev].slice(0, 20))
      return result
    } finally {
      setPending(false)
    }
  }

  async function login(r: Role) {
    const res = await call('POST', '/api/auth/login', { username: r }, null)
    if (res.status === 200) {
      const data = res.body as { accessToken: string }
      setToken(data.accessToken)
      setRole(r)
    }
  }

  return (
    // div ไม่ใช่ <main>: root layout มี <main> ครอบอยู่แล้ว (สัปดาห์ 2 วัน 6) · main ซ้อนกัน = screen reader เจอสอง landmark
    // พบตอนสัปดาห์ 3 วัน 4 เมื่อ renderRoute เปลี่ยนมารอ role "main" แล้วหน้านี้เจอสองตัว
    <div className="playground">
      <header>
        <h1>Replenishment Console · API Playground</h1>
        <p className="muted">สัปดาห์ 0: ทดลองเรียก mock API (MSW) ดูผลในแท็บ Network ของ DevTools ควบคู่ไปด้วย</p>
      </header>

      <section className="panel">
        <h2>1. เข้าสู่ระบบ</h2>
        <div className="row">
          {(['viewer', 'planner', 'approver'] as const).map((r) => (
            <button key={r} onClick={() => login(r)} aria-pressed={role === r}>
              {r}
            </button>
          ))}
          <span className="muted">{role ? `ใช้บทบาท ${role}` : 'ยังไม่ได้เข้าสู่ระบบ (จะได้ 401)'}</span>
        </div>
      </section>

      <section className="panel">
        <h2>2. สวิตช์สำหรับฝึก</h2>
        <div className="row">
          <label>
            latency{' '}
            <select
              value={latency}
              onChange={(e) => {
                setLatency(e.target.value)
                LS.set('mock.latency', e.target.value)
              }}
            >
              <option value="0">0</option>
              <option value="random">random (200–1500ms)</option>
              <option value="slow">slow (2.5–4s)</option>
            </select>
          </label>
          <label>
            errorRate{' '}
            <input
              type="number"
              min={0}
              max={1}
              step={0.1}
              value={errorRate}
              onChange={(e) => {
                setErrorRate(e.target.value)
                LS.set('mock.errorRate', e.target.value)
              }}
            />
          </label>
          <label>
            tokenTtlSec{' '}
            <input
              type="number"
              min={5}
              step={5}
              value={ttl}
              onChange={(e) => {
                setTtl(e.target.value)
                LS.set('mock.tokenTtlSec', e.target.value)
              }}
            />
          </label>
        </div>
        <p className="muted">เก็บใน localStorage และมีผลกับ request ถัดไปทันที (tokenTtlSec มีผลตอน login ครั้งถัดไป)</p>
      </section>

      <section className="panel">
        <h2>3. เรียก API</h2>
        <div className="row wrap">
          {PRESETS.map((p) => (
            <button key={p.label} disabled={pending} onClick={() => call(p.method, p.path, p.body)}>
              {p.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>ผลลัพธ์ล่าสุด</h2>
        {results.length === 0 && <p className="muted">ยังไม่มี request</p>}
        {results.map((r, i) => (
          <details key={results.length - i} open={i === 0} className="result">
            <summary>
              <code className={r.status < 400 ? 'ok' : 'err'}>{r.status}</code> <code>{r.method}</code> {r.path}{' '}
              <span className="muted">
                · {r.ms}ms · {r.requestId}
              </span>
            </summary>
            <pre>{JSON.stringify(r.body, null, 2)}</pre>
          </details>
        ))}
      </section>
    </div>
  )
}
