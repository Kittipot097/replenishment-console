// Race Lab (สัปดาห์ 1 วัน 3 · INTERVIEW ข้อ 3)
// ช่องค้นหาเดียว ส่งให้ 3 วิธีพร้อมกัน **ไม่มี debounce** เพื่อให้ race เกิดง่าย
// เปิด mock.searchRace = คำค้นยิ่งสั้นยิ่งตอบช้า → request ของคำที่พิมพ์ก่อนจะกลับมาทีหลัง
//
//   A. useEffect + fetch แบบไม่ป้องกัน   → ผลของคำเก่าทับผลของคำใหม่ได้ (bug)
//   B. useEffect + AbortController     → แก้ด้วยมือ: cleanup ยกเลิก request เก่า และไม่ setState ถ้าถูกยกเลิก
//   C. useQuery (key มีคำค้น)           → ไม่ต้องเขียนอะไรเพิ่ม

import { Alert, Box, Chip, FormControlLabel, Paper, Stack, Switch, TextField, Typography } from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { fetchProposals, proposalListQuery } from '../../api/proposals'
import type { ProposalFilters } from '../../api/queryKeys'

const filtersFor = (term: string): ProposalFilters => ({ page: 1, pageSize: 5, ...(term && { search: term }) })

interface Shown {
  /** คำค้นที่ผลลัพธ์นี้เป็นของมันจริงๆ */
  term: string
  total: number
}

export function RaceLabPage() {
  const [term, setTerm] = useState('')
  const [race, setRace] = useState(() => localStorage.getItem('mock.searchRace') === 'true')

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h5" component="h1">
          Race Lab
        </Typography>
        <Typography variant="body2" color="text.secondary">
          พิมพ์เร็วๆ เช่น <code>SKU-0001</code> แล้วดูว่าแต่ละวิธีแสดงผลของคำไหน · เปิดแท็บ Network ดู request ที่ถูกยกเลิก (canceled)
        </Typography>
      </Box>

      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <TextField
          size="small"
          label="คำค้น (ไม่มี debounce)"
          value={term}
          onChange={(e) => setTerm(e.target.value.trim())}
          sx={{ minWidth: 280 }}
          autoComplete="off"
        />
        <FormControlLabel
          control={
            <Switch
              checked={race}
              onChange={(e) => {
                setRace(e.target.checked)
                localStorage.setItem('mock.searchRace', String(e.target.checked))
              }}
            />
          }
          label="mock.searchRace (คำสั้นตอบช้า)"
        />
      </Stack>

      {!race && <Alert severity="info">เปิดสวิตช์ด้านบนก่อน ไม่อย่างนั้น race จะเกิดยาก เพราะ latency สุ่มเท่าๆ กัน</Alert>}

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <NaiveEffect term={term} />
        <AbortableEffect term={term} />
        <WithQuery term={term} />
      </Stack>
    </Stack>
  )
}

function Column({
  title,
  code,
  term,
  shown,
  loading,
  note,
}: {
  title: string
  code: string
  term: string
  shown: Shown | null
  loading: boolean
  note?: string
}) {
  const mismatch = shown !== null && shown.term !== term
  return (
    <Paper variant="outlined" sx={{ p: 2, flex: 1 }} aria-label={title}>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      <Typography variant="caption" component="pre" sx={{ bgcolor: 'grey.100', p: 1, my: 1, whiteSpace: 'pre-wrap' }}>
        {code}
      </Typography>
      <Stack spacing={1}>
        <Typography variant="body2">
          ผลลัพธ์ที่แสดงเป็นของคำ: <code data-testid="shown-term">{shown ? `"${shown.term}"` : '—'}</code>
          {shown && ` (${shown.total.toLocaleString()} รายการ)`}
        </Typography>
        <Box>
          {loading && <Chip size="small" label="กำลังโหลด" color="info" sx={{ mr: 1 }} />}
          {/* ตัดสินเฉพาะตอนไม่ได้โหลดอยู่: ระหว่างโหลดการแสดงผลของคำก่อนหน้ายังถือว่าปกติ
              A มี bug เรื่อง loading ด้วย คือ request ใดจบก่อนก็ตั้ง loading=false ทันที ป้าย ❌ จึงโผล่ให้เห็น */}
          {shown &&
            !loading &&
            (mismatch ? (
              <Chip size="small" color="error" label="❌ ไม่ตรงกับคำล่าสุด" />
            ) : (
              <Chip size="small" color="success" label="✓ ตรงกับคำล่าสุด" />
            ))}
        </Box>
        {note && (
          <Typography variant="caption" color="text.secondary">
            {note}
          </Typography>
        )}
      </Stack>
    </Paper>
  )
}

