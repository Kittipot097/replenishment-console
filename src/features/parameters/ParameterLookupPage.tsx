// สัปดาห์ 2 วัน 4: เลือกคู่ SKU × สาขาที่จะแก้ (/parameters)
// ฟอร์มเล็กๆ ตัวที่สองของวัน: ใช้ React Hook Form + Zod เหมือนกัน แต่ส่งผลไปที่ URL แทน API

import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Link as MuiLink, List, ListItem, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { createLink, useNavigate } from '@tanstack/react-router'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { locationListQuery } from '../../api/locations'
import { parameterSamplesQuery } from '../../api/parameters'

const RouterLink = createLink(MuiLink)

const lookupSchema = z.object({
  // พิมพ์ตัวเล็กได้ ("sku-000123") · แปลงเป็นตัวใหญ่ก่อนตรวจรูปแบบ
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^SKU-\d{6}$/, 'รูปแบบ SKU-000123'),
  locationId: z.string().min(1, 'เลือกสาขา'),
})
type LookupInput = z.input<typeof lookupSchema>
type LookupOutput = z.output<typeof lookupSchema>

export function ParameterLookupPage() {
  const navigate = useNavigate()
  const locations = useQuery(locationListQuery())
  const { register, handleSubmit, control, formState } = useForm<LookupInput, unknown, LookupOutput>({
    resolver: zodResolver(lookupSchema),
    defaultValues: { sku: '', locationId: '' },
  })
  // ref → inputRef: ref ของ TextField คือ div ครอบ · ให้ RHF ถือ <input> ตรงๆ
  // (ส่ง ref ก็ยัง focus ได้ เพราะ RHF หา input ตัวแรกใน div ให้เอง แต่พึ่งพฤติกรรมนั้นโดยไม่รู้ตัว ดู notes W2D4)
  const { ref: skuRef, ...skuField } = register('sku')

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Replenishment parameters
      </Typography>
      <Paper variant="outlined" sx={{ p: 2, maxWidth: 640 }}>
        <Stack
          component="form"
          aria-label="เลือก SKU และสาขา"
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          noValidate
          onSubmit={handleSubmit((v) =>
            navigate({ to: '/parameters/$sku/$locationId', params: { sku: v.sku, locationId: v.locationId } }),
          )}
        >
          <TextField
            {...skuField}
            inputRef={skuRef}
            label="SKU"
            size="small"
            error={Boolean(formState.errors.sku)}
            helperText={formState.errors.sku?.message ?? ' '}
            autoComplete="off"
          />
          <Controller
            control={control}
            name="locationId"
            render={({ field, fieldState }) => (
              <TextField
                select
                size="small"
                label="สาขา"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={Boolean(fieldState.error)}
                helperText={fieldState.error?.message ?? (locations.isError ? 'โหลดรายชื่อสาขาไม่ได้' : ' ')}
                sx={{ minWidth: 220 }}
              >
                {(locations.data ?? []).map((l) => (
                  <MenuItem key={l.id} value={l.id}>
                    {l.id} · {l.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />
          <div>
            <Button type="submit" variant="contained">
              เปิด
            </Button>
          </div>
        </Stack>
      </Paper>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <Samples title="มี parameter แล้ว (ตัวอย่าง)" missing={false} />
        <Samples title="ยังไม่มี parameter (สร้างใหม่)" missing />
      </Stack>
    </Stack>
  )
}

function Samples({ title, missing }: { title: string; missing: boolean }) {
  const query = useQuery(parameterSamplesQuery(missing))
  return (
    <Paper variant="outlined" sx={{ p: 2, minWidth: 280 }}>
      <Typography variant="subtitle2" component="h2">
        {title}
      </Typography>
      {query.isError && <Typography color="error">โหลดตัวอย่างไม่ได้</Typography>}
      <List dense aria-label={title}>
        {(query.data?.items ?? []).map((p) => (
          <ListItem key={`${p.sku}|${p.locationId}`} disableGutters>
            <RouterLink to="/parameters/$sku/$locationId" params={{ sku: p.sku, locationId: p.locationId }}>
              {p.sku} · {p.locationId}
            </RouterLink>
          </ListItem>
        ))}
      </List>
    </Paper>
  )
}
