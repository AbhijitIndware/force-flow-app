import { createApi } from '@reduxjs/toolkit/query/react';
import { createSlice } from '@reduxjs/toolkit';
import {
  AddExpenseRowPayload,
  ApproveClaimPayload,
  ApproveClaimResponse,
  ApproveVisibilityClaimPayload,
  CancelVisibilityClaimPayload,
  CreateExpenseDraftPayload,
  CreateVisibilityClaimPayload,
  DeleteExpenseRowPayload,
  ExpenseClaim,
  ExpenseRow,
  ApproverInfo,
  GetApproverByEmployeeNoPayload,
  GetExpenseRowsByEmployeeParams,
  GetVisibilityClaimsParams,
  PendingApprovalClaim,
  RejectClaimPayload,
  RejectClaimResponse,
  RejectVisibilityClaimPayload,
  ReviseExpenseClaimPayload,
  ReviseExpenseClaimResponse,
  SubmitExpenseClaimPayload,
  SubmitExpenseClaimResponse,
  SubmitVisibilityClaimPayload,
  TadaApiResponse,
  TadaSummary,
  VisibilityClaim,
  ExpenseClaimResponse,
  VisibilityClaimsResponse,
  ApproverExpenseClaimResponse,
  StandardQueryParams,
  ExpenseClaimsData,
  ApproverExpenseClaimsData,
  CreateExpenseClaim,
  ApproverEditClaimPayload,
  CollectionResponse,
  BulkClaimActionPayload,
  BulkClaimActionData,
  RowBillPayload,
  RemoveRowBillPayload,
  RowBillResponse,
} from '../../types/tadaType';
import { baseQueryForTadaWithAuthGuard } from '../utility';

// ─── API Definition ────────────────────────────────────────────────────────

const EXPENSE_BASE =
  '/method/salesforce_management.mobile_app_apis.expense_apis.expense_api';
// Pull a submitted claim back to Draft while it waits for the manager.
// Lives in the salesforce_automation app on the server, not salesforce_management.
const EXPENSE_RECALL_BASE =
  '/method/salesforce_automation.mobile_app_apis.expense_apis.expense_recall';
// Add / remove bills on a Draft row. Lives in salesforce_automation.
const EXPENSE_BILL_BASE =
  '/method/salesforce_automation.mobile_app_apis.expense_apis.expense_api';
const VISIBILITY_BASE =
  '/method/salesforce_management.mobile_app_apis.visibility_claim.visibility_claim_api';
const SOFTSENS_BASE = '/method/softsens.api';

