// ฐานข้อมูลปลอมในหน่วยความจำ สร้างด้วย seed ตายตัว → ข้อมูลเหมือนเดิมทุกครั้งที่โหลดหน้า
// ทำให้ test และการวัด performance เทียบกันได้ (docs/PLAN.md สัปดาห์ 0)
// ข้อมูลที่แก้ระหว่างใช้งาน (approve, แก้ parameter) จะหายเมื่อ reload หรือเรียก resetDb()

import { faker } from '@faker-js/faker'
import { calcSuggestedQty, requiresReason } from '../domain/replenishment'
import type {
  Category,
  ExceptionType,
  ForecastPoint,
  Location,
  OrderProposal,
  Product,
  ProposalStatus,
  ReplenishmentException,
  ReplenishmentParameter,
  Severity,
  Unit,
} from '../domain/types'

export const SEED = 42
/** วันอ้างอิงตายตัว ไม่ใช้ Date.now() เพื่อให้ข้อมูล deterministic */
export const REF_DATE = new Date('2026-12-01T00:00:00.000Z')

export const SIZES = {
  products: 5_000,
  stores: 50,
  dcs: 3,
  parameters: 20_000,
  exceptions: 50_000,
} as const

const CATEGORIES: Category[] = ['FRESH', 'DRY', 'FROZEN', 'NONFOOD']
const REGIONS = ['North', 'Northeast', 'Central', 'East', 'South']
const EXCEPTION_TYPES: ExceptionType[] = [
  'STOCKOUT_RISK',
  'OVERSTOCK',
  'MISSING_PARAMETER',
  'FORECAST_SPIKE',
  'SUPPLIER_DELAY',
]

export interface Db {
  products: Product[]
  productBySku: Map<string, Product>
  locations: Location[]
  parameters: Map<string, ReplenishmentParameter> // key = `${sku}|${locationId}`
  proposals: OrderProposal[]
  proposalById: Map<string, OrderProposal>
  exceptions: ReplenishmentException[]
  exceptionById: Map<string, ReplenishmentException>
}

export const paramKey = (sku: string, locationId: string) => `${sku}|${locationId}`

const pad = (n: number, len = 6) => String(n).padStart(len, '0')

function daysAgo(maxDays: number): string {
  return faker.date.recent({ days: maxDays, refDate: REF_DATE }).toISOString()
}

