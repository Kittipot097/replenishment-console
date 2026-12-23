// ช่องค้นหาที่ค้นหาทันทีที่พิมพ์ (debounce) และกด Enter เพื่อค้นหาทันทีได้
//
// มีค่า 2 ชุดที่ต้องแยกให้ออก
//   value (prop)  = ค่าที่ "ยืนยันแล้ว" อยู่ใน URL
//   text  (state) = ค่าที่กำลังพิมพ์ ยังไม่ได้ส่งไป URL
//
// วันที่ 2 ใช้ key={value} สร้าง input ใหม่เมื่อ URL เปลี่ยน ซึ่งใช้ได้เพราะ URL เปลี่ยนเฉพาะตอนกด Enter
// วันที่ 3 URL เปลี่ยนระหว่างพิมพ์ด้วย (debounce) ถ้ายังใช้ key แบบเดิม input จะถูกสร้างใหม่ระหว่างพิมพ์
// ทั้งเคอร์เซอร์และเว้นวรรคท้ายข้อความ (ที่ถูก trim ก่อนเข้า URL) จะหาย
// จึงเปลี่ยนเป็น "ปรับ state ระหว่าง render" เมื่อ value เปลี่ยน และรีเซ็ตเฉพาะเมื่อค่าใหม่ไม่ได้มาจากที่เราพิมพ์เอง
// (react.dev → You Might Not Need an Effect → "Adjusting some state when a prop changes")

import { TextField } from '@mui/material'
import { useState, type FormEvent } from 'react'
import { useDebouncedCallback } from '../hooks/useDebouncedCallback'

/**
 * typing-start = ส่งค่าครั้งแรกของรอบการพิมพ์ (ควร push history ให้ back กลับไปก่อนเริ่มค้นหาได้)
 * typing       = ส่งค่าครั้งถัดๆ ไปของรอบเดียวกัน (ควร replace ไม่อย่างนั้นประวัติจะยาวทีละตัวอักษร)
 * submit       = กด Enter
 * รอบการพิมพ์จบเมื่อกด Enter, ออกจากช่อง (blur) หรือค่าเปลี่ยนจากภายนอก
 */
export type CommitReason = 'typing-start' | 'typing' | 'submit'

interface Props {
  label: string
  /** ค่าที่ยืนยันแล้ว (เช่น จาก URL) */
  value: string
  onCommit: (value: string, reason: CommitReason) => void
  delayMs?: number
  minWidth?: number
}

export function SearchBox({ label, value, onCommit, delayMs = 300, minWidth = 260 }: Props) {
  const [text, setText] = useState(value)
  const [prevValue, setPrevValue] = useState(value)
  // อยู่ในรอบการพิมพ์หรือไม่ · ใช้ state ไม่ใช้ ref เพราะต้องรีเซ็ตระหว่าง render (ด้านล่าง)
  // และการเขียน ref ระหว่าง render ผิดกฎของ React (React Compiler จะเตือน)
  const [inSession, setInSession] = useState(false)

  // ค่าที่ยืนยันแล้วเปลี่ยน (เช่น กด back หรือกดล้างตัวกรอง)
  if (value !== prevValue) {
    setPrevValue(value)
    // ถ้าค่าใหม่ตรงกับที่พิมพ์อยู่ (หลัง trim) แปลว่ามาจากเราเอง ไม่ต้องแตะ input
    // ถ้าไม่ตรง = เปลี่ยนจากภายนอก → ใช้ค่าใหม่ และเริ่มรอบการพิมพ์ใหม่
    if (value !== text.trim()) {
      setText(value)
      setInSession(false)
    }
  }

  // useDebouncedCallback เรียก callback "ล่าสุด" เสมอ จึงอ่าน inSession ของ render ล่าสุดได้ถูกต้อง
  const commitTyping = useDebouncedCallback((next: string) => {
    onCommit(next, inSession ? 'typing' : 'typing-start')
    setInSession(true)
  }, delayMs)

  function submit(e: FormEvent) {
    e.preventDefault()
    commitTyping.cancel()
    setInSession(false)
    onCommit(text.trim(), 'submit')
  }

  return (
    <form role="search" onSubmit={submit}>
      <TextField
        type="search" // เบราว์เซอร์ใส่ปุ่ม × ล้างข้อความให้ และกด Esc เพื่อล้างได้
        size="small"
        label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const next = e.target.value.trim()
          // พิมพ์เว้นวรรคเพิ่มอย่างเดียว ค่าหลัง trim ไม่เปลี่ยน → ไม่ต้องยิง request ใหม่
          if (next === value) commitTyping.cancel()
          else commitTyping(next)
        }}
        onBlur={() => {
          // ออกจากช่องระหว่างที่ยังรอ debounce อยู่ → ส่งค่าทันที แล้วจบรอบการพิมพ์
          commitTyping.flush()
          setInSession(false)
        }}
        sx={{ minWidth }}
        autoComplete="off"
      />
    </form>
  )
}