export const tadaApiV2 = createApi({
  reducerPath: 'tadaApiV2',
  baseQuery: baseQueryForTadaWithAuthGuard,
  tagTypes: ['Expense', 'Approval', 'VisibilityClaim', 'Dashboard'],
  endpoints: builder => ({
    // ── Phase 1: Employee Endpoints (Claim Submission Flow) ────────────────

    getMyExpenseClaims: builder.query<
      TadaApiResponse<ExpenseClaimsData>,
      StandardQueryParams
    >({
      query: (params = {}) => ({
        url: `${EXPENSE_BASE}.get_my_expense_claims`,
        method: 'GET',
        params,
      }),
      // One cache entry per month/year/status so later pages append to the
      // claims already loaded instead of replacing them.
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, ...rest } = queryArgs ?? {};
        return { endpointName, ...rest };
      },
      merge: (currentCache, newItems) => {
        const newData = newItems.message?.data;
        if (!newData || newData.pagination?.page === 1) {
          return newItems;
        }
        // refetch() reloads the current page, so a claim can arrive twice:
        // replace it in place rather than adding a duplicate.
        const incoming = newData.expense_claims ?? [];
        const byName = new Map(incoming.map(claim => [claim.name, claim]));
        const existing = currentCache.message?.data?.expense_claims ?? [];
        const merged = existing.map(claim => byName.get(claim.name) ?? claim);
        const seen = new Set(existing.map(claim => claim.name));
        return {
          ...newItems,
          message: {
            ...newItems.message,
            data: {
              ...newData,
              expense_claims: [
                ...merged,
                ...incoming.filter(claim => !seen.has(claim.name)),
              ],
            },
          },
        };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      providesTags: ['Expense'],
    }),

    // 2. Create Expense Draft
    createExpenseDraft: builder.mutation<
      TadaApiResponse<CreateExpenseClaim>,
      CreateExpenseDraftPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.create_expense_draft`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense'],
    }),

    // 3. Add Expense Row (with integrated receipt upload via image: { mime, data })
    addExpenseRow: builder.mutation<
      TadaApiResponse<{
        row_id: string;
        sanctioned_amount: number;
        file_url?: string;
        /** Every bill on the row, first first */
        file_urls?: string[];
      }>,
      AddExpenseRowPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.add_expense_row`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense'],
    }),

    // 3b. Attach more bills to a row of a Draft claim (re-prices the row)
    addRowBill: builder.mutation<TadaApiResponse<RowBillResponse>, RowBillPayload>(
      {
        query: body => ({
          url: `${EXPENSE_BILL_BASE}.add_row_bill`,
          method: 'POST',
          body,
        }),
        invalidatesTags: ['Expense'],
      },
    ),

    // 3c. Remove one bill from a row of a Draft claim. The server refuses to
    // remove the last bill of a rail / bus / cab / local row.
    removeRowBill: builder.mutation<
      TadaApiResponse<RowBillResponse>,
      RemoveRowBillPayload
    >({
      query: body => ({
        url: `${EXPENSE_BILL_BASE}.remove_row_bill`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense'],
    }),

    // 4. Delete Expense Row (Draft claims only — returns NOT_DRAFT if already submitted)
    deleteExpenseRow: builder.mutation<
      TadaApiResponse<{ claim_id: string; rows_remaining: number }>,
      DeleteExpenseRowPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.delete_expense_row`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense'],
    }),

    // 5. Submit Expense Claim
    // IMPORTANT: On validation failure the API returns status: "error" with
    // error_code: "VALIDATION_ERROR". Always show response.message to the user as a popup.
    submitExpenseClaim: builder.mutation<
      TadaApiResponse<SubmitExpenseClaimResponse>,
      SubmitExpenseClaimPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.submit_expense_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense', 'Approval'],
    }),

    // 6. Revise Expense Claim (move Rejected claim back to Draft)
    reviseExpenseClaim: builder.mutation<
      TadaApiResponse<ReviseExpenseClaimResponse>,
      ReviseExpenseClaimPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.revise_expense_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense', 'Approval'],
    }),

    // 6b. Recall Expense Claim (Pending Approval → Draft, own claim only)
    // Allowed only while workflow_state is "Pending Approval". Not a revision:
    // the revision limit applies to rejected claims only. When the manager has
    // already acted, success is false and message says why.
    recallExpenseClaim: builder.mutation<
      { message: { success: boolean; message?: string } },
      { claim_id: string }
    >({
      query: body => ({
        url: `${EXPENSE_RECALL_BASE}.recall_expense_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense', 'Approval'],
    }),

    // ── Phase 2: Manager Approvals ─────────────────────────────────────────

    // 7. Get Pending Approvals
    getPendingApprovals: builder.query<
      TadaApiResponse<PendingApprovalClaim[]>,
      {
        employee?: string;
        search?: string;
        from_date?: string;
        to_date?: string;
        travel_type?: string;
        month?: number;
        year?: number;
      }
    >({
      query: (params = {}) => ({
        url: `${EXPENSE_BASE}.get_pending_approvals`,
        method: 'GET',
        params,
      }),
      providesTags: ['Approval'],
    }),
    getApprovalList: builder.query<
      ApproverExpenseClaimResponse,
      StandardQueryParams
    >({
      query: (params = {}) => ({
        url: `${EXPENSE_BASE}.get_claim_list`,
        method: 'GET',
        params,
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, ...rest } = queryArgs;
        return { endpointName, ...rest };
      },
      merge: (currentCache, newItems) => {
        if (newItems.message.data.pagination.page === 1) {
          return newItems;
        }
        return {
          ...newItems,
          message: {
            ...newItems.message,
            data: {
              ...newItems.message.data,
              expense_claims: [
                ...currentCache.message.data.expense_claims,
                ...newItems.message.data.expense_claims,
              ],
            },
          },
        };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      providesTags: ['Approval'],
    }),

    // 7. Get Claim Detail
    getClaimDetail: builder.query<ExpenseClaimResponse, { claim_id: string }>({
      query: ({ claim_id }) => ({
        url: `${EXPENSE_BASE}.get_claim_detail`,
        method: 'GET',
        params: { claim_id },
      }),
      providesTags: ['Approval', 'Expense'],
    }),

    // 9. Approve Claim
    // Backend validates that the caller is the employee's expense_approver or reports_to manager.
    approveClaim: builder.mutation<
      TadaApiResponse<ApproveClaimResponse>,
      ApproveClaimPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.approve_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Approval', 'Expense'],
    }),

    // 10. Reject Claim
    // Reason is saved as a permanent comment on the document for audit trail.
    rejectClaim: builder.mutation<
      TadaApiResponse<RejectClaimResponse>,
      RejectClaimPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.reject_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Approval', 'Expense'],
    }),

    bulkApproveClaims: builder.mutation<
      TadaApiResponse<BulkClaimActionData>,
      BulkClaimActionPayload
    >({
      query: ({ claim_ids }) => ({
        url: `${EXPENSE_BASE}.bulk_approve_claims`,
        method: 'POST',
        body: { claim_ids },
      }),
      invalidatesTags: ['Approval', 'Expense'],
    }),

    bulkRejectClaims: builder.mutation<
      TadaApiResponse<BulkClaimActionData>,
      BulkClaimActionPayload
    >({
      query: ({ claim_ids, reason }) => ({
        url: `${EXPENSE_BASE}.bulk_reject_claims`,
        method: 'POST',
        body: { claim_ids, ...(reason !== undefined && { reason }) },
      }),
      invalidatesTags: ['Approval', 'Expense'],
    }),

    approverEditClaim: builder.mutation<
      TadaApiResponse<any>,
      ApproverEditClaimPayload
    >({
      query: body => ({
        url: `${EXPENSE_BASE}.approver_edit_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Approval', 'Expense'],
    }),

    // ── Phase 3: Dashboard ─────────────────────────────────────────────────

    // 11. Get My TADA Summary
    getMyTadaSummary: builder.query<
      TadaApiResponse<TadaSummary>,
      { month: number; year: number }
    >({
      query: ({ month, year }) => ({
        url: `${EXPENSE_BASE}.get_my_tada_summary`,
        method: 'GET',
        params: { month, year },
      }),
      providesTags: ['Dashboard'],
    }),

    // ── Phase 4: Visibility Claims (Store Level Claims) ────────────────────

    getMyVisibilityClaims: builder.query<
      VisibilityClaimsResponse,
      GetVisibilityClaimsParams | void
    >({
      query: params => ({
        url: `${VISIBILITY_BASE}.get_visibility_claims_list`,
        method: 'GET',
        params: params || {},
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        if (!queryArgs) return endpointName;
        const { page, ...rest } = queryArgs;
        return { endpointName, ...rest };
      },
      merge: (currentCache, newItems) => {
        if (newItems.message.data.pagination.page === 1) {
          return newItems;
        }
        return {
          ...newItems,
          message: {
            ...newItems.message,
            data: {
              ...newItems.message.data,
              visibility_claims: [
                ...currentCache.message.data.visibility_claims,
                ...newItems.message.data.visibility_claims,
              ],
            },
          },
        };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      providesTags: ['VisibilityClaim'],
    }),

    // 12. Get Visibility Claim Details
    getVisibilityClaimDetails: builder.query<
      TadaApiResponse<VisibilityClaim>,
      { claim_id: string }
    >({
      query: ({ claim_id }) => ({
        url: `${VISIBILITY_BASE}.get_visibility_claim_details`,
        method: 'GET',
        params: { claim_id },
      }),
      providesTags: ['VisibilityClaim'],
    }),

    getVCDistributorDetails: builder.query<
      TadaApiResponse<CollectionResponse>,
      { store: string }
    >({
      query: ({ store }) => ({
        url: `${VISIBILITY_BASE}.get_store_details_for_vc`,
        method: 'GET',
        params: { store },
      }),
      providesTags: ['VisibilityClaim'],
    }),

    // 13. Create Visibility Claim
    createVisibilityClaim: builder.mutation<
      TadaApiResponse<{ claim_id: string }>,
      CreateVisibilityClaimPayload
    >({
      query: body => ({
        url: `${VISIBILITY_BASE}.create_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VisibilityClaim'],
    }),

    // 14. Submit Visibility Claim
    submitVisibilityClaim: builder.mutation<
      TadaApiResponse<void>,
      SubmitVisibilityClaimPayload
    >({
      query: body => ({
        url: `${VISIBILITY_BASE}.submit_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VisibilityClaim'],
    }),
    getApproverVisibilityClaims: builder.query<
      VisibilityClaimsResponse,
      GetVisibilityClaimsParams | void
    >({
      query: params => ({
        url: `${VISIBILITY_BASE}.get_approver_visibility_claims_list`,
        method: 'GET',
        params: params || {},
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        if (!queryArgs) return endpointName;
        const { page, ...rest } = queryArgs;
        return { endpointName, ...rest };
      },
      merge: (currentCache, newItems) => {
        if (newItems.message.data.pagination.page === 1) {
          return newItems;
        }
        return {
          ...newItems,
          message: {
            ...newItems.message,
            data: {
              ...newItems.message.data,
              visibility_claims: [
                ...currentCache.message.data.visibility_claims,
                ...newItems.message.data.visibility_claims,
              ],
            },
          },
        };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      providesTags: ['VisibilityClaim'],
    }),
    // 15. Approve Visibility Claim (Manager only)
    // Same expense_approver → reports_to security check as expense approve.
    approveVisibilityClaim: builder.mutation<
      TadaApiResponse<void>,
      ApproveVisibilityClaimPayload
    >({
      query: body => ({
        url: `${VISIBILITY_BASE}.approve_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VisibilityClaim'],
    }),

    // 16. Reject Visibility Claim (Manager only)
    // Reason saved as comment. Sets approval_status = "Rejected".
    rejectVisibilityClaim: builder.mutation<
      TadaApiResponse<void>,
      RejectVisibilityClaimPayload
    >({
      query: body => ({
        url: `${VISIBILITY_BASE}.reject_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VisibilityClaim'],
    }),

    // 17. Cancel Visibility Claim (owner only)
    cancelVisibilityClaim: builder.mutation<
      TadaApiResponse<void>,
      CancelVisibilityClaimPayload
    >({
      query: body => ({
        url: `${VISIBILITY_BASE}.cancel_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VisibilityClaim'],
    }),

    // ── Phase 5: Softsens Utility APIs ────────────────────────────────────

    // 18. Get Approver By Employee Number
    // approver_source tells whether approver came from expense_approver or reports_to.
    getApproverByEmployeeNo: builder.query<
      ApproverInfo,
      GetApproverByEmployeeNoPayload
    >({
      query: ({ employee_number }) => ({
        url: `${SOFTSENS_BASE}.get_approver_by_employee_no`,
        method: 'GET',
        params: { employee_number },
      }),
    }),

    // 19. Get Expense Rows By Employee
    // Access restricted to self, authorized manager, or System Manager.
    getExpenseRowsByEmployee: builder.query<
      { data: ExpenseRow[] },
      GetExpenseRowsByEmployeeParams
    >({
      query: ({ employee, date_from, date_to, limit }) => ({
        url: `${SOFTSENS_BASE}.get_expense_rows_by_employee`,
        method: 'GET',
        params: {
          employee,
          ...(date_from && { date_from }),
          ...(date_to && { date_to }),
          ...(limit !== undefined && { limit }),
        },
      }),
    }),
  }),
});

export const {
  // Phase 1 – Employee (Claim Submission Flow)
  useGetMyExpenseClaimsQuery,
  useCreateExpenseDraftMutation,
  useAddExpenseRowMutation,
  useAddRowBillMutation,
  useRemoveRowBillMutation,
  useDeleteExpenseRowMutation,
  useSubmitExpenseClaimMutation,
  useReviseExpenseClaimMutation,
  useRecallExpenseClaimMutation,

  // Phase 2 – Manager Approvals
  useGetPendingApprovalsQuery,
  useGetClaimDetailQuery,
  useApproveClaimMutation,
  useRejectClaimMutation,
  useBulkApproveClaimsMutation,
  useBulkRejectClaimsMutation,
  useApproverEditClaimMutation,
  useGetApprovalListQuery,

  // Phase 3 – Dashboard
  useGetMyTadaSummaryQuery,

  // Phase 4 – Visibility Claims
  useGetMyVisibilityClaimsQuery,
  useLazyGetVCDistributorDetailsQuery,
  useGetVisibilityClaimDetailsQuery,
  useCreateVisibilityClaimMutation,
  useSubmitVisibilityClaimMutation,
  useApproveVisibilityClaimMutation,
  useRejectVisibilityClaimMutation,
  useCancelVisibilityClaimMutation,
  useGetApproverVisibilityClaimsQuery,

  // Phase 5 – Softsens Utility APIs
  useGetApproverByEmployeeNoQuery,
  useGetExpenseRowsByEmployeeQuery,
} = tadaApiV2;

// ─── Slice ─────────────────────────────────────────────────────────────────

interface TadaState {
  loading: boolean;
  error: boolean;
  status: 'idle' | 'pending' | 'fulfilled' | 'rejected';
}

const initialState: TadaState = {
  loading: false,
  error: false,
  status: 'idle',
};

export const tadaV2Slice = createSlice({
  name: 'tadaV2Slice',
  initialState,
  reducers: {},
  extraReducers: _builder => { },
});

export const { } = tadaV2Slice.actions;
export default tadaV2Slice.reducer;