/** A: bug · ทุก request ที่กลับมาจะ setState แม้คำนั้นจะเก่าแล้ว คนที่ "กลับมาทีหลังสุด" จึงชนะ ไม่ใช่ "คำล่าสุด" */
function NaiveEffect({ term }: { term: string }) {
  const [shown, setShown] = useState<Shown | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // ตั้งใจเขียนแบบนี้ให้เห็นปัญหา · lint จับได้ว่า setState ใน effect โดยตรงเป็น pattern ที่ควรเลี่ยง
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true)
    fetchProposals(filtersFor(term)).then((data) => {
      setShown({ term, total: data.total })
      setLoading(false)
    })
  }, [term])

  return (
    <Column
      title="A. useEffect ไม่มี cleanup"
      code={`useEffect(() => {\n  fetch(term).then(setResult)\n}, [term])`}
      term={term}
      shown={shown}
      loading={loading}
      note="request เก่ายังวิ่งต่อและ setState ทับได้"
    />
  )
}

/** B: แก้ด้วยมือ · cleanup ของ effect ทำงานก่อน effect รอบถัดไป → abort request ของคำเก่า */
function AbortableEffect({ term }: { term: string }) {
  const [shown, setShown] = useState<Shown | null>(null)
  const [aborted, setAborted] = useState(0)
  // ไม่ต้องมี state loading: คำนวณจากของที่มีอยู่ได้เลย (ผลที่แสดงยังไม่ใช่ของคำปัจจุบัน = กำลังโหลด)
  const loading = shown?.term !== term

  useEffect(() => {
    const controller = new AbortController()
    fetchProposals(filtersFor(term), controller.signal)
      .then((data) => setShown({ term, total: data.total }))
      .catch((e: unknown) => {
        // ถูก abort ไม่ใช่ error ที่ต้องแสดง แค่นับไว้ดู
        if (e instanceof DOMException && e.name === 'AbortError') setAborted((n) => n + 1)
      })
    return () => controller.abort()
  }, [term])

  return (
    <Column
      title="B. useEffect + AbortController"
      code={`useEffect(() => {\n  const c = new AbortController()\n  fetch(term, c.signal).then(setResult)\n  return () => c.abort()\n}, [term])`}
      term={term}
      shown={shown}
      loading={loading}
      note={`ยกเลิกไปแล้ว ${aborted} request · ต้องจัดการ loading / error / AbortError เอง (ยังไม่ได้จัดการ error)`}
    />
  )
}

/** C: TanStack Query · คำค้นอยู่ใน key → แต่ละคำคือคนละ query · observer ดูเฉพาะ key ปัจจุบัน ผลของ key เก่าจึงไม่มีทางแสดง */
function WithQuery({ term }: { term: string }) {
  const query = useQuery({ ...proposalListQuery(filtersFor(term)), placeholderData: keepPreviousData })
  // data ที่เป็น placeholder คือของคำก่อนหน้า · key ของ query บอกว่าผลเป็นของคำไหนจริงๆ
  const shown: Shown | null = query.data
    ? { term: query.isPlaceholderData ? '(คำก่อนหน้า)' : term, total: query.data.total }
    : null

  return (
    <Column
      title="C. useQuery"
      code={`useQuery({\n  queryKey: ['proposals', 'list', { search: term }],\n  queryFn: ({ signal }) => fetch(term, signal),\n})`}
      term={term}
      shown={shown}
      loading={query.isFetching}
      note="ไม่มีโค้ดกัน race เลย · ระหว่างรอแสดงผลของคำก่อนหน้าแบบมีป้ายบอก (keepPreviousData)"
    />
  )
}
