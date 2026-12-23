// ปฏิเสธต้องมีเหตุผล (DOMAIN: planner ต้องรู้ว่าต้องแก้อะไร) · ตรวจฝั่ง UI ให้รู้ทันที และเซิร์ฟเวอร์ตรวจซ้ำ (400)
// ฟอร์มเต็มรูปแบบ (react-hook-form + Zod) เป็นเรื่องของสัปดาห์ 2 ตรงนี้มีช่องเดียวจึงใช้ state ธรรมดา

import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { useState, type FormEvent } from 'react'

interface Props {
  /** id ของ proposal ที่จะปฏิเสธ · null = ปิด dialog */
  proposalId: string | null
  onCancel: () => void
  onConfirm: (reason: string) => void
}

export function RejectDialog({ proposalId, onCancel, onConfirm }: Props) {
  return (
    // disableRestoreFocus: หน้าคืน focus เอง (useReturnFocus) เพราะปุ่มปฏิเสธที่กดเปิดหายไปทันทีที่สถานะเปลี่ยน
    // (ไม่ใส่ก็ยังได้ผลเดียวกัน เพราะของ MUI ทำก่อนแล้ว hook ทำต่อเมื่อ focus อยู่ที่ body · ใส่ไว้ให้มีเจ้าของคนเดียว)
    <Dialog open={proposalId !== null} onClose={onCancel} fullWidth maxWidth="sm" disableRestoreFocus>
      {/* key: เปิด dialog ของรายการใหม่ = ฟอร์มใหม่ ช่องเหตุผลว่างเสมอ */}
      {proposalId && <RejectForm key={proposalId} proposalId={proposalId} onCancel={onCancel} onConfirm={onConfirm} />}
    </Dialog>
  )
}

function RejectForm({ proposalId, onCancel, onConfirm }: Props & { proposalId: string }) {
  const [reason, setReason] = useState('')
  const trimmed = reason.trim()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (trimmed) onConfirm(trimmed)
  }

  return (
    <form onSubmit={submit}>
      <DialogTitle>ปฏิเสธ {proposalId}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          required
          fullWidth
          multiline
          minRows={2}
          margin="dense"
          label="เหตุผล"
          helperText="planner จะเห็นเหตุผลนี้และใช้แก้รายการ"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>ยกเลิก</Button>
        <Button type="submit" color="error" variant="contained" disabled={!trimmed}>
          ปฏิเสธ
        </Button>
      </DialogActions>
    </form>
  )
}
