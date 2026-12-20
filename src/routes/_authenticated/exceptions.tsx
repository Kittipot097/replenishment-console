import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { ExceptionsPage } from '../../features/exceptions/ExceptionsPage'
import { DEFAULT_EXCEPTION_SEARCH, exceptionSearchSchema } from '../../features/exceptions/search'

export const Route = createFileRoute('/_authenticated/exceptions')({
  validateSearch: exceptionSearchSchema,
  search: { middlewares: [stripSearchParams(DEFAULT_EXCEPTION_SEARCH)] },
  component: ExceptionsPage,
})
