import {createApi} from '@reduxjs/toolkit/query/react';
import {baseQueryForTadaWithAuthGuard} from '../utility';
import {
  ExpenseClaimPayload,
  RApproverNamw,
  RAttachmentByClaim,
  RExpenseClaimByEmp,
  RExpenseClaimDetail,
  RExpenseClaimType,
} from '../../types/baseType';
import {createSlice} from '@reduxjs/toolkit';

// Old expense API (the app uses tadaApiv2). Signed with the user's own key,
// like every other call: it used to carry a fixed key and secret in the app.
export const tadaApi = createApi({
  reducerPath: 'tadaApi',
  baseQuery: baseQueryForTadaWithAuthGuard,
  tagTypes: ['Expense'],
  endpoints: builder => ({
    getExpenseCity: builder.query<RExpenseClaimType, void>({
      query: () => ({
        url: `/resource/City`,
        method: 'GET',
      }),
    }),

    //Expense
    getExpenseEmployeeList: builder.query<RExpenseClaimType, void>({
      query: () => ({
        url: `/resource/Employee`,
        method: 'GET',
      }),
    }),
    getExpenseClaimType: builder.query<RExpenseClaimType, void>({
      query: () => ({
        url: `/resource/Expense%20Claim%20Type`,
        method: 'GET',
      }),
      providesTags: ['Expense'],
    }),
    getExpenseClaimByEmployee: builder.query<
      RExpenseClaimByEmp,
      {employee: string}
    >({
      query: ({employee}) => ({
        url: `/method/softsens.api.get_expense_rows_by_employee?employee=${employee}`,
        method: 'GET',
      }),
      providesTags: ['Expense'],
    }),
    getClaimList: builder.query<RExpenseClaimType, void>({
      query: () => ({
        url: `/resource/Expense%20Claim`,
        method: 'GET',
      }),
      providesTags: ['Expense'],
    }),
    getClaimById: builder.query<RExpenseClaimDetail, {claimId: string}>({
      query: ({claimId}) => ({
        url: `/resource/Expense%20Claim/${claimId}`,
        method: 'GET',
      }),
      providesTags: ['Expense'],
    }),
    getAttachmentByClaimId: builder.query<
      RAttachmentByClaim,
      {claimId: string}
    >({
      query: ({claimId}) => ({
        url: `/resource/File`,
        method: 'GET',
        params: {
          filters: JSON.stringify([
            ['attached_to_doctype', '=', 'Expense Claim'],
            ['attached_to_name', '=', claimId],
          ]),
          fields: JSON.stringify([
            'name',
            'file_name',
            'file_url',
            'is_private',
            'creation',
            'attached_to_name',
          ]),
        },
      }),
      providesTags: ['Expense'],
    }),

    //Expense Mutation
    createExpenseClaim: builder.mutation<any, ExpenseClaimPayload>({
      query: body => ({
        url: `/resource/Expense%20Claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Expense'],
    }),
    uploadAttachmentForClaim: builder.mutation<any, FormData>({
      query: formData => ({
        url: `/method/upload_file`,
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['Expense'],
    }),
    getApproverName: builder.query<RApproverNamw, {empId: string}>({
      query: ({empId}) => ({
        url: `/method/softsens.api.get_approver_by_employee_no`,
        method: 'GET',
        params: {
          employee_number: empId,
        },
      }),
      providesTags: ['Expense'],
    }),
  }),
});
export const {
  //Expense
  useGetExpenseClaimTypeQuery,
  useGetExpenseEmployeeListQuery,
  useGetExpenseClaimByEmployeeQuery,
  useGetClaimListQuery,
  useGetClaimByIdQuery,
  useGetExpenseCityQuery,
  useGetAttachmentByClaimIdQuery,

  //Expense Mutation
  useCreateExpenseClaimMutation,
  useUploadAttachmentForClaimMutation,
  useGetApproverNameQuery,
} = tadaApi;

interface PjpState {
  loading: boolean;
  error: boolean;
  status: 'idle' | 'pending' | 'fulfilled' | 'rejected';
}

const initialState: PjpState = {
  loading: false,
  error: false,
  status: 'idle',
};

export const tadaSlice = createSlice({
  name: 'tadaSlice',
  initialState,
  reducers: {},
  extraReducers: builder => {},
});

export const {} = tadaSlice.actions;
export default tadaSlice.reducer;
