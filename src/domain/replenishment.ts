// กฎธุรกิจจาก docs/DOMAIN.md เขียนเป็น pure function เพื่อให้ test ได้ง่าย
// และใช้ซ้ำได้ทั้งฝั่ง mock API และฝั่งฟอร์มในแอป

import type { ProposalStatus, ReplenishmentParameter } from './types'

export interface SuggestedQtyInput {
  forecastDaily: number
  leadTimeDays: number
  safetyStockDays: number
  onHand: number
  onOrder: number
  caseSize: number
  maxStock: number
}

/**
 * targetStock  = forecastDaily × (leadTimeDays + safetyStockDays)
 * suggestedQty = max(0, targetStock − onHand − onOrder)
 *                ปัดขึ้นเป็นจำนวนเต็มเท่าของ caseSize แล้วไม่ให้เกิน maxStock − onHand
 */
export function calcSuggestedQty(i: SuggestedQtyInput): number {
  const targetStock = i.forecastDaily * (i.leadTimeDays + i.safetyStockDays)
  const raw = Math.max(0, targetStock - i.onHand - i.onOrder)
  if (raw === 0) return 0
  const rounded = Math.ceil(raw / i.caseSize) * i.caseSize
  // เพดานก็ต้องเป็นจำนวนเต็มเท่าของ caseSize ด้วย จึงปัดลง
  const cap = Math.max(0, Math.floor((i.maxStock - i.onHand) / i.caseSize) * i.caseSize)
  return Math.min(rounded, cap)
}

/** finalQty ต่างจาก suggestedQty เกิน 30% ต้องกรอก reason */
export function requiresReason(suggestedQty: number, finalQty: number | null): boolean {
  if (finalQty === null) return false
  if (suggestedQty === 0) return finalQty !== 0
  return Math.abs(finalQty - suggestedQty) / suggestedQty > 0.3
}

/** state machine ของ proposal: action → (สถานะตั้งต้นที่อนุญาต, สถานะปลายทาง) */
export const PROPOSAL_TRANSITIONS = {
  submit: { from: ['DRAFT'], to: 'PENDING_APPROVAL' },
  approve: { from: ['PENDING_APPROVAL'], to: 'APPROVED' },
  reject: { from: ['PENDING_APPROVAL'], to: 'REJECTED' },
  edit: { from: ['DRAFT', 'REJECTED'], to: 'DRAFT' },
} as const satisfies Record<string, { from: readonly ProposalStatus[]; to: ProposalStatus }>

export type ProposalAction = keyof typeof PROPOSAL_TRANSITIONS

export function canTransition(status: ProposalStatus, action: ProposalAction): boolean {
  return (PROPOSAL_TRANSITIONS[action].from as readonly ProposalStatus[]).includes(status)
}

type ParamFields = Pick<
  ReplenishmentParameter,
  'minStock' | 'reorderPoint' | 'maxStock' | 'leadTimeDays' | 'safetyStockDays'
>

/** คืน error รายฟิลด์ (ว่าง = ผ่าน) ใช้ฝั่ง API ตอบ 400 และเทียบกับ Zod schema ฝั่งฟอร์มในสัปดาห์ 2 */
export function validateParameter(p: ParamFields): Record<string, string> {
  const e: Record<string, string> = {}
  if (!(p.minStock >= 0)) e.minStock = 'ต้องไม่ติดลบ'
  if (!(p.maxStock > 0)) e.maxStock = 'ต้องมากกว่า 0'
  if (!(p.reorderPoint >= p.minStock)) e.reorderPoint = 'ต้องไม่น้อยกว่า minStock'
  if (!(p.reorderPoint <= p.maxStock)) e.maxStock = 'ต้องไม่น้อยกว่า reorderPoint'
  if (!(Number.isInteger(p.leadTimeDays) && p.leadTimeDays >= 1 && p.leadTimeDays <= 60))
    e.leadTimeDays = 'ต้องเป็นจำนวนเต็ม 1–60'
  if (!(Number.isInteger(p.safetyStockDays) && p.safetyStockDays >= 0 && p.safetyStockDays <= 30))
    e.safetyStockDays = 'ต้องเป็นจำนวนเต็ม 0–30'
  return e
}