function buildDb(): Db {
  faker.seed(SEED)

  // ---------- Products ----------
  const products: Product[] = Array.from({ length: SIZES.products }, (_, i) => {
    const category = faker.helpers.arrayElement(CATEGORIES)
    const unit: Unit =
      category === 'FRESH' ? faker.helpers.arrayElement(['EA', 'KG']) : faker.helpers.arrayElement(['EA', 'CASE'])
    return {
      sku: `SKU-${pad(i + 1)}`,
      name: faker.commerce.productName(),
      category,
      unit,
      caseSize: faker.helpers.arrayElement([1, 6, 12, 24]),
      supplierId: `SUP-${pad(faker.number.int({ min: 1, max: 120 }), 3)}`,
    }
  })
  const productBySku = new Map(products.map((p) => [p.sku, p]))

  // ---------- Locations ----------
  const locations: Location[] = [
    ...Array.from({ length: SIZES.dcs }, (_, i): Location => ({
      id: `DC-${pad(i + 1, 2)}`,
      type: 'DC',
      name: `DC ${REGIONS[i % REGIONS.length]}`,
      region: REGIONS[i % REGIONS.length],
    })),
    ...Array.from({ length: SIZES.stores }, (_, i): Location => ({
      id: `ST-${pad(i + 1, 3)}`,
      type: 'STORE',
      name: `${faker.location.city()} Branch`,
      region: faker.helpers.arrayElement(REGIONS),
    })),
  ]

  // ---------- Parameters (ไม่ครบทุกคู่ SKU × Location โดยตั้งใจ) ----------
  const parameters = new Map<string, ReplenishmentParameter>()
  while (parameters.size < SIZES.parameters) {
    const product = faker.helpers.arrayElement(products)
    const location = faker.helpers.arrayElement(locations)
    const key = paramKey(product.sku, location.id)
    if (parameters.has(key)) continue
    const minStock = faker.number.int({ min: 0, max: 50 })
    const reorderPoint = minStock + faker.number.int({ min: 0, max: 100 })
    const maxStock = reorderPoint + faker.number.int({ min: 50, max: 500 })
    parameters.set(key, {
      sku: product.sku,
      locationId: location.id,
      minStock,
      reorderPoint,
      maxStock,
      leadTimeDays: faker.number.int({ min: 1, max: location.type === 'DC' ? 30 : 7 }),
      safetyStockDays: faker.number.int({ min: 0, max: 7 }),
      reviewCycle: faker.helpers.arrayElement(['DAILY', 'WEEKLY']),
      updatedBy: faker.helpers.arrayElement(['planner', 'system']),
      updatedAt: daysAgo(180),
      version: 1,
    })
  }

  // ---------- Proposals (หนึ่งใบต่อหนึ่ง parameter) ----------
  const proposals: OrderProposal[] = []
  let n = 0
  for (const param of parameters.values()) {
    const product = productBySku.get(param.sku)!
    const forecastDaily = faker.number.float({ min: 0.5, max: 40, fractionDigits: 1 })
    const onHand = faker.number.int({ min: 0, max: param.maxStock })
    const onOrder = faker.helpers.maybe(() => faker.number.int({ min: 1, max: 100 }), { probability: 0.3 }) ?? 0
    const suggestedQty = calcSuggestedQty({ ...param, forecastDaily, onHand, onOrder, caseSize: product.caseSize })
    const status = faker.helpers.weightedArrayElement<ProposalStatus>([
      { weight: 45, value: 'DRAFT' },
      { weight: 30, value: 'PENDING_APPROVAL' },
      { weight: 20, value: 'APPROVED' },
      { weight: 5, value: 'REJECTED' },
    ])
    const edited = faker.datatype.boolean({ probability: 0.15 })
    n += 1
    // สัปดาห์ 4 วัน 3 (contract test เจอ): ข้อมูลตั้งต้นต้องผ่านกฎเดียวกับที่ PATCH บังคับ ไม่อย่างนั้นผู้ใช้แก้ช่องอื่นแล้วโดนปฏิเสธเพราะค่าที่ตัวเองไม่ได้กรอก
    //   - finalQty ติดลบไม่ได้ (เดิม: แนะนำน้อย + สุ่มได้ −2 ลัง → ติดลบ 496 ใบ)
    //   - ต่างจากที่ระบบแนะนำเกิน 30% ต้องมีเหตุผล (เดิม: ไม่มี 1,782 ใบ)
    // เรียก faker ลำดับเดิม (finalQty ก่อน createdAt) → ใบอื่นได้ข้อมูลเหมือนเดิมทุกค่า
    const finalQty = edited
      ? Math.max(0, suggestedQty + product.caseSize * faker.number.int({ min: -2, max: 4 }))
      : null
    const reason =
      status === 'REJECTED'
        ? 'จำนวนสูงเกินความต้องการช่วงนี้'
        : finalQty !== null && requiresReason(suggestedQty, finalQty)
          ? 'ปรับตามยอดขายจริงช่วงนี้'
          : null
    proposals.push({
      id: `PRP-${pad(n)}`,
      sku: product.sku,
      productName: product.name,
      category: product.category,
      locationId: param.locationId,
      onHand,
      onOrder,
      forecastDaily,
      suggestedQty,
      finalQty,
      status,
      reason,
      createdAt: daysAgo(14),
      version: 1,
    })
  }
  const proposalById = new Map(proposals.map((p) => [p.id, p]))

  // ---------- Exceptions ----------
  const exceptions: ReplenishmentException[] = Array.from({ length: SIZES.exceptions }, (_, i) => {
    const type = faker.helpers.arrayElement(EXCEPTION_TYPES)
    const product = faker.helpers.arrayElement(products)
    const location = faker.helpers.arrayElement(locations)
    const severity = faker.helpers.weightedArrayElement<Severity>([
      { weight: 50, value: 'LOW' },
      { weight: 35, value: 'MEDIUM' },
      { weight: 15, value: 'HIGH' },
    ])
    return {
      id: `EXC-${pad(i + 1)}`,
      type,
      severity,
      sku: product.sku,
      locationId: location.id,
      message: exceptionMessage(type, product.sku, location.id),
      status: faker.helpers.weightedArrayElement([
        { weight: 60, value: 'OPEN' as const },
        { weight: 25, value: 'ACKNOWLEDGED' as const },
        { weight: 15, value: 'RESOLVED' as const },
      ]),
      createdAt: daysAgo(30),
    }
  })
  const exceptionById = new Map(exceptions.map((e) => [e.id, e]))

  return { products, productBySku, locations, parameters, proposals, proposalById, exceptions, exceptionById }
}

