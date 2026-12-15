import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedCallback } from './useDebouncedCallback'

// fake timers: เลื่อนเวลาเองด้วย vi.advanceTimersByTime ไม่ต้องรอจริง test จึงเร็วและผลแน่นอน
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useDebouncedCallback', () => {
  it('เรียกถี่ๆ → ทำงานครั้งเดียวด้วยค่าล่าสุด หลังหยุดเรียกครบ delay', () => {
    const spy = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(spy, 300))

    result.current('S')
    vi.advanceTimersByTime(100)
    result.current('SK')
    vi.advanceTimersByTime(299) // ห่างจากครั้งล่าสุดยังไม่ครบ 300
    expect(spy).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('SK')
  })

  it('flush → ทำงานทันทีด้วยค่าที่รออยู่ · ไม่มีค่ารออยู่ก็ไม่ทำอะไร', () => {
    const spy = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(spy, 300))

    result.current('SKU')
    result.current.flush()
    expect(spy).toHaveBeenCalledWith('SKU')

    result.current.flush()
    vi.advanceTimersByTime(1000)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('cancel → ไม่ทำงาน', () => {
    const spy = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(spy, 300))
    result.current('x')
    result.current.cancel()
    vi.advanceTimersByTime(1000)
    expect(spy).not.toHaveBeenCalled()
  })

  it('unmount ก่อนครบเวลา → ไม่ทำงาน (ไม่ setState หลัง component หายไป)', () => {
    const spy = vi.fn()
    const { result, unmount } = renderHook(() => useDebouncedCallback(spy, 300))
    result.current('x')
    unmount()
    vi.advanceTimersByTime(1000)
    expect(spy).not.toHaveBeenCalled()
  })

  it('ใช้ callback ล่าสุดเสมอ แม้ callback เปลี่ยนหลังตั้ง timer ไปแล้ว (กัน stale closure)', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { result, rerender } = renderHook(({ cb }) => useDebouncedCallback(cb, 300), {
      initialProps: { cb: first },
    })
    const debouncedBefore = result.current
    result.current('x')
    rerender({ cb: second })

    expect(result.current).toBe(debouncedBefore) // function เดิม จึงไม่ทำให้ component ลูก render ใหม่โดยไม่จำเป็น
    vi.advanceTimersByTime(300)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith('x')
  })
})
