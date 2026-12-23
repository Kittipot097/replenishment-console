// สัปดาห์ 2 วัน 5 (ทดลอง): selector ที่คืน object ใหม่ทุกครั้ง · Zustand v5 กับ react-redux 9 ทำตัวต่างกัน
// component เลือก { scope, drawerId } แล้วเปลี่ยน density (ค่าที่ component ไม่ได้ใช้) 5 ครั้ง · นับ render

import { act, render } from '@testing-library/react'
import { Provider, shallowEqual } from 'react-redux'
import { describe, expect, it, vi } from 'vitest'
import { useShallow } from 'zustand/react/shallow'
import { useProposalWorkspace } from '../features/proposals/proposalWorkspace'
import { useTablePrefs } from '../stores/tablePrefs'
import { makeStore, useAppSelector } from './redux/store'
import { setDensity } from './redux/tablePrefsSlice'

const toggle = (i: number) => (i % 2 === 0 ? 'comfortable' : 'compact')

describe('Zustand: store แยก → ค่าที่ไม่ได้ใช้อยู่อีก store ไม่ทำให้ render เลย', () => {
  it('เลือก 2 ค่าเป็น object ด้วย useShallow · เปลี่ยน density 5 ครั้ง → ไม่ render เพิ่ม', () => {
    let renders = 0
    function View() {
      renders++
      const { scope, drawerId } = useProposalWorkspace(useShallow((s) => ({ scope: s.scope, drawerId: s.drawerId })))
      return <p>{`${scope}${drawerId}`}</p>
    }
    render(<View />)
    for (let i = 0; i < 5; i++) act(() => useTablePrefs.getState().setDensity(toggle(i)))
    expect(renders).toBe(1)
  })

  it('object ใหม่ทุกครั้ง ไม่ใช้ useShallow → React วน render ไม่จบ (Zustand v5 ไม่มี equalityFn แล้ว)', () => {
    // v4 ใช้ได้แต่ render เกิน · v5 ใช้ useSyncExternalStore ตรงๆ: getSnapshot คืน object ใหม่ทุกครั้ง = "ค่าเปลี่ยนตลอด"
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    function View() {
      const { scope } = useProposalWorkspace((s) => ({ scope: s.scope }))
      return <p>{scope}</p>
    }
    expect(() => render(<View />)).toThrow(/Maximum update depth exceeded/)
    error.mockRestore()
  })
})

describe('react-redux: store เดียว → ทุก dispatch รัน selector ของทุก component', () => {
  const counter = { renders: 0 }
  function NewObject() {
    counter.renders++
    const v = useAppSelector((s) => ({ scope: s.workspace.scope, drawerId: s.workspace.drawerId }))
    return <p>{JSON.stringify(v)}</p>
  }
  function Shallow() {
    counter.renders++
    const v = useAppSelector((s) => ({ scope: s.workspace.scope, drawerId: s.workspace.drawerId }), shallowEqual)
    return <p>{JSON.stringify(v)}</p>
  }
  function TwoSelectors() {
    counter.renders++
    const scope = useAppSelector((s) => s.workspace.scope)
    const drawerId = useAppSelector((s) => s.workspace.drawerId)
    return <p>{`${scope}${drawerId}`}</p>
  }

  function run(View: () => React.JSX.Element) {
    const store = makeStore()
    counter.renders = 0
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(
      <Provider store={store}>
        <View />
      </Provider>,
    )
    for (let i = 0; i < 5; i++) act(() => void store.dispatch(setDensity(toggle(i))))
    const warnings = warn.mock.calls.length
    warn.mockRestore()
    return { renders: counter.renders, warnings }
  }

  it('object ใหม่ทุกครั้ง → render ทุก dispatch (1 + 5) และเตือนใน dev ว่า selector คืนค่าต่างกันทั้งที่ state เดิม', () => {
    const { renders, warnings } = run(NewObject)
    expect(renders).toBe(6)
    expect(warnings).toBeGreaterThan(0)
  })

  it('shallowEqual หรือแยกเป็น selector ละค่า → ไม่ render เพิ่ม', () => {
    expect(run(Shallow).renders).toBe(1)
    expect(run(TwoSelectors).renders).toBe(1)
  })
})
