import { Button, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { SearchBox } from '../../components/SearchBox'
import type { ExceptionStatus, ExceptionType, Severity } from '../../domain/types'
import {
  EXCEPTION_STATUS_LABEL,
  EXCEPTION_STATUSES,
  EXCEPTION_TYPES,
  hasActiveExceptionFilters,
  SEVERITIES,
  SEVERITY_LABEL,
  TYPE_LABEL,
  type ExceptionSearch,
} from './search'

interface Props {
  value: ExceptionSearch
  onChange: (patch: Partial<ExceptionSearch>, options?: { replace?: boolean }) => void
  onReset: () => void
}

export function ExceptionFilterBar({ value, onChange, onReset }: Props) {
  return (
    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
      <SearchBox
        label="ค้นหา SKU หรือรายละเอียด"
        value={value.search}
        // ไม่มี request แล้ว แต่ยัง debounce: ทุกตัวอักษร = กรอง 50,000 แถวใหม่ (วัดใน notes วันนี้)
        onCommit={(search, reason) => onChange({ search }, { replace: reason === 'typing' })}
      />

      <ToggleButtonGroup
        size="small"
        value={value.severity}
        onChange={(_, severity: Severity[]) => onChange({ severity })}
        aria-label="กรองตามความรุนแรง"
      >
        {SEVERITIES.map((s) => (
          <ToggleButton key={s} value={s}>
            {SEVERITY_LABEL[s]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <ToggleButtonGroup
        size="small"
        value={value.status}
        onChange={(_, status: ExceptionStatus[]) => onChange({ status })}
        aria-label="กรองตามสถานะ"
      >
        {EXCEPTION_STATUSES.map((s) => (
          <ToggleButton key={s} value={s}>
            {EXCEPTION_STATUS_LABEL[s]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <TextField
        select
        size="small"
        label="ประเภท"
        value={value.type}
        onChange={(e) => {
          // Select แบบ multiple ส่งค่าเป็น array (ถ้า autofill ของเบราว์เซอร์ใส่มาอาจเป็น string คั่นด้วย ,)
          const v = e.target.value as unknown as ExceptionType[] | string
          onChange({ type: (typeof v === 'string' ? v.split(',') : v) as ExceptionType[] })
        }}
        slotProps={{
          select: {
            multiple: true,
            renderValue: (selected) =>
              (selected as ExceptionType[]).length === 0
                ? 'ทุกประเภท'
                : (selected as ExceptionType[]).map((t) => TYPE_LABEL[t]).join(', '),
            displayEmpty: true,
          },
          inputLabel: { shrink: true },
        }}
        sx={{ minWidth: 220, maxWidth: 320 }}
      >
        {EXCEPTION_TYPES.map((t) => (
          <MenuItem key={t} value={t}>
            {TYPE_LABEL[t]}
          </MenuItem>
        ))}
      </TextField>

      <Button onClick={onReset} disabled={!hasActiveExceptionFilters(value)}>
        ล้างตัวกรอง
      </Button>
    </Stack>
  )
}
