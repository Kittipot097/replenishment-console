import { authHandlers } from './auth'
import { dashboardHandlers } from './dashboard'
import { exceptionHandlers } from './exceptions'
import { parameterHandlers } from './parameters'
import { proposalHandlers } from './proposals'

export const handlers = [
  ...authHandlers,
  ...proposalHandlers,
  ...parameterHandlers,
  ...exceptionHandlers,
  ...dashboardHandlers,
]
