// อนุมัติหลายรายการในคำสั่งเดียว (สัปดาห์ 2 วัน 2)
//
// ทำไม "ไม่" optimistic (ต่างจากอนุมัติทีละแถวใน useProposalDecision.ts):
//   endpoint นี้ "สำเร็จบางส่วน" เป็นเรื่องปกติ (ตอบ 200 พร้อม { succeeded, failed }) ไม่ใช่กรณียกเว้น
//   ถ้าเปลี่ยนทั้ง 10 แถวเป็น "อนุมัติแล้ว" ก่อน แล้ว 2 แถวเด้งกลับ ผู้ใช้ต้องไล่ดูเองว่าแถวไหนเด้ง
//   จึงแสดงแค่ "กำลังบันทึก" ระหว่างรอ แล้วใส่ผลที่เซิร์ฟเวอร์ยืนยันแล้วเท่านั้น
//
// หลังเซิร์ฟเวอร์ตอบ:
//   succeeded → ใส่สถานะ "อนุมัติแล้ว" ใน cache ทันที (เป็นความจริงที่เซิร์ฟเวอร์ยืนยันแล้ว ไม่ใช่การเดา) + เอาออกจากที่เลือก
//   failed    → ยังเลือกไว้ ผู้ใช้เห็นทันทีว่าเหลือแถวไหน และกดลองใหม่หรือยกเลิกเองได้
//   ทั้งหมด   → โหลด list ใหม่เมื่อเป็นคำสั่งสุดท้ายที่ค้าง (ได้ version ใหม่และแถวที่หลุดฟิลเตอร์)

import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { bulkApprove, type BulkApproveResult } from '../../api/proposals'
import { proposalKeys, proposalMutationKeys } from '../../api/queryKeys'
import { PROPOSAL_TRANSITIONS } from '../../domain/replenishment'
import { invalidateAfterLastWrite, updateProposalInCache } from './useProposalDecision'

export type BulkOutcome =
  | { kind: 'done'; ids: string[]; result: BulkApproveResult }
  /** ทั้ง request ล้ม (เครือข่าย, 403, 500) · ไม่รู้ผลรายแถว จึงไม่แตะที่เลือกไว้ */
  | { kind: 'error'; ids: string[]; error: unknown }

interface Options {
  /** เรียกเมื่อเซิร์ฟเวอร์ยืนยันว่ารายการเหล่านี้อนุมัติแล้ว (ใช้เอาออกจากแถวที่เลือก) */
  onApproved: (ids: string[]) => void
}

export function useBulkApprove({ onApproved }: Options) {
  const queryClient = useQueryClient()
  const [outcome, setOutcome] = useState<BulkOutcome | null>(null)

  const mutation = useMutation({
    mutationKey: proposalMutationKeys.bulkApprove(),
    mutationFn: bulkApprove,
    // ไม่ retry (ค่าเริ่มต้นของ mutation): ถ้า response หายกลางทาง การส่งซ้ำจะได้ INVALID_TRANSITION ทุกแถวที่สำเร็จไปแล้ว
    onMutate: async () => {
      setOutcome(null)
      // refetch ที่วิ่งอยู่อาจตอบกลับหลังเราใส่ผลที่ยืนยันแล้ว แล้วทับด้วยสถานะเก่า
      await queryClient.cancelQueries({ queryKey: proposalKeys.lists() })
    },
    onSuccess: (result, ids) => {
      const approved = PROPOSAL_TRANSITIONS.approve.to
      const succeeded = new Set(result.succeeded)
      for (const id of succeeded) updateProposalInCache(queryClient, id, (p) => ({ ...p, status: approved }))
      onApproved(result.succeeded)
      setOutcome({ kind: 'done', ids, result })
    },
    onError: (error, ids) => setOutcome({ kind: 'error', ids, error }),
    onSettled: () => invalidateAfterLastWrite(queryClient),
  })

  // แถวที่อยู่ในคำสั่งที่ยังค้าง → แสดง "กำลังบันทึก" และปิดปุ่มของแถวนั้น (ใช้ร่วมกับ pendingIds ของ useProposalDecision)
  const pending = useMutationState({
    filters: { mutationKey: proposalMutationKeys.bulkApprove(), status: 'pending' },
    select: (m) => m.state.variables as string[],
  })

  return {
    approve: mutation.mutate,
    isPending: mutation.isPending,
    pendingIds: new Set(pending.flat()),
    outcome,
    dismiss: () => setOutcome(null),
  }
}
