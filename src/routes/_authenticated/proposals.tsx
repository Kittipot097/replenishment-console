import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { ProposalsPage } from '../../features/proposals/ProposalsPage'
import { DEFAULT_PROPOSAL_SEARCH, proposalSearchSchema } from '../../features/proposals/search'

export const Route = createFileRoute('/_authenticated/proposals')({
  // Zod 4 เป็น Standard Schema → ส่ง schema ให้ router ได้ตรงๆ ไม่ต้องใช้ adapter
  validateSearch: proposalSearchSchema,
  search: {
    // ค่าเท่ากับค่าเริ่มต้นไม่ต้องอยู่ใน URL: /proposals แทนที่จะเป็น /proposals?page=1&pageSize=50&search=&status=[]...
    middlewares: [stripSearchParams(DEFAULT_PROPOSAL_SEARCH)],
  },
  component: ProposalsPage,
})
