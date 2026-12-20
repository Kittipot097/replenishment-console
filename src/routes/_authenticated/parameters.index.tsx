import { createFileRoute } from '@tanstack/react-router'
import { ParameterLookupPage } from '../../features/parameters/ParameterLookupPage'

export const Route = createFileRoute('/_authenticated/parameters/')({
  component: ParameterLookupPage,
})
