// เมนูซ่อน/แสดงคอลัมน์ (สัปดาห์ 2 วัน 2)
// ใช้ getAllLeafColumns (ทุกคอลัมน์ รวมที่ซ่อนอยู่) ไม่ใช่ getVisibleLeafColumns ไม่อย่างนั้นซ่อนแล้วจะไม่มีทางเอากลับมา

import { Button, Checkbox, Divider, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material'
import type { Column } from '@tanstack/react-table'
import { useId, useState } from 'react'
import type { OrderProposal } from '../../domain/types'
import type { proposalTableFeatures } from './proposalColumns'

interface Props {
  columns: Column<typeof proposalTableFeatures, OrderProposal, unknown>[]
  onReset: () => void
}

export function ColumnMenu({ columns, onReset }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const menuId = useId()
  const hideable = columns.filter((c) => c.getCanHide())
  const hiddenCount = hideable.filter((c) => !c.getIsVisible()).length

  return (
    <>
      <Button
        size="small"
        aria-haspopup="menu"
        aria-controls={anchor ? menuId : undefined}
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        คอลัมน์{hiddenCount > 0 && ` (ซ่อน ${hiddenCount})`}
      </Button>
      <Menu id={menuId} anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        {hideable.map((column) => {
          const label = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id
          // ซ่อนคอลัมน์ที่กำลังเรียงหรือกรองอยู่ได้ แต่ต้องบอก: หัวคอลัมน์ที่บอกว่า "เรียงอยู่" จะหายไปจากจอ
          const note = column.getIsSorted() ? 'เรียงอยู่' : column.getIsFiltered() ? 'กรองอยู่' : undefined
          return (
            // role="menuitemcheckbox" + aria-checked: screen reader อ่านว่า "สินค้า, เลือกอยู่" · เมนูไม่ปิดหลังคลิก (ปรับหลายคอลัมน์ได้)
            <MenuItem
              key={column.id}
              role="menuitemcheckbox"
              aria-checked={column.getIsVisible()}
              onClick={() => column.toggleVisibility()}
              dense
            >
              <ListItemIcon>
                {/* ช่องติ๊กเป็นภาพอย่างเดียว · สถานะจริงอยู่ที่ aria-checked ของ MenuItem */}
                <Checkbox
                  size="small"
                  edge="start"
                  checked={column.getIsVisible()}
                  tabIndex={-1}
                  disableRipple
                  slotProps={{ input: { 'aria-hidden': true } }}
                />
              </ListItemIcon>
              <ListItemText primary={label} secondary={note} />
            </MenuItem>
          )
        })}
        <Divider />
        <MenuItem
          dense
          onClick={() => {
            onReset()
            setAnchor(null)
          }}
        >
          คืนค่าเริ่มต้น (แสดงทุกคอลัมน์และความกว้างเดิม)
        </MenuItem>
      </Menu>
    </>
  )
}
