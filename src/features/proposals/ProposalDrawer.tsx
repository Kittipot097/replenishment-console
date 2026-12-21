// drawer รายละเอียด proposal (สัปดาห์ 2 วัน 5)
//
// ข้อมูลแต่ละอย่างในนี้มาจากไหน:
//   เปิดตัวไหนอยู่ (drawerId)     → client state ใน proposalWorkspace (Zustand)
//   ตัว proposal + สินค้า + ประวัติ → server state: useQuery(proposalDetailQuery(id)) ไม่ copy ลง store
//   สถานะหลังกดอนุมัติใน drawer    → useProposalDecision แก้ cache ของ detail ด้วย (updateProposalInCache)
//   ปุ่มที่แสดง                    → state machine (สถานะนี้อนุมัติ/ปฏิเสธได้ไหม) · สิทธิ์ตัดสินแค่ว่ากดได้หรือไม่
//
// สิทธิ์ (สัปดาห์ 3 วัน 4): ในตาราง ผู้ที่ไม่มีสิทธิ์ไม่เห็นคอลัมน์ปุ่มเลย (ปุ่มเทา 50 แถวเป็นแค่สิ่งรบกวน)
//   แต่ใน drawer = ที่ที่คนมาดูรายการเดียวแล้วถามว่า "จะอนุมัติตรงไหน" → แสดงปุ่มที่กดไม่ได้พร้อมบอกว่าใครกดได้
//
// focus (วัน 6):
//   เปิด  → หัวเรื่อง (h2 tabIndex=-1) · ค่าเริ่มต้นของ MUI คือกรอบ drawer ทั้งกล่อง: screen reader อ่านชื่อ dialog ได้
//          แต่กด Tab แล้วไปปุ่ม "ปิด" ซึ่งอยู่ก่อนเนื้อหา · เริ่มที่หัวเรื่อง = อ่านลงไปตามลำดับได้เลย (APG: dialog ที่เนื้อหายาว)
//   อนุมัติ/ปฏิเสธ → ปุ่มหายไป (สถานะเปลี่ยน) → focus ไปที่บรรทัดสถานะ (useFocusRescue) ไม่หล่นไป <body>
//          ผู้ใช้ได้ยิน "อนุมัติแล้ว กำลังบันทึก" = รู้ผลของสิ่งที่เพิ่งกด · Escape ยังปิดได้ทันที
//   ปิด  → หน้าเป็นคนคืน focus (disableRestoreFocus + useReturnFocus ใน ProposalsPage) เพราะแถวที่กดเปิดอาจหายไปแล้ว

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Drawer,
  Link as MuiLink,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { createLink } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { proposalDetailQuery, type ProposalDetail } from '../../api/proposals'
import { describeError } from '../../components/describeError'
import { GuardedButton } from '../../components/GuardedButton'
import { ProposalStatusChip } from './ProposalStatusChip'
import { canTransition } from '../../domain/replenishment'
import { useFocusRescue } from '../../hooks/useFocusRescue'
import { useCan } from '../session/session'
import { useDeniedReason } from '../session/useDeniedReason'
import type { RowActions } from './proposalColumns'
import { useProposalWorkspace } from './proposalWorkspace'

const RouterLink = createLink(MuiLink)
const NUMBER = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 1 })
const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const DRAWER_TITLE_ID = 'proposal-drawer-title'

interface Props {
  actions: RowActions | null
  pendingIds: ReadonlySet<string>
}

export function ProposalDrawer({ actions, pendingIds }: Props) {
  const drawerId = useProposalWorkspace((s) => s.drawerId)
  const close = useProposalWorkspace((s) => s.closeDrawer)

  // ตอนปิด drawerId เป็น null ทันที แต่ drawer ยังเลื่อนออกอีก ~200ms → จำ id ล่าสุดไว้แสดงต่อระหว่างนั้น
  // (ไม่อย่างนั้นเนื้อหาหายก่อน เห็นกล่องว่างเลื่อนออก) · ปรับ state ระหว่าง render แบบเดียวกับ useScopedSelection วัน 2
  const [shownId, setShownId] = useState(drawerId)
  if (drawerId !== null && drawerId !== shownId) setShownId(drawerId)

  return (
    <Drawer
      anchor="right"
      open={drawerId !== null}
      onClose={close}
      disableRestoreFocus
      slotProps={{
        paper: { sx: { width: { xs: '100%', sm: 440 } }, role: 'dialog', 'aria-labelledby': DRAWER_TITLE_ID },
      }}
    >
      {shownId && (
        <DrawerContent key={shownId} id={shownId} actions={actions} pending={pendingIds.has(shownId)} onClose={close} />
      )}
    </Drawer>
  )
}

