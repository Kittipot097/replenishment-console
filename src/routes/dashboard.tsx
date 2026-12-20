import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { DEFAULT_DASHBOARD_SEARCH, dashboardSearchSchema } from '../features/dashboard/search'
import { LoginPanel } from '../features/session/LoginPanel'
import { useSessionUser } from '../features/session/session'

export const Route = createFileRoute('/dashboard')({
  validateSearch: dashboardSearchSchema,
  search: { middlewares: [stripSearchParams(DEFAULT_DASHBOARD_SEARCH)] },
  component: DashboardRoute,
})

function DashboardRoute() {
  const user = useSessionUser()
  return user ? <DashboardPage /> : <LoginPanel />
}
