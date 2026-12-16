import { createFileRoute } from '@tanstack/react-router'
import { ParameterEditPage } from '../features/parameters/ParameterEditPage'
import { LoginPanel } from '../features/session/LoginPanel'
import { useSessionUser } from '../features/session/session'

export const Route = createFileRoute('/parameters/$sku/$locationId')({
  component: ParameterRoute,
})

function ParameterRoute() {
  const user = useSessionUser()
  return user ? <ParameterEditPage /> : <LoginPanel />
}