function DrawerContent({
  id,
  actions,
  pending,
  onClose,
}: {
  id: string
  actions: RowActions | null
  pending: boolean
  onClose: () => void
}) {
  const query = useQuery(proposalDetailQuery(id))
  const p = query.data

  const rootRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const statusRef = useRef<HTMLDivElement>(null)

  // effect ของลูกทำก่อนของแม่: FocusTrap ของ MUI (แม่) เห็นว่า focus อยู่ใน drawer แล้ว จึงไม่ย้ายไปที่กรอบ
  useEffect(() => titleRef.current?.focus(), [])
  useFocusRescue(rootRef, () => statusRef.current ?? titleRef.current)

  return (
    <Stack ref={rootRef} spacing={2} sx={{ p: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'flex-start' }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography
            ref={titleRef}
            id={DRAWER_TITLE_ID}
            variant="h6"
            component="h2"
            tabIndex={-1}
            // ไม่ใส่เส้นขอบตอน focus: หัวเรื่องกดอะไรไม่ได้และไม่อยู่ในลำดับ Tab · มีขอบแล้วดูเหมือนปุ่ม
            sx={{ '&:focus': { outline: 'none' } }}
          >
            {p ? `${p.sku} · ${p.productName}` : id}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {id}
            {p && ` · สาขา ${p.locationId}`}
          </Typography>
        </Box>
        {/* ปุ่มข้อความ ไม่ใช่ไอคอน: โปรเจกต์ไม่มี @mui/icons-material และไม่คุ้มเพิ่มเพื่อไอคอนเดียว */}
        <Button size="small" onClick={onClose}>
          ปิด
        </Button>
      </Stack>

      {query.isPending ? (
        <Stack spacing={1} aria-busy="true">
          <Skeleton height={32} />
          <Skeleton height={120} />
          <Skeleton height={120} />
        </Stack>
      ) : !p ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => query.refetch()}>
              ลองใหม่
            </Button>
          }
        >
          โหลดรายละเอียดไม่ได้ · {describeError(query.error).title}
        </Alert>
      ) : (
        <Details p={p} actions={actions} pending={pending} statusRef={statusRef} />
      )}
    </Stack>
  )
}

