// อนุมัติ / ปฏิเสธแบบ optimistic (สัปดาห์ 1 วัน 5)
//
//   onMutate  : ยกเลิก refetch ที่ค้าง → จำสถานะเดิม → เปลี่ยนสถานะใน cache ทันที (ผู้ใช้เห็นผลก่อนเซิร์ฟเวอร์ตอบ)
//   onError   : ย้อนสถานะของ "แถวนั้นแถวเดียว" กลับ + แจ้งผู้ใช้
//   onSettled : โหลด list ใหม่จากเซิร์ฟเวอร์ (ความจริงอยู่ที่เซิร์ฟเวอร์ ไม่ใช่ที่เราเดา) · ทำครั้งเดียวตอนคำสั่งสุดท้ายเสร็จ
//
// ทำไมไม่ใช้วิธี snapshot ทั้ง list แล้ว restore ตอน error (ตัวอย่างในเอกสารของ TanStack):
//   กดอนุมัติ A แล้ว B ติดกัน · snapshot ของ A ถูกถ่ายไว้ "ก่อน" B เปลี่ยน
//   ถ้า A ล้ม แล้ว restore snapshot นั้น B จะย้อนกลับไปเป็นรออนุมัติด้วย ทั้งที่ B ยังไม่ล้ม
//   จึงย้อนเฉพาะแถวที่ล้ม และย้อนเฉพาะเมื่อแถวนั้นยังเป็นค่าที่เราเดาไว้ (ถ้ามีข้อมูลจริงมาทับแล้ว ไม่ไปแตะ)

