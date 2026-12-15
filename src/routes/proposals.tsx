import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { ProposalsPage } from '../features/proposals/ProposalsPage'
import { DEFAULT_PROPOSAL_SEARCH, proposalSearchSchema } from '../features/proposals/search'
import { LoginPanel } from '../features/session/LoginPanel'
import { useSessionUser } from '../features/session/session'

export const Route = createFileRoute('/proposals')({
  // Zod 4 เป็น Standard Schema → ส่ง schema ให้ router ได้ตรงๆ ไม่ต้องใช้ adapter
  validateSearch: proposalSearchSchema,
  search: {
    // ค่าเท่ากับค่าเริ่มต้นไม่ต้องอยู่ใน URL: /proposals แทนที่จะเป็น /proposals?page=1&pageSize=50&search=&status=[]...
    middlewares: [stripSearchParams(DEFAULT_PROPOSAL_SEARCH)],
  },
  component: ProposalsRoute,
})

function ProposalsRoute() {
  // ชั่วคราว: สัปดาห์ 3 วัน 4 จะเปลี่ยนเป็น beforeLoad + redirect ไปหน้า /login
  const user = useSessionUser()
  return user ? <ProposalsPage /> : <LoginPanel />
}
