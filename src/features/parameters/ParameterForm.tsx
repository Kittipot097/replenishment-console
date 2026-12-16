// สัปดาห์ 2 วัน 4: ฟอร์มแก้ replenishment parameter ด้วย React Hook Form + Zod
//
// state ของฟอร์มอยู่ที่ไหน
//   ค่าที่กำลังพิมพ์ / ช่องไหนแตะแล้ว / error   → React Hook Form (ไม่ใช่ useState ทีละช่อง: พิมพ์แล้วไม่ render ทั้งฟอร์ม)
//   ค่าในระบบตอนนี้ (latest)                   → TanStack Query · refetch ได้ระหว่างที่ผู้ใช้แก้อยู่
//   เวอร์ชันที่ผู้ใช้เริ่มแก้ (base)                → useState ของฟอร์ม · ส่งไปกับ PUT ให้เซิร์ฟเวอร์ตรวจว่ามีใครแก้ก่อนไหม
// latest กับ base แยกกันโดยตั้งใจ: ถ้าเอาค่าจาก query มาเขียนทับฟอร์มทุกครั้งที่ refetch สิ่งที่ผู้ใช้พิมพ์ค้างไว้จะหายเงียบๆ

import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import { useState } from 'react'
import { Controller, useForm, type FieldPath, type RegisterOptions } from 'react-hook-form'
import { isApiError } from '../../api/client'
import { parameterQuery, saveParameter } from '../../api/parameters'
import { describeError } from '../../components/describeError'
import type { ReplenishmentParameter } from '../../domain/types'
import {
  PARAMETER_LABEL,
  parameterSchema,
  REVIEW_CYCLE_LABEL,
  toFormValues,
  type ParameterFormInput,
  type ParameterFormOutput,
} from './parameterSchema'

type FieldName = FieldPath<ParameterFormInput>
const FIELDS = Object.keys(PARAMETER_LABEL) as FieldName[]
const isField = (name: string): name is FieldName => (FIELDS as string[]).includes(name)

const DATE_TIME = new Intl.DateTimeFormat('th-TH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Bangkok',
})

export interface ParameterFormProps {
  sku: string
  locationId: string
  /** ค่าในระบบตอนเปิดฟอร์ม (null = ยังไม่มี parameter → สร้างใหม่) · อ่านครั้งเดียวตอน mount */
  initial: ReplenishmentParameter | null
  /** ค่าในระบบล่าสุดจาก query · ใช้ตรวจว่ามีคนแก้ไปก่อนระหว่างที่เรากำลังแก้ */
  latest: ReplenishmentParameter | null
  canEdit: boolean
}

