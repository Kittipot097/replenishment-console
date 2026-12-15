import { createFileRoute } from '@tanstack/react-router'
import { RaceLabPage } from '../features/race-lab/RaceLabPage'
import { LoginPanel } from '../features/session/LoginPanel'
import { useSessionUser } from '../features/session/session'

export const Route = createFileRoute('/race-lab')({
  component: RaceLabRoute,
})

function RaceLabRoute() {
  const user = useSessionUser()
  return user ? <RaceLabPage /> : <LoginPanel />
}
