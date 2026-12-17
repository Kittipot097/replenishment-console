// สัปดาห์ 2 วัน 5: กฎของ client state ชุดเดียว รันกับ 2 แบบ
//   zustand → stores/tablePrefs.ts + features/proposals/proposalWorkspace.ts (ที่แอปใช้จริง)
//   redux   → labs/redux/* (เขียนใหม่ด้วย Redux Toolkit เพื่อเทียบ)
// แต่ละแบบต่อเข้ากับ "Harness" เดียวกัน · test ไม่รู้ว่าข้างในเป็นอะไร

import type { RowSelectionState } from '@tanstack/react-table'
import { afterEach, describe, expect, it } from 'vitest'
import type { Role } from '../domain/types'
import { useProposalWorkspace } from '../features/proposals/proposalWorkspace'
import { setSession } from '../features/session/session'
import { issueTokens, USERS } from '../mocks/auth'
import { TABLE_PREFS_KEY, useTablePrefs, type Density } from '../stores/tablePrefs'
import { makeStore } from './redux/store'
import { REDUX_PREFS_KEY, setDensity } from './redux/tablePrefsSlice'
import { closeDrawer, deselect, enterScope, openDrawer, sessionChanged, setSelection } from './redux/workspaceSlice'

interface Snapshot {
  scope: string
  selection: RowSelectionState
  drawerId: string | null
  density: Density
}

interface Harness {
  read(): Snapshot
  /** นับว่าแจ้ง subscriber กี่ครั้ง (ไม่มีอะไรเปลี่ยน = ต้องไม่แจ้ง) */
  listen(fn: () => void): () => void
  enterScope(scope: string): void
  select(scope: string, selection: RowSelectionState): void
  deselect(ids: string[]): void
  openDrawer(id: string): void
  closeDrawer(): void
  signIn(role: Role): void
  signOut(): void
  /** token ใหม่ ผู้ใช้เดิม (สัปดาห์ 3 วัน 5) */
  refreshToken(role: Role): void
  setDensity(d: Density): void
  /** จำลองเปิดหน้าใหม่: memory หาย อ่าน localStorage ใหม่ */
  reload(): Harness
  storageKey: string
}

function zustandHarness(): Harness {
  const ws = useProposalWorkspace
  const login = (role: Role) => setSession({ user: USERS[role], accessToken: issueTokens(role).accessToken })
  return {
    read: () => {
      const { scope, selection, drawerId } = ws.getState()
      return { scope, selection, drawerId, density: useTablePrefs.getState().density }
    },
    listen: (fn) => {
      const a = ws.subscribe(fn)
      const b = useTablePrefs.subscribe(fn)
      return () => (a(), b())
    },
    enterScope: (scope) => ws.getState().enterScope(scope),
    select: (scope, selection) => ws.getState().setSelection(scope, selection),
    deselect: (ids) => ws.getState().deselect(ids),
    openDrawer: (id) => ws.getState().openDrawer(id),
    closeDrawer: () => ws.getState().closeDrawer(),
    signIn: login,
    signOut: () => setSession(null),
    refreshToken: login, // user object เดิม token ใหม่
    setDensity: (d) => useTablePrefs.getState().setDensity(d),
    reload: () => {
      // memory หาย = กลับเป็นค่าเริ่มต้น · แต่ setState ผ่าน persist เขียนค่าเริ่มต้นทับ localStorage ด้วย
      // (ครั้งแรกลืมข้อนี้ test เลยได้ 'compact' เสมอ) → เก็บค่าที่เครื่องมีอยู่ไว้แล้วคืนก่อนอ่านใหม่
      const stored = localStorage.getItem(TABLE_PREFS_KEY)
      ws.getState().reset()
      useTablePrefs.setState(useTablePrefs.getInitialState(), true)
      if (stored === null) localStorage.removeItem(TABLE_PREFS_KEY)
      else localStorage.setItem(TABLE_PREFS_KEY, stored)
      void useTablePrefs.persist.rehydrate() // localStorage เป็น synchronous → เสร็จก่อนบรรทัดถัดไป
      return zustandHarness()
    },
    storageKey: TABLE_PREFS_KEY,
  }
}

function reduxHarness(): Harness {
  const store = makeStore()
  const d = store.dispatch
  return {
    read: () => {
      const { workspace, tablePrefs } = store.getState()
      // เลือกเฉพาะ 4 ค่า (state ของ Redux มี userId เพิ่ม) → test เทียบทั้ง snapshot ด้วย toEqual ได้
      const { scope, selection, drawerId } = workspace
      return { scope, selection, drawerId, density: tablePrefs.density }
    },
    listen: (fn) => {
      // store.subscribe ของ Redux แจ้งทุก dispatch แม้ state ไม่เปลี่ยน → เทียบ reference เองให้ยุติธรรมกับ Zustand
      let prev = store.getState()
      return store.subscribe(() => {
        const next = store.getState()
        if (next !== prev) fn()
        prev = next
      })
    },
    enterScope: (scope) => d(enterScope(scope)),
    select: (scope, selection) => d(setSelection({ scope, selection })),
    deselect: (ids) => d(deselect(ids)),
    openDrawer: (id) => d(openDrawer(id)),
    closeDrawer: () => d(closeDrawer()),
    signIn: (role) => d(sessionChanged({ userId: USERS[role].id })),
    signOut: () => d(sessionChanged({ userId: null })),
    refreshToken: (role) => d(sessionChanged({ userId: USERS[role].id })),
    setDensity: (v) => d(setDensity(v)),
    reload: () => reduxHarness(),
    storageKey: REDUX_PREFS_KEY,
  }
}

