import { createFileRoute } from '@tanstack/react-router'
import { ParameterLookupPage } from '../features/parameters/ParameterLookupPage'
import { LoginPanel } from '../features/session/LoginPanel'
import { useSessionUser } from '../features/session/session'

export const Route = createFileRoute('/parameters/')({
  component: ParametersRoute,
})

function ParametersRoute() {
  const user = useSessionUser()
  return user ? <ParameterLookupPage /> : <LoginPanel />
}