import { useMutation, useMutationState, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { decideProposal, type Decision, type ProposalDetail } from '../../api/proposals'
import { proposalKeys, proposalMutationKeys } from '../../api/queryKeys'
import { PROPOSAL_TRANSITIONS } from '../../domain/replenishment'
import type { OrderProposal, Paginated, ProposalStatus } from '../../domain/types'

/** key ของ mutation ใช้หาว่าแถวไหนกำลังบันทึก */
export const decisionMutationKey = proposalMutationKeys.decide()

/**
 * โหลด list ใหม่เมื่อคำสั่งนี้เป็นคำสั่งสุดท้ายที่ยังค้างอยู่ (นับทุกชนิด: อนุมัติทีละแถว + อนุมัติหลายรายการ)
 * ถ้ายังมีคำสั่งอื่นค้าง (นับตัวเองด้วย จึงเทียบกับ 1) → ยังไม่โหลด
 * ถ้าโหลดตอนนี้ list จะได้สถานะเก่าของแถวที่ยังไม่เสร็จ แล้วกระพริบกลับเป็นรออนุมัติชั่วขณะ
 * return promise → mutation ยังเป็น pending จนกว่า list ใหม่จะมา ตัวบอก "กำลังบันทึก" จึงไม่หายก่อนข้อมูลจริงมา
 * (สัปดาห์ 2 วัน 2: ขยายจาก "เฉพาะ decide" เป็น prefix ของทุกคำสั่ง เมื่อมี bulk approve เพิ่มเข้ามา)
 */
export function invalidateAfterLastWrite(queryClient: QueryClient) {
  if (queryClient.isMutating({ mutationKey: proposalMutationKeys.all }) > 1) return
  // สัปดาห์ 2 วัน 5: ทั้ง list และ detail (drawer) · prefix 'proposals' ครอบทั้งสอง
  return queryClient.invalidateQueries({ queryKey: proposalKeys.all })
}

type ListData = Paginated<OrderProposal>

/**
 * แก้ proposal ตัวหนึ่งในทุกที่ที่อยู่ใน cache: ทุก list (หน้า/ฟิลเตอร์ไหนก็ได้ที่มีแถวนี้) + detail ของมัน (drawer)
 * สัปดาห์ 2 วัน 5: เดิมชื่อ updateInLists แก้แค่ list → เปิด drawer แล้วกดอนุมัติ ตารางเปลี่ยน แต่ drawer ยังรออนุมัติ
 * แก้ทั้งสองที่ในฟังก์ชันเดียว ผู้เรียก (อนุมัติทีละแถว, อนุมัติหลายรายการ) ไม่ต้องรู้ว่ามี drawer
 */
export function updateProposalInCache(
  queryClient: QueryClient,
  id: string,
  update: (p: OrderProposal) => OrderProposal,
) {
  queryClient.setQueriesData<ListData>({ queryKey: proposalKeys.lists() }, (old) => {
    // คืน object เดิมถ้าไม่มีแถวนี้ → Query รู้ว่าไม่มีอะไรเปลี่ยน ไม่ต้อง render list นั้นใหม่
    if (!old?.items.some((p) => p.id === id)) return old
    return { ...old, items: old.items.map((p) => (p.id === id ? update(p) : p)) }
  })
  // detail มีฟิลด์เพิ่ม (product, parameter, history) → update ได้ OrderProposal กลับมา จึงรวมทับของเดิม
  queryClient.setQueryData<ProposalDetail>(proposalKeys.detail(id), (old) => old && { ...old, ...update(old) })
}

function findInCache(queryClient: QueryClient, id: string): OrderProposal | undefined {
  for (const [, data] of queryClient.getQueriesData<ListData>({ queryKey: proposalKeys.lists() })) {
    const found = data?.items.find((p) => p.id === id)
    if (found) return found
  }
  return queryClient.getQueryData<ProposalDetail>(proposalKeys.detail(id))
}

interface OptimisticResult {
  previous: ProposalStatus | null
  optimistic: ProposalStatus
}

export interface DecisionFailure {
  error: unknown
  decision: Decision
  /** สถานะที่ย้อนกลับไป (null = ไม่มีแถวนี้ใน cache) */
  revertedTo: ProposalStatus | null
}

export function useProposalDecision() {
  const queryClient = useQueryClient()
  // เก็บเป็นรายการ: กดอนุมัติหลายแถวติดกันแล้วล้มหลายแถว ผู้ใช้ต้องรู้ทุกแถว ไม่ใช่แค่แถวล่าสุด
  const [failures, setFailures] = useState<DecisionFailure[]>([])
  const forget = (id: string) => setFailures((list) => list.filter((f) => f.decision.id !== id))

  const mutation = useMutation({
    mutationKey: decisionMutationKey,
    mutationFn: decideProposal,
    // retry: ค่าเริ่มต้นของ mutation คือ 0 และตั้งใจไม่เปลี่ยน
    // ถ้า approve สำเร็จที่เซิร์ฟเวอร์แต่ response หาย การส่งซ้ำจะได้ 409 (อนุมัติไปแล้ว) ซึ่งทำให้ผู้ใช้งง

    onMutate: async (d): Promise<OptimisticResult> => {
      // สั่งแถวนี้ใหม่ (จากปุ่มในแถวหรือปุ่มลองใหม่) → ข้อความ error เก่าของแถวนี้ไม่จริงแล้ว
      forget(d.id)
      // 1) ยกเลิก refetch ของ list ที่กำลังวิ่งอยู่ ไม่อย่างนั้นข้อมูลเก่าที่ตอบกลับมาทีหลังจะทับค่าที่เราเพิ่งเปลี่ยน
      //    (ทั้ง list และ detail: drawer ที่เปิดอยู่ก็ refetch ได้)
      await queryClient.cancelQueries({ queryKey: proposalKeys.all })
      // 2) จำสถานะเดิมไว้ย้อนกลับ
      const previous = findInCache(queryClient, d.id)?.status ?? null
      // 3) เปลี่ยนเป็นสถานะที่ "คาดว่า" จะได้ (ใช้ state machine เดียวกับเซิร์ฟเวอร์)
      const optimistic = PROPOSAL_TRANSITIONS[d.action].to
      updateProposalInCache(queryClient, d.id, (p) => ({ ...p, status: optimistic }))
      return { previous, optimistic }
    },

    // ไม่มี onSuccess: invalidate ใน onSettled โหลดข้อมูลจริงมาให้อยู่แล้ว
    // (ถ้า list ใหญ่หรือโหลดช้า ทางเลือกคือเอา proposal ที่เซิร์ฟเวอร์ตอบกลับมาใส่ cache ด้วย setQueriesData แทนการโหลดใหม่)

    onError: (error, d, result) => {
      const revertedTo = result?.previous ?? null
      if (result && revertedTo) {
        updateProposalInCache(queryClient, d.id, (p) =>
          p.status === result.optimistic ? { ...p, status: revertedTo } : p,
        )
      }
      setFailures((list) => [...list.filter((f) => f.decision.id !== d.id), { error, decision: d, revertedTo }])
    },

    onSettled: () => invalidateAfterLastWrite(queryClient),
  })

  // แถวไหนกำลังบันทึกอยู่ (อ่านจาก MutationCache ได้ทุกคำสั่ง ไม่ใช่แค่คำสั่งล่าสุดของ useMutation ตัวนี้)
  const pendingIds = useMutationState({
    filters: { mutationKey: decisionMutationKey, status: 'pending' },
    select: (m) => (m.state.variables as Decision).id,
  })

  return {
    // ใช้ mutate ไม่ใช่ mutateAsync: error ถูกจัดการใน onError แล้ว ไม่ต้อง catch ซ้ำที่ปุ่ม
    decide: mutation.mutate,
    pendingIds: new Set(pendingIds),
    failures,
    dismissFailures: () => setFailures([]),
  }
}