afterEach(() => {
  setSession(null)
  localStorage.removeItem(REDUX_PREFS_KEY)
})

describe.each([
  ['zustand', zustandHarness],
  ['redux', reduxHarness],
])('%s', (_name, create) => {
  describe('แถวที่เลือก ผูกกับชุดตัวกรอง', () => {
    it('เลือกใน scope A · เข้า scope เดิมซ้ำ = ไม่เปลี่ยนและไม่แจ้งใคร', () => {
      const h = create()
      h.enterScope('A')
      h.select('A', { x: true, y: true })
      let notified = 0
      const stop = h.listen(() => notified++)
      h.enterScope('A')
      stop()
      expect(h.read().selection).toEqual({ x: true, y: true })
      expect(notified).toBe(0)
    })

    it('A → B ล้าง · กลับ A (back) ไม่โผล่กลับมา', () => {
      const h = create()
      h.enterScope('A')
      h.select('A', { x: true })
      h.enterScope('B')
      expect(h.read().selection).toEqual({})
      h.enterScope('A')
      expect(h.read().selection).toEqual({})
    })

    it('เลือกก่อนที่ enterScope ของ scope ใหม่จะทำงาน → ไม่ปนกับที่เลือกของ scope เก่า', () => {
      const h = create()
      h.enterScope('A')
      h.select('A', { x: true })
      h.select('B', { y: true })
      // toEqual ไม่ใช่ toMatchObject: toMatchObject เทียบ object ข้างในแบบ "มีอย่างน้อย" → { x, y } ผ่าน { y }
      // และ selection: {} ผ่านทุกค่า (mutation M7 รอดเพราะเหตุนี้ ดู notes W2D5)
      expect(h.read()).toEqual({ scope: 'B', selection: { y: true }, drawerId: null, density: 'compact' })
    })

    it('deselect: เอาออกเฉพาะที่มี · ไม่มีอะไรให้เอาออก = ไม่แจ้งใคร', () => {
      const h = create()
      h.select('A', { x: true, y: true })
      h.deselect(['x', 'nope'])
      expect(h.read().selection).toEqual({ y: true })
      let notified = 0
      const stop = h.listen(() => notified++)
      h.deselect(['nope'])
      stop()
      expect(notified).toBe(0)
    })
  })

  describe('drawer', () => {
    // ข้อที่ว่า "ไม่ copy ตัว proposal ลง store" ตรวจที่ระดับหน้าจอ (อนุมัติใน drawer แล้วสถานะเปลี่ยนทั้งสองที่)
    // ใน ProposalsPage.workspace.test.tsx · ที่นี่ตรวจแค่ว่าเปิด/ปิดได้ และเปิดตัวอื่นแทนที่ตัวเดิม
    it('เปิด / เปิดตัวอื่นแทน / ปิด', () => {
      const h = create()
      h.openDrawer('PRP-000001')
      h.openDrawer('PRP-000002')
      expect(h.read().drawerId).toBe('PRP-000002')
      h.closeDrawer()
      expect(h.read().drawerId).toBeNull()
    })
  })

  describe('เปลี่ยนผู้ใช้', () => {
    it.each([
      ['logout', (h: Harness) => h.signOut()],
      ['login คนอื่นโดยไม่ logout', (h: Harness) => h.signIn('planner')],
    ])('%s → ล้างที่เลือกและ drawer', (_case, change) => {
      const h = create()
      h.signIn('approver')
      h.select('A', { x: true })
      h.openDrawer('PRP-000001')
      change(h)
      expect(h.read()).toEqual({ scope: '', selection: {}, drawerId: null, density: 'compact' })
    })

    it('refresh token (ผู้ใช้เดิม) → ไม่ล้าง', () => {
      const h = create()
      h.signIn('approver')
      h.select('A', { x: true })
      h.openDrawer('PRP-000001')
      h.refreshToken('approver')
      expect(h.read()).toEqual({ scope: 'A', selection: { x: true }, drawerId: 'PRP-000001', density: 'compact' })
    })

    it('density ไม่ล้าง (ความชอบของเครื่อง ไม่ใช่ของผู้ใช้)', () => {
      const h = create()
      h.signIn('approver')
      h.setDensity('comfortable')
      h.signOut()
      expect(h.read().density).toBe('comfortable')
    })
  })

  describe('density อยู่ข้าม refresh · ที่เลือกกับ drawer ไม่อยู่', () => {
    it('เปิดหน้าใหม่ → density เดิม · ที่เลือกและ drawer หาย', () => {
      const h = create()
      h.setDensity('comfortable')
      h.select('A', { x: true })
      h.openDrawer('PRP-000001')
      const after = h.reload().read()
      expect(after).toEqual({ scope: '', selection: {}, drawerId: null, density: 'comfortable' })
    })

    it.each([
      ['JSON เสีย', '{not json'],
      ['ค่าที่ไม่รู้จัก (แบบ zustand)', '{"state":{"density":"huge"},"version":1}'],
      ['ค่าที่ไม่รู้จัก (แบบ redux)', '{"density":"huge"}'],
      ['ไม่ใช่ object', '"comfortable"'],
    ])('localStorage %s → ค่าเริ่มต้น (แน่น) ไม่ throw', (_case, raw) => {
      const h = create()
      localStorage.setItem(h.storageKey, raw)
      expect(h.reload().read().density).toBe('compact')
    })
  })
})
