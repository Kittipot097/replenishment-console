// โมเดลข้อมูลตาม docs/DOMAIN.md
// ใช้ร่วมกันทั้งฝั่ง mock API (src/mocks) และฝั่งแอป

export type Category = 'FRESH' | 'DRY' | 'FROZEN' | 'NONFOOD'
export type Unit = 'EA' | 'CASE' | 'KG'

export interface Product {
  sku: string
  name: string
  category: Category
  unit: Unit
  caseSize: number
  supplierId: string
}

export type LocationType = 'STORE' | 'DC'

export interface Location {
  id: string
  type: LocationType
  name: string
  region: string
}

export type ReviewCycle = 'DAILY' | 'WEEKLY'

export interface ReplenishmentParameter {
  sku: string
  locationId: string
  minStock: number
  reorderPoint: number
  maxStock: number
  leadTimeDays: number
  safetyStockDays: number
  reviewCycle: ReviewCycle
  updatedBy: string
  updatedAt: string
  version: number
}

export type ProposalStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'

export interface OrderProposal {
  id: string
  sku: string
  productName: string
  category: Category
  locationId: string
  onHand: number
  onOrder: number
  forecastDaily: number
  suggestedQty: number
  finalQty: number | null
  status: ProposalStatus
  reason: string | null
  createdAt: string
  version: number
}

export type ExceptionType = 'STOCKOUT_RISK' | 'OVERSTOCK' | 'MISSING_PARAMETER' | 'FORECAST_SPIKE' | 'SUPPLIER_DELAY'
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH'
export type ExceptionStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'

export interface ReplenishmentException {
  id: string
  type: ExceptionType
  severity: Severity
  sku: string
  locationId: string
  message: string
  status: ExceptionStatus
  createdAt: string
}

export interface ForecastPoint {
  date: string // YYYY-MM-DD
  forecast: number
  actual: number | null // null = ไม่มีข้อมูล (ต่างจาก 0 = ขายได้ศูนย์ชิ้น)
  onHand: number
}

// ---------- RBAC ----------

export type Role = 'viewer' | 'planner' | 'approver'

// permission เป็น "action" ไม่ผูกกับชื่อบทบาท (ดู INTERVIEW.md ข้อ 18)
export type Permission =
  | 'proposal:read'
  | 'proposal:edit'
  | 'proposal:submit'
  | 'proposal:approve'
  | 'proposal:reject'
  | 'parameter:read'
  | 'parameter:edit'
  | 'exception:read'
  | 'exception:act'
  | 'dashboard:read'

const READ_ONLY: Permission[] = ['proposal:read', 'parameter:read', 'exception:read', 'dashboard:read']

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  viewer: READ_ONLY,
  planner: [...READ_ONLY, 'parameter:edit', 'proposal:edit', 'proposal:submit', 'exception:act'],
  approver: [...READ_ONLY, 'proposal:approve', 'proposal:reject', 'exception:act'],
}

export interface User {
  id: string
  name: string
  role: Role
}

// ---------- API shapes (docs/API.md) ----------

export interface Paginated<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
}

export type ApiErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'TOKEN_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VERSION_CONFLICT'
  | 'INVALID_TRANSITION'
  | 'LOCKED'
  | 'RATE_LIMITED'
  | 'INTERNAL'
  | 'UNAVAILABLE'

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode
    message: string
    fields?: Record<string, string>
    requestId: string
  }
}
