import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { ExceptionsPage } from '../features/exceptions/ExceptionsPage'
import { DEFAULT_EXCEPTION_SEARCH, exceptionSearchSchema } from '../features/exceptions/search'
import { LoginPanel } from '../features/session/LoginPanel'
import { useSessionUser } from '../features/session/session'

export const Route = createFileRoute('/exceptions')({
  validateSearch: exceptionSearchSchema,
  search: { middlewares: [stripSearchParams(DEFAULT_EXCEPTION_SEARCH)] },
  component: ExceptionsRoute,
})

function ExceptionsRoute() {
  const user = useSessionUser()
  return user ? <ExceptionsPage /> : <LoginPanel />
}
