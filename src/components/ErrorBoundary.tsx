// Error Boundary: จับ error ที่ throw ระหว่าง render ของลูก แล้วแสดง fallback แทนที่จะทำให้ทั้งแอปขาว
//
// React 19 ยังต้องเขียนเป็น class (ไม่มี hook ที่ทำแบบนี้ได้)
// ในงานจริงมักใช้ไลบรารี react-error-boundary ซึ่งทำงานแบบเดียวกัน ตัวนี้เขียนเองเพื่อให้เห็นว่าข้างในมีแค่นี้
//
// สิ่งที่ Error Boundary จับ "ไม่ได้" (INTERVIEW):
//   - error ใน event handler (onClick) → ใช้ try/catch หรือ state เอง
//   - error ใน async code (setTimeout, promise) ที่ไม่ได้ถูกนำมา throw ระหว่าง render
//   - error ของตัว boundary เอง
// TanStack Query จึงต้องมี throwOnError: มันเอา error ของ request (async) มา throw ให้ "ระหว่าง render" ให้ boundary จับได้

import { Component, type ErrorInfo, type ReactNode } from 'react'

export interface FallbackProps {
  error: unknown
  /** ล้าง error แล้ว render ลูกใหม่ */
  reset: () => void
}

interface Props {
  fallback: (props: FallbackProps) => ReactNode
  /** เรียกก่อน render ลูกใหม่ ทั้งตอนกด reset และตอน resetKeys เปลี่ยน */
  onReset?: () => void
  /** ค่าใดเปลี่ยน → ล้าง error เอง (เช่น ผู้ใช้เปลี่ยนฟิลเตอร์ ก็ควรลองโหลดใหม่ ไม่ต้องกดปุ่ม) */
  resetKeys?: readonly unknown[]
  onError?: (error: unknown, info: ErrorInfo) => void
  children: ReactNode
}

interface State {
  // ห่อด้วย object เพราะ error ที่ throw อาจเป็นค่าอะไรก็ได้ รวมถึง undefined หรือ null
  caught: { error: unknown } | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { caught: null }

  static getDerivedStateFromError(error: unknown): State {
    return { caught: { error } }
  }

  componentDidUpdate(prevProps: Props, prevState: State) {
    // เช็ก prevState.caught ด้วย: ถ้า error เพิ่งเกิดในรอบเดียวกับที่ resetKeys เปลี่ยน (key ใหม่พังทันที)
    // ไม่ควรล้างทิ้ง ไม่อย่างนั้นจะวน render → พัง → ล้าง ไม่รู้จบ
    if (prevState.caught && this.state.caught && changed(prevProps.resetKeys, this.props.resetKeys)) {
      this.reset()
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // ที่นี่คือจุดส่ง error ไประบบ monitoring (เช่น Sentry) พร้อม info.componentStack
    this.props.onError?.(error, info)
  }

  reset = () => {
    this.props.onReset?.()
    this.setState({ caught: null })
  }

  render() {
    if (this.state.caught) return this.props.fallback({ error: this.state.caught.error, reset: this.reset })
    return this.props.children
  }
}

function changed(a: readonly unknown[] = [], b: readonly unknown[] = []) {
  return a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]))
}
