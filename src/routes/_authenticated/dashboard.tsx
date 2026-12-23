import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { DashboardPage } from '../../features/dashboard/DashboardPage'
import { DEFAULT_DASHBOARD_SEARCH, dashboardSearchSchema } from '../../features/dashboard/search'

export const Route = createFileRoute('/_authenticated/dashboard')({
  validateSearch: dashboardSearchSchema,
  search: { middlewares: [stripSearchParams(DEFAULT_DASHBOARD_SEARCH)] },
  component: DashboardPage,
})
