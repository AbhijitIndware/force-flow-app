import {useAppSelector} from '../store/hook';
import {useGetAsmAttendanceTabQuery} from '../features/base/base-api';

/**
 * Whether the signed-in person has a team: api_get_attendance_tab returns at
 * least one team member. Decided by this, not by the designation name (on
 * live, SO, ISR and ASE have none; ASM, RSM and senior managers do).
 * One call per session: RTK Query keeps the answer for every screen.
 * `known` is false until the answer is in.
 */
export const useHasTeam = () => {
  const employeeId = useAppSelector(
    s => s.persistedReducer.authSlice.employee?.id,
  );
  const {data, isError} = useGetAsmAttendanceTabQuery(
    {employee: employeeId as string},
    {skip: !employeeId},
  );
  return {
    hasTeam: (data?.message?.records?.length ?? 0) > 0,
    known: !!data || isError,
  };
};
