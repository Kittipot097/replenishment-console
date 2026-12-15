import {
  Button,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  type SelectChangeEvent,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { locationListQuery } from '../../api/locations'
import type { ProposalStatus } from '../../domain/types'
import { hasActiveFilters, PROPOSAL_STATUSES, type ProposalSearch } from './search'

const STATUS_LABEL: Record<ProposalStatus, string> = {
  DRAFT: 'ร่าง',
  PENDING_APPROVAL: 'รออนุมัติ',
  APPROVED: 'อนุมัติแล้ว',
  REJECTED: 'ถูกปฏิเสธ',
}

interface Props {
  value: ProposalSearch
  onChange: (patch: Partial<ProposalSearch>) => void
  onReset: () => void
}

export function ProposalFilterBar({ value, onChange, onReset }: Props) {
  const locations = useQuery(locationListQuery())

  return (
    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
      {/* key = ค่าใน URL: เมื่อ URL เปลี่ยนจากภายนอก (เช่น กด back) ช่องค้นหาจะถูกสร้างใหม่พร้อมค่าใหม่
          ไม่ต้องใช้ useEffect คอย sync (ดู react.dev "You Might Not Need an Effect" หัวข้อ resetting state with a key) */}
      <SearchBox key={value.search} initial={value.search} onSubmit={(search) => onChange({ search })} />

      <ToggleButtonGroup
        size="small"
        value={value.status}
        onChange={(_, status: ProposalStatus[]) => onChange({ status })}
        aria-label="กรองตามสถานะ"
      >
        {PROPOSAL_STATUSES.map((s) => (
          <ToggleButton key={s} value={s}>
            {STATUS_LABEL[s]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <TextField
        select
        size="small"
        label="สาขา"
        value={value.locationId}
        onChange={(e) => onChange({ locationId: (e as SelectChangeEvent<string>).target.value })}
        sx={{ minWidth: 220 }}
        disabled={locations.isPending}
        // ถ้าโหลดรายชื่อสาขาไม่ได้ ฟิลเตอร์อื่นยังต้องใช้ได้ จึงแสดงแค่ข้อความใต้ช่อง ไม่ทำให้ทั้งหน้าพัง
        helperText={locations.isError ? 'โหลดรายชื่อสาขาไม่ได้' : undefined}
        error={locations.isError}
      >
        <MenuItem value="">ทุกสาขา</MenuItem>
        {/* ค่าใน URL อาจไม่ตรงกับรายการใดเลย (ลิงก์เก่า) ต้องมีตัวเลือกนั้นไว้ ไม่อย่างนั้น MUI จะเตือน out-of-range */}
        {value.locationId && !locations.data?.some((l) => l.id === value.locationId) && (
          <MenuItem value={value.locationId}>{value.locationId}</MenuItem>
        )}
        {locations.data?.map((l) => (
          <MenuItem key={l.id} value={l.id}>
            {l.id} · {l.name}
          </MenuItem>
        ))}
      </TextField>

      {hasActiveFilters(value) && (
        <Button size="small" onClick={onReset}>
          ล้างตัวกรอง
        </Button>
      )}
    </Stack>
  )
}

/**
 * ช่องค้นหา: พิมพ์แล้วกด Enter ถึงจะค้นหา
 * วันที่ 3 จะเปลี่ยนเป็นค้นหาทันทีที่พิมพ์ + debounce 300ms + ยกเลิก request เก่า (race condition)
 */
function SearchBox({ initial, onSubmit }: { initial: string; onSubmit: (value: string) => void }) {
  const [text, setText] = useState(initial)

  function submit(e: FormEvent) {
    e.preventDefault()
    onSubmit(text.trim())
  }

  return (
    <form role="search" onSubmit={submit}>
      <TextField
        size="small"
        label="ค้นหา SKU หรือชื่อสินค้า"
        value={text}
        onChange={(e) => setText(e.target.value)}
        sx={{ minWidth: 260 }}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <Button type="submit" size="small">
                  ค้นหา
                </Button>
              </InputAdornment>
            ),
          },
        }}
      />
    </form>
  )
}
