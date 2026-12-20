import { createFileRoute } from '@tanstack/react-router'
import { RaceLabPage } from '../../features/race-lab/RaceLabPage'

export const Route = createFileRoute('/_authenticated/race-lab')({
  component: RaceLabPage,
})