export function ParameterForm({ sku, locationId, initial, latest, canEdit }: ParameterFormProps) {
  const queryClient = useQueryClient()
  const [base, setBase] = useState(initial)
  const [savedVersion, setSavedVersion] = useState<number | null>(null)

  // type 3 ตัว: ค่าในช่อง (string) · context · ค่าหลังผ่าน schema (number) → handleSubmit ได้ค่าที่แปลงแล้ว
  const form = useForm<ParameterFormInput, unknown, ParameterFormOutput>({
    resolver: zodResolver(parameterSchema),
    defaultValues: toFormValues(initial),
    // ตรวจครั้งแรกตอนออกจากช่อง (ไม่เตือนระหว่างที่ยังพิมพ์ไม่เสร็จ) · หลังจากนั้นตรวจทุกครั้งที่พิมพ์ (เห็นทันทีว่าแก้ถูกแล้ว)
    mode: 'onTouched',
    disabled: !canEdit,
  })
  const {
    register,
    handleSubmit,
    reset,
    setError,
    getValues,
    control,
    formState: { errors, isDirty, isSubmitting },
  } = form

  const save = useMutation({
    mutationFn: (values: ParameterFormOutput) => saveParameter(sku, locationId, values, base?.version ?? 0),
    onSuccess: (saved) => {
      // เซิร์ฟเวอร์ตอบค่าที่บันทึกแล้วมา → ใส่ cache เลย ไม่ต้องโหลดใหม่
      queryClient.setQueryData(parameterQuery(sku, locationId).queryKey, saved)
      setBase(saved)
      setSavedVersion(saved.version)
      // ค่าที่บันทึกแล้วกลายเป็นค่าเริ่มต้นใหม่ → isDirty = false (ปิดคำเตือนตอนออกจากหน้า)
      reset(toFormValues(saved))
    },
  })

  /**
   * error จากเซิร์ฟเวอร์ → แสดงที่ช่องที่ผิด (เกณฑ์ของ PLAN วันนี้)
   * - 400 + fields: ใส่ทีละช่อง · ช่องแรก focus ให้ · error แบบนี้หายเองเมื่อผู้ใช้แก้ช่องนั้น (resolver ตรวจใหม่แล้วทับ)
   * - fields ที่ไม่ใช่ช่องในฟอร์ม (เช่น version) หรือ error อื่น → ข้อความรวมด้านบน (root)
   * - 409: มีคนบันทึกก่อน → โหลดค่าล่าสุด แล้วให้ผู้ใช้เลือก (ConflictPanel) ไม่บันทึกทับเอง
   */
  async function applyServerError(error: unknown) {
    if (isApiError(error) && error.status === 409) {
      await queryClient.invalidateQueries({ queryKey: parameterQuery(sku, locationId).queryKey })
      return
    }
    if (isApiError(error) && error.code === 'VALIDATION_FAILED' && error.fields) {
      let focused = false
      const others: string[] = []
      // เรียงตามลำดับช่องบนจอ ไม่ใช่ลำดับ key ที่เซิร์ฟเวอร์ส่งมา → focus ช่องบนสุดที่ผิด
      // (เหมือน handleSubmit ของ RHF ที่ focus ช่องแรกตามลำดับที่ register)
      const rank = (name: string) => (isField(name) ? FIELDS.indexOf(name) : FIELDS.length)
      const entries = Object.entries(error.fields).sort(([a], [b]) => rank(a) - rank(b))
      for (const [name, message] of entries) {
        if (isField(name)) {
          setError(name, { type: 'server', message }, { shouldFocus: !focused })
          focused = true
        } else {
          others.push(`${name}: ${message}`)
        }
      }
      setError('root.server', {
        type: 'server',
        message: ['เซิร์ฟเวอร์ไม่รับค่านี้ ดูข้อความใต้ช่องที่ผิด', ...others].join(' · '),
      })
      return
    }
    const d = describeError(error)
    setError('root.server', { type: 'server', message: `${d.title}: ${d.detail}` })
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
    } catch (error) {
      await applyServerError(error)
    }
  })

  // ---------- มีคนแก้ไปก่อน ----------
  const conflict = latest !== null && latest.version !== (base?.version ?? 0)

  // ---------- เตือนเมื่อจะออกจากหน้าโดยยังไม่บันทึก ----------
  // shouldBlockFn: ออกจากหน้าภายในแอป (คลิกเมนู, back) → ถามด้วย Dialog ของเราเอง (withResolver)
  // enableBeforeUnload: ปิดแท็บ / reload → เบราว์เซอร์ถามเอง (ข้อความกำหนดไม่ได้)
  // ⚠️ ออกจากระบบไม่ใช่การเปลี่ยน URL (แค่ session = null) จึงไม่ถูกถาม · ค่าที่แก้ค้างจะหาย (แบบฝึกในบันทึก)
  const blocker = useBlocker({
    shouldBlockFn: () => isDirty,
    enableBeforeUnload: isDirty,
    withResolver: true,
  })

  /**
   * props ของช่องตัวเลข · ref ของ RHF → inputRef (ไม่ใช่ ref) เพราะ ref ของ TextField ชี้ไปที่ div ครอบ
   * หมายเหตุจาก mutation test: ส่ง ref ไป div ก็ยัง focus ได้ · register() เห็นว่า div ไม่มี .value
   * เลยหา input/select/textarea ตัวแรกข้างในให้เอง · ใช้ inputRef เพื่อไม่พึ่งพฤติกรรมนั้น (Controller ไม่ทำแบบนี้)
   */
  function numberField(
    name: Exclude<FieldName, 'reviewCycle'>,
    options: RegisterOptions<ParameterFormInput> = {},
    hint = '',
  ) {
    const { ref, ...field } = register(name, options)
    return {
      ...field,
      inputRef: ref,
      id: `param-${name}`,
      label: PARAMETER_LABEL[name],
      error: Boolean(errors[name]),
      helperText: errors[name]?.message ?? hint,
      autoComplete: 'off',
      slotProps: { htmlInput: { inputMode: 'numeric' as const } },
      fullWidth: true,
    }
  }

  const rootError = errors.root?.server?.message

  return (
    <Box component="form" onSubmit={onSubmit} noValidate aria-label="แก้ replenishment parameter">
      <Stack spacing={2}>
        <Typography variant="body2" color="text.secondary">
          {base
            ? `เวอร์ชัน ${base.version} · แก้ล่าสุดโดย ${base.updatedBy} เมื่อ ${DATE_TIME.format(new Date(base.updatedAt))}`
            : 'ยังไม่มี parameter ของคู่นี้ · บันทึกแล้วจะสร้างใหม่'}
        </Typography>

        {!canEdit && <Alert severity="info">ดูได้อย่างเดียว · แก้ parameter ได้เฉพาะ planner</Alert>}

        {conflict && latest && (
          <ConflictPanel
            latest={latest}
            mine={getValues()}
            onUseLatest={() => {
              setBase(latest)
              reset(toFormValues(latest))
            }}
            onKeepMine={() => {
              // ค่าที่ผู้ใช้พิมพ์อยู่ยังอยู่ · แต่ "ค่าเริ่มต้น" และเวอร์ชันเป็นของล่าสุด → บันทึกครั้งหน้าทับได้โดยรู้ตัว
              setBase(latest)
              reset(toFormValues(latest), { keepValues: true })
            }}
          />
        )}

        {rootError && (
          <Alert severity="error" role="alert">
            {rootError}
          </Alert>
        )}
        {savedVersion !== null && !isDirty && (
          <Alert severity="success" role="status">
            บันทึกแล้ว (เวอร์ชัน {savedVersion})
          </Alert>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
          {/* deps: กฎข้ามฟิลด์ → แก้ช่องหนึ่งแล้วต้องตรวจอีกช่องด้วย
              ไม่ใส่: ใส่ min 60 แล้ว error ที่ reorderPoint ขึ้น · ลด min กลับเป็น 10 แต่ error ที่ reorderPoint ยังค้าง
              (resolver ตรวจทั้ง schema แต่ RHF อัปเดต error เฉพาะช่องที่กำลังตรวจ) */}
          <TextField {...numberField('minStock', { deps: ['reorderPoint'] })} />
          <TextField {...numberField('reorderPoint', { deps: ['maxStock'] }, 'ระหว่างสต๊อกขั้นต่ำกับสต๊อกสูงสุด')} />
          <TextField {...numberField('maxStock')} />
          <TextField {...numberField('leadTimeDays', {}, '1–60 วัน')} />
          <TextField {...numberField('safetyStockDays', {}, '0–30 วัน')} />
          <Controller
            control={control}
            name="reviewCycle"
            render={({ field, fieldState }) => (
              <FormControl error={Boolean(fieldState.error)} disabled={field.disabled}>
                <FormLabel id="param-reviewCycle-label">{PARAMETER_LABEL.reviewCycle}</FormLabel>
                <RadioGroup
                  row
                  aria-labelledby="param-reviewCycle-label"
                  name={field.name}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  onBlur={field.onBlur}
                >
                  {(['DAILY', 'WEEKLY'] as const).map((c) => (
                    <FormControlLabel
                      key={c}
                      value={c}
                      // MUI 9: Radio ไม่มี inputRef แล้ว ส่ง ref ผ่าน slotProps.input · ref ที่ปุ่มแรก = RHF focus ช่องนี้ได้เมื่อผิด
                      control={<Radio slotProps={{ input: { ref: c === 'DAILY' ? field.ref : undefined } }} />}
                      label={REVIEW_CYCLE_LABEL[c]}
                    />
                  ))}
                </RadioGroup>
                {fieldState.error && <FormHelperText>{fieldState.error.message}</FormHelperText>}
              </FormControl>
            )}
          />
        </Box>

        {canEdit && (
          <Stack direction="row" spacing={1}>
            <Button
              type="submit"
              variant="contained"
              // ปิดเมื่อ: ยังไม่ได้แก้ · กำลังบันทึก (กันกดซ้ำ) · มีคนแก้ก่อนและยังไม่ได้เลือกว่าจะทำอย่างไร (บันทึกไปก็ได้ 409)
              disabled={!isDirty || isSubmitting || conflict}
            >
              {isSubmitting ? 'กำลังบันทึก…' : base ? 'บันทึก' : 'สร้าง parameter'}
            </Button>
            <Button type="button" disabled={!isDirty || isSubmitting} onClick={() => reset()}>
              ยกเลิกการแก้
            </Button>
            {import.meta.env.DEV && (
              // ไว้ทดลองเท่านั้น: ส่งค่าที่ผิดไปให้เซิร์ฟเวอร์ตรวจเอง เพื่อดู error จากเซิร์ฟเวอร์ลงที่ช่อง
              <Button
                type="button"
                color="warning"
                sx={{ ml: 'auto' }}
                onClick={() => {
                  const v = getValues()
                  const raw = Object.fromEntries(
                    Object.entries(v).map(([k, x]) => [k, k === 'reviewCycle' ? x : Number(x.replaceAll(',', ''))]),
                  ) as ParameterFormOutput
                  save.mutateAsync(raw).catch(applyServerError)
                }}
              >
                ส่งโดยไม่ตรวจ (ทดลอง)
              </Button>
            )}
          </Stack>
        )}
      </Stack>

      <Dialog open={blocker.status === 'blocked'} onClose={() => blocker.reset?.()}>
        <DialogTitle>ออกจากหน้านี้โดยไม่บันทึก?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ค่าที่แก้ไว้ใน {sku} · {locationId} ยังไม่ได้บันทึก ถ้าออกตอนนี้จะหายทั้งหมด
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          {/* ปุ่มที่ปลอดภัยได้ focus ก่อน: กด Enter โดยไม่ตั้งใจแล้วไม่เสียงาน */}
          <Button autoFocus onClick={() => blocker.reset?.()}>
            อยู่ต่อ
          </Button>
          <Button color="error" onClick={() => blocker.proceed?.()}>
            ออกโดยไม่บันทึก
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

/** มีคนบันทึกไปก่อน: แสดงเฉพาะช่องที่ต่างจากที่ผู้ใช้กรอก แล้วให้เลือกเอง (ไม่ตัดสินใจแทน) */
function ConflictPanel({
  latest,
  mine,
  onUseLatest,
  onKeepMine,
}: {
  latest: ReplenishmentParameter
  mine: ParameterFormInput
  onUseLatest: () => void
  onKeepMine: () => void
}) {
  const theirs = toFormValues(latest)
  const diffs = FIELDS.filter((f) => theirs[f] !== mine[f].replaceAll(',', '').trim())
  return (
    <Alert severity="warning" role="alert">
      <AlertTitle>
        มีคนบันทึก parameter นี้ไปก่อนแล้ว (เวอร์ชัน {latest.version} โดย {latest.updatedBy})
      </AlertTitle>
      {diffs.length === 0 ? (
        <Typography variant="body2">ค่าในระบบตรงกับที่คุณกรอกทุกช่อง</Typography>
      ) : (
        <Table size="small" aria-label="ค่าที่ต่างกัน">
          <TableHead>
            <TableRow>
              <TableCell>ช่อง</TableCell>
              <TableCell>ในระบบตอนนี้</TableCell>
              <TableCell>ที่คุณกรอก</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {diffs.map((f) => (
              <TableRow key={f}>
                <TableCell>{PARAMETER_LABEL[f]}</TableCell>
                <TableCell>{theirs[f]}</TableCell>
                <TableCell>{mine[f]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
        <Button size="small" variant="outlined" onClick={onUseLatest}>
          ใช้ค่าในระบบ (ทิ้งที่ฉันแก้)
        </Button>
        <Button size="small" onClick={onKeepMine}>
          เก็บค่าของฉันไว้ แล้วบันทึกทับ
        </Button>
      </Stack>
    </Alert>
  )
}