function Details({
  p,
  actions,
  pending,
  statusRef,
}: {
  p: ProposalDetail
  actions: RowActions | null
  pending: boolean
  statusRef: RefObject<HTMLDivElement | null>
}) {
  // พอขายกี่วัน: (คงเหลือ + กำลังมา) / คาดการณ์ต่อวัน · คาดการณ์ 0 = หารไม่ได้ ไม่ใช่ "พอตลอดไป"
  const coverDays = p.forecastDaily > 0 ? (p.onHand + p.onOrder) / p.forecastDaily : null
  const showApprove = canTransition(p.status, 'approve')
  const showReject = canTransition(p.status, 'reject')
  const canApprove = useCan('proposal:approve')
  const canReject = useCan('proposal:reject')
  // เหตุผลเดียวของทุกปุ่มที่แสดง: "อนุมัติหรือปฏิเสธใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer"
  const reason = useDeniedReason([
    ...(showApprove ? (['proposal:approve'] as const) : []),
    ...(showReject ? (['proposal:reject'] as const) : []),
  ])
  const reasonId = useId()

  return (
    <>
      {/* tabIndex=-1: ไม่อยู่ในลำดับ Tab แต่ใช้เป็นที่วาง focus หลังปุ่มอนุมัติ/ปฏิเสธหายไป */}
      <Stack
        ref={statusRef}
        tabIndex={-1}
        direction="row"
        spacing={1}
        sx={{
          alignItems: 'center',
          alignSelf: 'flex-start',
          borderRadius: 1,
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main' },
        }}
      >
        <ProposalStatusChip status={p.status} />
        {pending && <CircularProgress size={14} aria-label={`กำลังบันทึก ${p.id}`} />}
      </Stack>

      <Facts
        label="จำนวน"
        rows={[
          ['คงเหลือ', NUMBER.format(p.onHand)],
          ['กำลังมา', NUMBER.format(p.onOrder)],
          ['คาดการณ์/วัน', NUMBER.format(p.forecastDaily)],
          ['พอขายอีก', coverDays === null ? 'ไม่มีคาดการณ์' : `${NUMBER.format(coverDays)} วัน`],
          ['ระบบแนะนำ', NUMBER.format(p.suggestedQty)],
          ['แก้เป็น', p.finalQty === null ? '—' : NUMBER.format(p.finalQty)],
          ...(p.reason ? [['เหตุผล', p.reason] as [string, string]] : []),
        ]}
      />

      {(showApprove || showReject) && (
        <Stack spacing={1}>
          <Stack direction="row" spacing={1}>
            {showApprove && (
              <GuardedButton
                allowed={canApprove}
                reasonId={reasonId}
                busy={pending}
                variant="contained"
                color="success"
                onClick={() => actions?.onApprove(p.id)}
              >
                อนุมัติ
              </GuardedButton>
            )}
            {showReject && (
              <GuardedButton
                allowed={canReject}
                reasonId={reasonId}
                busy={pending}
                color="error"
                onClick={() => actions?.onReject(p.id)}
              >
                ปฏิเสธ
              </GuardedButton>
            )}
          </Stack>
          {reason && (
            <Typography id={reasonId} variant="body2" color="text.secondary">
              {reason}
            </Typography>
          )}
        </Stack>
      )}

      <Divider />
      <Stack direction="row" sx={{ alignItems: 'baseline' }}>
        <Typography variant="subtitle2" component="h3" sx={{ flexGrow: 1 }}>
          Replenishment parameter
        </Typography>
        {/* ต่อกับหน้าแก้ของวัน 4 · ไม่มี parameter = หน้านั้นสร้างใหม่ให้ */}
        <RouterLink to="/parameters/$sku/$locationId" params={{ sku: p.sku, locationId: p.locationId }} variant="body2">
          {p.parameter ? 'แก้ parameter' : 'สร้าง parameter'}
        </RouterLink>
      </Stack>
      {p.parameter ? (
        <Facts
          label="parameter"
          rows={[
            ['สต๊อกขั้นต่ำ', NUMBER.format(p.parameter.minStock)],
            ['จุดสั่งซื้อ', NUMBER.format(p.parameter.reorderPoint)],
            ['สต๊อกสูงสุด', NUMBER.format(p.parameter.maxStock)],
            ['ระยะเวลารอของ', `${p.parameter.leadTimeDays} วัน`],
          ]}
        />
      ) : (
        <Alert severity="warning">ยังไม่มี parameter ของคู่นี้ · ระบบแนะนำจำนวนจากค่าเริ่มต้น</Alert>
      )}

      <Divider />
      <Typography variant="subtitle2" component="h3">
        ขายจริงเทียบคาดการณ์ 7 วันล่าสุด
      </Typography>
      <Table size="small" aria-label="ขายจริงเทียบคาดการณ์ 7 วันล่าสุด">
        <TableHead>
          <TableRow>
            <TableCell>วันที่</TableCell>
            <TableCell align="right">คาดการณ์</TableCell>
            <TableCell align="right">ขายจริง</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {p.history.slice(-7).map((h) => (
            <TableRow key={h.date}>
              <TableCell>{DAY.format(new Date(h.date))}</TableCell>
              <TableCell align="right">{NUMBER.format(h.forecast)}</TableCell>
              {/* null = ไม่มีข้อมูล ต่างจาก 0 = ขายไม่ได้เลย (กฎเดียวกับกราฟสัปดาห์ 3) */}
              <TableCell align="right">{h.actual === null ? 'ไม่มีข้อมูล' : NUMBER.format(h.actual)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  )
}

/** รายการ "ชื่อ: ค่า" · ใช้ <dl> ให้ screen reader รู้ว่าเป็นคู่ชื่อกับค่า */
function Facts({ label, rows }: { label: string; rows: [string, string][] }) {
  return (
    <Box
      component="dl"
      aria-label={label}
      sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5, m: 0 }}
    >
      {rows.map(([name, value]) => (
        <Box key={name} sx={{ display: 'contents' }}>
          <Typography component="dt" variant="body2" color="text.secondary">
            {name}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0 }}>
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}
