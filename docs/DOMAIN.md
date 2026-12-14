# Domain: การเติมสต๊อก (Replenishment)

ไฟล์นี้เป็นโมเดลข้อมูลแบบย่อ ใช้สร้าง mock data และทำให้หน้าจอมีเหตุผลทางธุรกิจรองรับ ไม่ได้เลียนแบบระบบของบริษัทใด

## ภาพรวม flow

```
ตั้งค่าพารามิเตอร์ (Planner)
        │
        ▼
ระบบคำนวณ Order Proposal ทุกคืน  ──►  เจอความผิดปกติ ──► Exception
        │
        ▼
Planner ตรวจ/แก้จำนวน ──► Approver อนุมัติ/ปฏิเสธ ──► ส่งเป็นใบสั่งซื้อ
```

## Entities

### Product (SKU)

| field        | type                                        | หมายเหตุ                   |
| ------------ | ------------------------------------------- | ------------------------- |
| `sku`        | string                                      | เช่น `SKU-000123`          |
| `name`       | string                                      |                           |
| `category`   | `"FRESH" \| "DRY" \| "FROZEN" \| "NONFOOD"` |                           |
| `unit`       | `"EA" \| "CASE" \| "KG"`                    |                           |
| `caseSize`   | number                                      | ต้องสั่งเป็นจำนวนเต็มเท่าของค่านี้ |
| `supplierId` | string                                      |                           |

### Location

| field            | type              | หมายเหตุ            |
| ---------------- | ----------------- | ------------------ |
| `id`             | string            |                    |
| `type`           | `"STORE" \| "DC"` | DC = ศูนย์กระจายสินค้า |
| `name`, `region` | string            |                    |

### ReplenishmentParameter (หนึ่งรายการต่อ SKU × Location)

| field                               | type                  | กฎ                                                                    |
| ----------------------------------- | --------------------- | --------------------------------------------------------------------- |
| `minStock`                          | number                | ≥ 0                                                                   |
| `reorderPoint`                      | number                | `minStock ≤ reorderPoint ≤ maxStock`                                  |
| `maxStock`                          | number                | > 0                                                                   |
| `leadTimeDays`                      | number                | 1–60                                                                  |
| `safetyStockDays`                   | number                | 0–30                                                                  |
| `reviewCycle`                       | `"DAILY" \| "WEEKLY"` |                                                                       |
| `updatedBy`, `updatedAt`, `version` |                       | ใช้ `version` ทำ optimistic concurrency: ถ้าค่าไม่ตรงกับในระบบ API ตอบ 409 |

### OrderProposal

| field               | type                                                        | หมายเหตุ                                                            |
| ------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| `id`                | string                                                      |                                                                    |
| `sku`, `locationId` | string                                                      |                                                                    |
| `onHand`, `onOrder` | number                                                      | สต๊อกที่มีอยู่ และของที่สั่งแล้วแต่ยังไม่มาถึง                                    |
| `forecastDaily`     | number                                                      | ยอดขายคาดการณ์ต่อวัน                                                  |
| `suggestedQty`      | number                                                      | ระบบคำนวณ (ดูสูตรด้านล่าง)                                             |
| `finalQty`          | number \| null                                              | ค่าที่ Planner แก้เอง                                                  |
| `status`            | `"DRAFT" \| "PENDING_APPROVAL" \| "APPROVED" \| "REJECTED"` |                                                                    |
| `reason`            | string \| null                                              | บังคับกรอกเมื่อ reject หรือเมื่อ `finalQty` ต่างจาก `suggestedQty` เกิน 30% |
| `createdAt`         | ISO date                                                    |                                                                    |

**สูตรคำนวณ (ไว้สร้าง mock):**

```
targetStock  = forecastDaily × (leadTimeDays + safetyStockDays)
suggestedQty = max(0, targetStock − onHand − onOrder)
               ปัดขึ้นให้เป็นจำนวนเต็มเท่าของ caseSize แล้วไม่ให้เกิน maxStock − onHand
```

**การเปลี่ยนสถานะ:**

```
DRAFT ──submit──► PENDING_APPROVAL ──approve──► APPROVED
                         │
                         └──reject (ต้องมี reason)──► REJECTED ──edit──► DRAFT
```

### Exception

| field               | type                                                                                            | หมายเหตุ |
| ------------------- | ----------------------------------------------------------------------------------------------- | ------- |
| `id`                | string                                                                                          |         |
| `type`              | `"STOCKOUT_RISK" \| "OVERSTOCK" \| "MISSING_PARAMETER" \| "FORECAST_SPIKE" \| "SUPPLIER_DELAY"` |         |
| `severity`          | `"LOW" \| "MEDIUM" \| "HIGH"`                                                                   |         |
| `sku`, `locationId` | string                                                                                          |         |
| `message`           | string                                                                                          |         |
| `status`            | `"OPEN" \| "ACKNOWLEDGED" \| "RESOLVED"`                                                        |         |
| `createdAt`         | ISO date                                                                                        |         |

## บทบาท (RBAC)

| สิทธิ์                                | viewer | planner | approver |
| ---------------------------------- | :----: | :-----: | :------: |
| ดู proposal / exception / dashboard |   ✅   |   ✅    |    ✅    |
| แก้ parameter                       |        |   ✅    |          |
| แก้ `finalQty` และ submit           |        |   ✅    |          |
| approve / reject                   |        |         |    ✅    |
| acknowledge / resolve exception    |        |   ✅    |    ✅    |

## ขนาดข้อมูลสำหรับ mock

- สินค้า 5,000 SKU · สาขา 50 + DC 3
- parameter ประมาณ 20,000 รายการ (ไม่ใช่ทุก SKU จะมีครบทุกสาขา และส่วนที่ขาดเป็นที่มาของ exception `MISSING_PARAMETER`)
- proposal 20,000 รายการ · exception 50,000 รายการ (ไว้ทดสอบ virtualization)
- ประวัติ forecast เทียบยอดขายจริง ย้อนหลัง 90 วัน สำหรับกราฟ
