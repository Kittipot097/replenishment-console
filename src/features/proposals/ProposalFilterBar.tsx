import {
  Button,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  type SelectChangeEvent,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { locationListQuery } from '../../api/locations'
import { SearchBox } from '../../components/SearchBox'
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
  onChange: (patch: Partial<ProposalSearch>, options?: { replace?: boolean }) => void
  onReset: () => void
}

export function ProposalFilterBar({ value, onChange, onReset }: Props) {
  const locations = useQuery(locationListQuery())

  return (
    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
      <SearchBox
        label="ค้นหา SKU หรือชื่อสินค้า"
        value={value.search}
        // ครั้งแรกของรอบการพิมพ์ใช้ push: กด back แล้วกลับไปสภาพก่อนเริ่มค้นหา (รวมถึงหน้าที่อยู่ก่อนหน้า)
        // ครั้งต่อๆ ไปใช้ replace: ไม่สร้างประวัติทีละตัวอักษร (ไม่อย่างนั้นต้องกด back เป็นสิบครั้ง)
        onCommit={(search, reason) => onChange({ search }, { replace: reason === 'typing' })}
      />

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