function exceptionMessage(type: ExceptionType, sku: string, loc: string): string {
  switch (type) {
    case 'STOCKOUT_RISK':
      return `${sku} ที่ ${loc} คาดว่าของจะหมดภายใน ${faker.number.int({ min: 1, max: 5 })} วัน`
    case 'OVERSTOCK':
      return `${sku} ที่ ${loc} สต๊อกเกิน maxStock ${faker.number.int({ min: 10, max: 300 })}%`
    case 'MISSING_PARAMETER':
      return `${sku} ที่ ${loc} ยังไม่มี replenishment parameter`
    case 'FORECAST_SPIKE':
      return `${sku} ที่ ${loc} forecast เพิ่มขึ้น ${faker.number.int({ min: 50, max: 400 })}% จากสัปดาห์ก่อน`
    case 'SUPPLIER_DELAY':
      return `${sku} ซัพพลายเออร์ส่งช้ากว่ากำหนด ${faker.number.int({ min: 1, max: 10 })} วัน`
  }
}

let db: Db | null = null

/** สร้างครั้งแรกตอนถูกเรียก (lazy) เพราะ 50,000 exception ใช้เวลาสร้างพอสมควร */
export function getDb(): Db {
  db ??= buildDb()
  return db
}

/** ใช้ใน test: ล้างการแก้ไขทั้งหมดให้กลับเป็นข้อมูลตั้งต้น */
export function resetDb(): void {
  db = null
}

// ---------- Forecast history: คำนวณสดจาก seed ของแต่ละ SKU × Location ไม่เก็บไว้ ----------

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export const HISTORY_DAYS = 90

/** ประวัติรายวันย้อนหลัง 90 วันถึง REF_DATE · มีบางวันที่ actual = null (ไม่มีข้อมูล) */
export function forecastHistory(sku: string, locationId: string): ForecastPoint[] {
  const rand = mulberry32(hash(paramKey(sku, locationId)) ^ SEED)
  const base = 5 + rand() * 30
  let onHand = Math.round(base * 10)
  const points: ForecastPoint[] = []
  for (let d = HISTORY_DAYS - 1; d >= 0; d--) {
    const date = new Date(REF_DATE.getTime() - d * 86_400_000)
    const weekday = date.getUTCDay()
    const seasonal = weekday === 0 || weekday === 6 ? 1.3 : 1
    const forecast = Math.round(base * seasonal * 10) / 10
    const actual = rand() < 0.05 ? null : Math.max(0, Math.round(forecast * (0.7 + rand() * 0.6)))
    onHand = Math.max(0, onHand - (actual ?? forecast))
    if (onHand < base * 3) onHand += Math.round(base * 7) // มีของเข้า
    points.push({ date: date.toISOString().slice(0, 10), forecast, actual, onHand: Math.round(onHand) })
  }
  return points
}
