// สัปดาห์ 2 วัน 5 (ทดลอง): useScopedSelection ของ proposalWorkspace.ts ในแบบ Redux · เทียบกันบรรทัดต่อบรรทัด
// ที่ต่าง: ต้องมี dispatch · ต้องครอบด้วย Provider · ผู้เรียกแปลง updater ของ TanStack Table เป็นค่าเอง (action serializable)

import { functionalUpdate, type RowSelectionState, type Updater } from '@tanstack/react-table'
import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from './store'
import { enterScope, setSelection } from './workspaceSlice'

const EMPTY: RowSelectionState = {}

export function useScopedSelection(scope: string) {
  const dispatch = useAppDispatch()
  const selection = useAppSelector((s) => (s.workspace.scope === scope ? s.workspace.selection : EMPTY))
  useEffect(() => {
    dispatch(enterScope(scope))
  }, [dispatch, scope])
  const onChange = (updater: Updater<RowSelectionState>) =>
    dispatch(setSelection({ scope, selection: functionalUpdate(updater, selection) }))
  return [selection, onChange] as const
}
