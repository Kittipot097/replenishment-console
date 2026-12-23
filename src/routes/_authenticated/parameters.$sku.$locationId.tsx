import { createFileRoute } from '@tanstack/react-router'
import { ParameterEditPage } from '../../features/parameters/ParameterEditPage'

export const Route = createFileRoute('/_authenticated/parameters/$sku/$locationId')({
  component: ParameterEditPage,
})
