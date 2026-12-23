import { authHandlers } from './auth'
import { dashboardHandlers } from './dashboard'
import { exceptionHandlers } from './exceptions'
import { locationHandlers } from './locations'
import { parameterHandlers } from './parameters'
import { proposalHandlers } from './proposals'

export const handlers = [
  ...authHandlers,
  ...locationHandlers,
  ...proposalHandlers,
  ...parameterHandlers,
  ...exceptionHandlers,
  ...dashboardHandlers,
]
