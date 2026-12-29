import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { baseQueryWithAuthGuard } from '../utility';
import { apiBaseUrl } from '../apiBaseUrl';
import {
  AttendanceResponse,
  ICopyPjpRequest,
  IAddCheckIn,
  IAddDistributorPayload,
  IUpdateDistributorPayload,
  RDistributorDetails,
  IAddPjpPayload,
  IAddPurchaseOrder,
  IAddSalesOrder,
  IAddStorePayload,
  IAmendPO,
  IAmendSO,
  ICancelSO,
  ILocationVerify,
  IMarkActivity,
  IUpdatePjpPayload,
  IUpdateSalesOrder,
  IUpdateSOAction,
  RAddSalesOrder,
  RAssignEmployee,
  RCopyPjpSuccess,
  RDistributorList,
  ReportResponse,
  RLocationVerify,
  RPjpDailyById,
  MarkOutstationRequest,
  RGetMyDistributorApprovals,
  RGetDistributorsToApprove,
  IApproveDistributor,
  IRejectDistributor,
  RDistributorApprovalAction,
  RPjpDailyStores,
  RPjpInitialize,
  RPoDetails,
  RPoList,
  RPOSOCount,
  RProdCount,
  RSoDetails,
  RSoList,
  RStoreList,
  RSalesReport,
  IUpdatePjpRoutePayload,
  RUpdatePjpRoute,
  IVisivilityClaim,
  RVisibilityClaimsList,
  ICity,
  LocationPayload,
  RLocationTracker,
  ICheckOut,
  IUpdateStorePayload,
  ModifyStoreResponse,
  GetStoreResponse,
  AsmDashboardParams,
  AsmDashboardResponse,
  AsmAttendanceResponse,
  RGetEmployeeTargets,
  IDdnStatsParams,
  RGetDdnStats,
  RGetSoStats,
  ISoStatsParams,
  IGetEmployeeTargetsParams,
  RDistributorDeliveryNoteList,
  DeliveryNoteResponse,
  RLastPjpStores,
  RGetStockItems,
  RCreateStockBalance,
  ICreateStockBalance,
  RGetStoreStockStatus,
  RGetActivityLocations,
  RCreateActivityLocation,
  ICreateActivityLocation,
  RActivityCheckIn,
  IActivityCheckIn,
  RActivityCheckOut,
  IActivityCheckOut,
  RGetActivityCheckInStatus,
  RAddSalesOrderV2,
  IAddSalesOrderV2,
  RMarkDayOff,
  IMarkDayOff,
  ICancelDayOff,
  RCancelDayOff,
  RGetDayOffs,
  IGetAttendanceParams,
  IAttendanceSummaryResponse,
  RGetPjpNextAction,
  RGetTeamEmployees,
  RGetEmployeeTargetsWithEmp,
  IGetEmployeeTargetsWithEmpParams,
  RGetTargetAchievementSummary,
  IGetTargetAchievementSummaryParams,
  pjpWorkflowDataType,
  RRequestLateCheckin,
  IRequestLateCheckin,
  RGetPendingLateApprovals,
  IApproveRejectLateCheckin,
  RApproveRejectLateCheckin,
  RPjpCreateResponse,
  RPjpUpdateResponse,
  RPjpDailyStoresForEdit,
  RGetLiveWorkingHours,
  IAddActivityLocationImage,
  RAddActivityLocationImage,
  PjpListParams,
  RPjpList,
  RGetMyPjpReopenStatus,
  RRequestPjpReopen,
  RGetPjpReopenRequests,
  IDecidePjpReopen,
  RDecidePjpReopen,
  RGetHolidayWorkStatus,
  RGetMyDaysOff,
  RGetHolidayWorkRequests,
  RRequestHolidayWork,
  RHolidayWorkAction,
  IRequestHolidayWork,
  IDecideHolidayWork,
  MyMonthResponse,
  RGetStoresToApprove,
  RGetMyStoreApprovals,
  IApproveStore,
  IRejectStore,
  RStoreApprovalAction,
} from '../../types/baseType';
import {
  RGetLeaveBalances,
  IApplyLeave,
  RLeaveAction,
  RGetMyLeaves,
  RGetPendingLeaveApprovals,
} from '../../types/leaveType';
import {
  IDirectCheckIn,
  IDirectCheckOut,
  RDirectAttendanceAction,
  RGetDirectAttendanceStatus,
} from '../../types/directAttendanceType';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { PaginationInfo } from '../../types/Navigation';

// Reopen a PJP ended by mistake (manager approval).
// Lives in the salesforce_automation app on the server, not salesforce_management.
const PJP_REOPEN_API =
  '/method/salesforce_automation.mobile_app_apis.pjp_apis.pjp_reopen_api';
// Sunday / holiday work needs the manager's approval before Start PJP.
const HOLIDAY_WORK_API =
  '/method/salesforce_automation.mobile_app_apis.pjp_apis.holiday_work_api';

// New stores wait for the RSM of their zone (salesforce_automation app).
const STORE_APPROVAL_API = '/method/salesforce_automation.store_approval';
const DISTRIBUTOR_APPROVAL_API =
  '/method/salesforce_automation.distributor_approval';

// Leave: Casual / Privilege / Without Pay, manager (app) then HR (website).
const LEAVE_API =
  '/method/salesforce_management.mobile_app_apis.leave_apis.leave_api';

// Direct attendance (RSM): check-in / check-out with location, selfie, remarks.
// Lives in the salesforce_automation app on the server.
const DIRECT_ATTENDANCE_API =
  '/method/salesforce_automation.mobile_app_apis.attendence.direct_attendance';

// ASM dashboard detail calls: one date as `date`, two dates as from/to.
// store_type only when chosen.
type AsmPeriodParams = {
  date?: string;
  from_date?: string;
  to_date?: string;
  store_type?: string;
};
const asmPeriodParams = ({ date, from_date, to_date, store_type }: AsmPeriodParams) => ({
  ...(from_date && to_date && from_date !== to_date
    ? { from_date, to_date }
    : { date: date ?? from_date }),
  ...(store_type ? { store_type } : {}),
});

// Base api calling ---
export const baseApi = createApi({
  reducerPath: 'baseApi',
  baseQuery: baseQueryWithAuthGuard,
  // baseQuery: fetchBaseQuery({
  //   baseUrl: apiBaseUrl,
  //   credentials: 'include',
  // }),
  tagTypes: [
    'Distributor',
    'SO',
    'PO',
    'PJP',
    'Store',
    'VC',
    'Stock',
    'Activity',
    'LateCheckin',
    'PjpReopen',
    'HolidayWork',
    'StoreApproval',
    'DistributorApproval',
    'Leave',
    'DirectAttendance',
    'Attendance',
  ],
  endpoints: builder => ({
    // PJP Workflow State Machine
    // Returns the employee's current workflow state and what actions are allowed next.
    getPjpNextAction: builder.query<RGetPjpNextAction, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp_workflow.get_pjp_next_action',
        method: 'GET',
      }),
      providesTags: ['Distributor',
        'SO',
        'PO',
        'PJP',
        'Store',
        'VC',
        'Stock',
        'Activity',
        'LateCheckin'],
    }),
    fetchPjpNextAction: builder.mutation<RGetPjpNextAction, { employee: string; date: string }>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp_workflow.get_pjp_next_action',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Distributor',
        'SO',
        'PO',
        'PJP',
        'Store',
        'VC',
        'Stock',
        'Activity',
        'LateCheckin'],
    }),
    //Daily PJP Activity Check-in ---
    pjpInitialize: builder.mutation<RPjpInitialize, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.mark_pjp_mob.mobile_initialize',
        method: 'POST',
      }),
      invalidatesTags: ['Distributor',
        'SO',
        'PO',
        'PJP',
        'Store',
        'VC',
        'Stock',
        'Activity',
        'LateCheckin'],
    }),
    locationVerification: builder.mutation<RLocationVerify, ILocationVerify>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.mark_pjp_mob.mobile_store_selection',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    addCheckIn: builder.mutation<any, IAddCheckIn>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.mark_pjp_mob.mobile_check_in',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    markActivity: builder.mutation<any, IMarkActivity>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.mark_pjp_mob.mobile_mark_activity',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    checkOut: builder.mutation<any, ICheckOut>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.mark_pjp_mob.mobile_check_out',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),

    //Sales Order
    createSalesOrderWithStock: builder.mutation<
      RAddSalesOrderV2,
      IAddSalesOrderV2
    >({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.create_sales_order_with_stock',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    getSalesOrderList: builder.query<
      RSoList,
      Pick<PaginationInfo, 'page' | 'page_size'>
    >({
      query: ({ page, page_size }) => ({
        url: `/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.get_sales_orders_list?page=${page}&page_size=${page_size}`,
        method: 'GET',
      }),
      providesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    getSalesOrderById: builder.query<RSoDetails, string>({
      query: id => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.get_sales_order_details',
        method: 'GET',
        params: {
          order_id: id,
        },
      }),
      providesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    addSaleOrder: builder.mutation<RAddSalesOrder, IAddSalesOrder>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.create_sales_order',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    updateSaleOrder: builder.mutation<RAddSalesOrder, IUpdateSalesOrder>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.update_sales_order_with_stock',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    submitSaleOrder: builder.mutation<RAddSalesOrder, IUpdateSOAction>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.submit_sales_order',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    cancelSaleOrder: builder.mutation<RAddSalesOrder, ICancelSO>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.cancel_sales_order',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    amendSaleOrder: builder.mutation<RAddSalesOrder, IAmendSO>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.amend_sales_order',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    //Purchase Order
    getPurchaseOrderList: builder.query<
      RPoList,
      Pick<PaginationInfo, 'page' | 'page_size'> & { status: string }
    >({
      query: ({ page, page_size, status }) => ({
        url: `/method/salesforce_management.mobile_app_apis.order_apis.purchase_order_mobile_api.get_purchase_orders_list`,
        method: 'GET',
        params: {
          page: page,
          limit: page_size,
          status: status,
        },
      }),
      providesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    getPurchaseOrderById: builder.query<RPoDetails, string>({
      query: id => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.purchase_order_mobile_api.get_purchase_order_details',
        method: 'GET',
        params: {
          order_id: id,
        },
      }),
      providesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    createPurchaseOrder: builder.mutation<RAddSalesOrder, IAddPurchaseOrder>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.purchase_order_mobile_api.create_purchase_order_from_sales_orders',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    submitPurchaseOrder: builder.mutation<RAddSalesOrder, IUpdateSOAction>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.purchase_order_mobile_api.submit_purchase_order',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    cancelPurchaseOrder: builder.mutation<RAddSalesOrder, ICancelSO>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.purchase_order_mobile_api.cancel_purchase_order',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    amendPurchaseOrder: builder.mutation<RAddSalesOrder, IAmendPO>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.purchase_order_mobile_api.amend_purchase_order',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),

    //Counts
    getSalesPurchaseCount: builder.query<RPOSOCount, void>({
      query: () => ({
        url: `/method/salesforce_management.mobile_app_apis.order_apis.order_count.get_orders_count`,
        method: 'GET',
      }),
      providesTags: ['PO', 'SO', 'Stock', 'Activity'],
    }),
    getProdCount: builder.query<RProdCount, { date: string }>({
      query: ({ date }) => ({
        url: `/method/salesforce_management.mobile_app_apis.pjp_apis.productive_call.get_prod_counts`,
        method: 'GET',
        params: {
          date: date,
        },
      }),
      providesTags: ['PJP', 'Store', 'SO', 'Stock', 'Activity'],
    }),

    //PJP
    getDailyPjpList: builder.query<
      RPjpDailyStores,
      Pick<PaginationInfo, 'page' | 'page_size'> & {
        status: string;
        date?: string;
      }
    >({
      query: ({ page, page_size, status, date }) => ({
        url: `/method/salesforce_management.mobile_app_apis.pjp_apis.get_pjp_store.get_pjp_daily_stores_list`,
        method: 'GET',
        params: {
          page: page,
          limit: page_size,
          // status: status,
          date: date,
        },
      }),
      providesTags: ['PJP'],
    }),
    getUpcomingPjps: builder.query<RPjpList, PjpListParams>({
      query: params => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp_lists.get_upcoming_pjps',
        method: 'GET',
        params,
      }),
      providesTags: ['PJP'],
      keepUnusedDataFor: 0,
    }),
    getCompletedPjps: builder.query<RPjpList, PjpListParams>({
      query: params => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp_lists.get_completed_pjps',
        method: 'GET',
        params,
      }),
      providesTags: ['PJP'],
      keepUnusedDataFor: 0,
    }),
    getDailyPjpById: builder.query<
      RPjpDailyById,
      string | {id: string; current_location?: string}
    >({
      query: arg => {
        const {id, current_location} =
          typeof arg === 'string' ? {id: arg, current_location: undefined} : arg;
        return {
          url: `/method/salesforce_management.mobile_app_apis.pjp_apis.get_pjp_store.get_pjp_store_by_id`,
          method: 'GET',
          params: {
            pjp_doc_name: id,
            // Stores come nearest first, with distance_m / distance_km.
            ...(current_location ? {current_location} : {}),
          },
        };
      },
      providesTags: ['PJP'],
    }),
    getLastPjpStores: builder.query<RLastPjpStores, { employee?: string }>({
      query: ({ employee }) => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp.get_last_pjp_stores',
        method: 'GET',
        params: employee ? { employee } : undefined,
      }),
      providesTags: ['PJP'],
    }),
    addDailyPjp: builder.mutation<RPjpCreateResponse, IAddPjpPayload>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp.create_pjp_daily_stores',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    updateDailyPjp: builder.mutation<RPjpUpdateResponse, IUpdatePjpPayload>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp.modify_pjp_daily_stores',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    getPjpDailyStoresForEdit: builder.query<
      RPjpDailyStoresForEdit,
      { document_name: string; current_location?: string }
    >({
      query: ({ document_name, current_location }) => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp.get_pjp_daily_stores_for_edit',
        method: 'GET',
        params: {
          document_name,
          ...(current_location ? { current_location } : {}),
        },
      }),
      providesTags: ['PJP'],
    }),
    updatePjpRoute: builder.mutation<RUpdatePjpRoute, IUpdatePjpRoutePayload>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp.modify_location_pjp_daily_stores',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),

    //Partner. From the app only a Sub Stockist can be created or updated;
    // Stockiest and Super Stockiest are view-only (the office adds them).
    // Reply: distributor_name is the new ID (the System Code, SUB-00024).
    addDistributor: builder.mutation<any, IAddDistributorPayload>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.dms_apis.distributor.create_distributor',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Distributor', 'DistributorApproval'],
    }),
    // The ID never changes on edit.
    updateDistributor: builder.mutation<any, IUpdateDistributorPayload>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.dms_apis.distributor.modify_distributor',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Distributor', 'DistributorApproval'],
    }),
    getDistributorDetails: builder.query<RDistributorDetails, string>({
      query: distributor_id => ({
        url: `/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_distributor_details`,
        method: 'GET',
        params: { distributor_id },
      }),
      providesTags: ['Distributor'],
    }),
    checkStoreName: builder.query<
      { message: { exists: boolean; message?: string } },
      string
    >({
      query: store_name => ({
        url: '/method/salesforce_management.mobile_app_apis.dms_apis.store.check_store_name',
        method: 'GET',
        params: { store_name },
      }),
    }),
    // Answers approval_status "Pending" when the store waits for the RSM.
    addStore: builder.mutation<any, IAddStorePayload>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.dms_apis.store.create_store',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Store', 'StoreApproval'],
    }),
    // Saving a rejected store sends it back to the RSM (approval_status "Pending").
    updateStore: builder.mutation<ModifyStoreResponse, IUpdateStorePayload>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.dms_apis.store.modify_store',
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['Store', 'StoreApproval'],
    }),

    // ── New store approval ────────────────────────────────────────────────
    // Creator: own Pending and Rejected stores, with rejection_reason.
    getMyStoreApprovals: builder.query<RGetMyStoreApprovals, void>({
      query: () => ({
        url: `${STORE_APPROVAL_API}.get_my_store_approvals`,
        method: 'GET',
      }),
      providesTags: ['StoreApproval'],
    }),
    // RSM: stores of their zone waiting for approval, oldest first. Empty for
    // anyone who is not an RSM, which is how the app knows to show the screen.
    getStoresToApprove: builder.query<
      RGetStoresToApprove,
      { page?: number; page_size?: number; search?: string }
    >({
      query: ({ page = 1, page_size = 20, search = '' }) => ({
        url: `${STORE_APPROVAL_API}.get_stores_to_approve`,
        method: 'GET',
        params: { page, page_size, search },
      }),
      providesTags: ['StoreApproval'],
    }),
    approveStore: builder.mutation<RStoreApprovalAction, IApproveStore>({
      query: body => ({
        url: `${STORE_APPROVAL_API}.approve_store`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['StoreApproval', 'Store'],
    }),
    // A reason is required (at least 5 letters); the creator sees it.
    rejectStore: builder.mutation<RStoreApprovalAction, IRejectStore>({
      query: body => ({
        url: `${STORE_APPROVAL_API}.reject_store`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['StoreApproval', 'Store'],
    }),
    // ── New distributor approval (7.5.0, as for stores) ────────────────────
    // Field login: own Pending, Rejected and Edited distributors, newest first.
    getMyDistributorApprovals: builder.query<RGetMyDistributorApprovals, void>({
      query: () => ({
        url: `${DISTRIBUTOR_APPROVAL_API}.get_my_distributor_approvals`,
        method: 'GET',
      }),
      providesTags: ['DistributorApproval'],
    }),
    // RSM: distributors of their zones to check, oldest first. Empty for
    // anyone else, which is how the app knows to show the screen.
    getDistributorsToApprove: builder.query<
      RGetDistributorsToApprove,
      { page?: number; page_size?: number; search?: string }
    >({
      query: ({ page = 1, page_size = 20, search = '' }) => ({
        url: `${DISTRIBUTOR_APPROVAL_API}.get_distributors_to_approve`,
        method: 'GET',
        params: { page, page_size, search },
      }),
      providesTags: ['DistributorApproval'],
    }),
    approveDistributor: builder.mutation<
      RDistributorApprovalAction,
      IApproveDistributor
    >({
      query: body => ({
        url: `${DISTRIBUTOR_APPROVAL_API}.approve_distributor`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['DistributorApproval', 'Distributor'],
    }),
    // A reason is required (at least 5 letters); the sender sees it.
    rejectDistributor: builder.mutation<
      RDistributorApprovalAction,
      IRejectDistributor
    >({
      query: body => ({
        url: `${DISTRIBUTOR_APPROVAL_API}.reject_distributor`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['DistributorApproval', 'Distributor'],
    }),
    getStoreById: builder.query<GetStoreResponse, string>({
      query: id => ({
        url: `/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_store_details`,
        method: 'GET',
        params: {
          store_id: id,
        },
      }),
      providesTags: ['Store'],
    }),
    getStoreList: builder.query<
      RStoreList,
      {
        page_size?: string;
        page?: string;
        search?: string;
        include_subordinates: string;
        include_direct_subordinates: string;
        // "lat,lon": stores come nearest first, with distance_m / distance_km.
        current_location?: string;
      }
    >({
      query: ({
        page_size,
        page,
        search,
        include_direct_subordinates,
        include_subordinates,
        current_location,
      }) => ({
        url: `/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_store_by_owner`,
        method: 'GET',
        params: {
          page: page,
          page_size: page_size,
          search,
          include_direct_subordinates,
          include_subordinates,
          ...(current_location ? {current_location} : {}),
        },
      }),
      providesTags: ['Store'],
    }),
    getDistributorList: builder.query<
      RDistributorList,
      { page: number; page_size: number; status: string; search?: string }
    >({
      query: ({ page, page_size, status, search }) => ({
        url: `/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_distributor_by_owner`,
        method: 'GET',
        params: {
          page: page,
          page_size: page_size,
          search,
          // status: status,
        },
      }),
      providesTags: ['Distributor'],
    }),

    //GET REPORT
    getReport: builder.query<
      ReportResponse,
      {
        report_name: string;
        filters?: string;
        ignore_prepared_report?: string;
        are_default_filters?: string;
        zone_wise?: any;
        own_stores?: any;
      }
    >({
      query: ({
        report_name,
        filters,
        ignore_prepared_report,
        are_default_filters,
        zone_wise,
        own_stores,
      }) => ({
        url: `/method/frappe.desk.query_report.run`,
        method: 'GET',
        params: {
          report_name: report_name,
          filters: filters,
          ignore_prepared_report: ignore_prepared_report,
          are_default_filters: are_default_filters,
          zone_wise: zone_wise,
          own_stores: own_stores,
        },
      }),
    }),

    // ─── NEW: GET ASM DASHBOARD ───────────────────────────────────────────────
    // getAsmDashboard: builder.query<AsmDashboardResponse, AsmDashboardParams>({
    //   query: ({date, employee}: AsmDashboardParams) => ({
    //     url: `/method/salesforce_management.api.asm_dashboard.get_asm_dashboard`,
    //     method: 'GET',
    //     params: {
    //       date,
    //       employee,
    //     },
    //   }),
    //   // providesTags: ['Sales'],
    // }),

    //GET ATTENDANCE REPORT
    getAttendance: builder.query<
      AttendanceResponse,
      Pick<PaginationInfo, 'page' | 'page_size'>
    >({
      query: ({ page_size, page }) => ({
        url: `/method/salesforce_management.mobile_app_apis.attendence.get_attendence.get_attendance_records`,
        method: 'GET',
        params: {
          page: page,
          page_size: page_size,
        },
      }),
      providesTags: ['Attendance'],
    }),
    getAttendanceV2: builder.query<
      IAttendanceSummaryResponse,
      IGetAttendanceParams
    >({
      query: ({
        employee,
        from_date,
        to_date,
        status,
        limit = 20,
        offset = 0,
      }) => ({
        url: `/method/salesforce_management.mobile_app_apis.attendence.get_working_hours.fetch_working_hours`,
        method: 'GET',
        params: {
          employee,
          from_date,
          to_date,
          status,
          limit,
          offset,
        },
      }),
      providesTags: ['Attendance'],
    }),

    //Copy Pjp
    copyPjpToOtherEmp: builder.mutation<RCopyPjpSuccess, ICopyPjpRequest>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp.copy_pjp_to_employee',
        method: 'POST',
        body,
      }),
    }),
    getEmployeesToAssign: builder.query<RAssignEmployee, void>({
      query: () => ({
        url: `/method/salesforce_management.mobile_app_apis.pjp_apis.pjp.get_eligible_employees_for_pjp_copy`,
        method: 'GET',
        // params: {
        //   page: page,
        //   page_size: page_size,
        //   search,
        // },
      }),
    }),

    //Sales
    // from_date / to_date (YYYY-MM-DD) are sent for the Team tab only; without
    // them the server uses the 1st of this month to today.
    getSalesRepots: builder.query<
      RSalesReport,
      { view_type: string; from_date?: string; to_date?: string }
    >({
      query: ({ view_type, from_date, to_date }) => ({
        url: `/method/salesforce_management.mobile_app_apis.report_apis.report_apis.get_daily_secondary_report`,
        method: 'GET',
        params: {
          view_type: view_type,
          ...(from_date && to_date ? { from_date, to_date } : {}),
        },
      }),
    }),

    //Visibility Claim
    getVisibiltyClaimList: builder.query<RVisibilityClaimsList, void>({
      query: () => ({
        url: `/method/salesforce_management.mobile_app_apis.visibility_claim.visibility_claim_api.get_visibility_claims_list`,
        method: 'GET',
      }),
      providesTags: ['VC'],
    }),
    getVisibilityClaimDetail: builder.query<any, { claim_id: string }>({
      query: ({ claim_id }) => ({
        url: `/method/salesforce_management.mobile_app_apis.visibility_claim.visibility_claim_api.get_visibility_claim_details`,
        method: 'GET',
        params: { claim_id },
      }),
      providesTags: ['VC'],
    }),
    createVisibilityClaim: builder.mutation<any, IVisivilityClaim>({
      query: body => ({
        url: `/method/salesforce_management.mobile_app_apis.visibility_claim.visibility_claim_api.create_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VC'],
    }),
    submitVisibilityClaim: builder.mutation<any, { claim_id: string }>({
      query: body => ({
        url: `/method/salesforce_management.mobile_app_apis.visibility_claim.visibility_claim_api.submit_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VC'],
    }),
    cancelVisibilityClaim: builder.mutation<any, { claim_id: string }>({
      query: body => ({
        url: `/method/salesforce_management.mobile_app_apis.visibility_claim.visibility_claim_api.cancel_visibility_claim`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['VC'],
    }),

    //City
    createNewCity: builder.mutation<any, ICity>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.dms_apis.city.create_city',
        method: 'POST',
        body,
      }),
    }),

    //Location
    getLocationTracker: builder.query<RLocationTracker, void>({
      query: () => ({
        url: `/method/salesforce_management.mobile_app_apis.location.location.is_location_sharing_enabled`,
        method: 'GET',
      }),
      providesTags: ['PJP'],
    }),
    startPjp: builder.mutation<any, LocationPayload>({
      query: body => ({
        url: `/method/salesforce_management.mobile_app_apis.location.location.start_sharing`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    endPjp: builder.mutation<any, LocationPayload>({
      query: body => ({
        url: `/method/salesforce_management.mobile_app_apis.location.location.stop_sharing`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),

    // Staying out tonight on a PJP started as "back home today" (7.5.0).
    markOutstation: builder.mutation<
      {message: {status: string; message?: string}},
      MarkOutstationRequest
    >({
      query: body => ({
        url: '/method/salesforce_automation.mobile_app_apis.pjp_apis.pjp.mark_outstation',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),

    // ─── ASM DASHBOARD APIs ───────────────────────────────────────────────────

    // Legacy combined dashboard endpoint
    getAsmDashboard: builder.query<
      AsmDashboardResponse,
      AsmDashboardParams & {
        store_type?: string;
        zone?: string;
      }
    >({
      query: ({
        date,
        employee,
        store_type,
        zone,
        from_date,
        to_date,
      }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.get_asm_dashboard`,
        method: 'GET',
        params: {
          ...(date ? { date } : {}),
          employee,
          ...(from_date ? { from_date } : {}),
          ...(to_date ? { to_date } : {}),
          ...(store_type ? { store_type } : {}),
          ...(zone ? { zone } : {}),
        },
      }),
    }),

    // API 1 — Get Zones & Store Types (filter dropdowns)
    getAsmZones: builder.query<
      {
        message: {
          success: boolean;
          zones: string[];
          store_types: { name: string; store_type: string }[];
        };
      },
      { employee: string }
    >({
      query: ({ employee }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_zones`,
        method: 'GET',
        params: { employee },
      }),
    }),

    // API 2 — ASM Overview Card
    getAsmOverview: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          role_code: string;
          data: {
            employee_id: string;
            employee_name: string;
            designation: string;
            attendance_status: string;
            check_in_time: string | null;
            check_out_time: string | null;
            team_size: number;
            so_count: number;
            isr_count: number;
            outlets_planned: number;
            outlets_visited: number;
            outlets_completed: number;
            outlets_pending: number;
            completion_rate: number;
            orders_today: number;
            order_value: number;
            orders_delivered: number;
            orders_pending: number;
            delivery_rate: number;
            store_created: number;
            store_created_success: number;
          };
        };
      },
      { date: string; employee: string; zone?: string; store_type?: string }
    >({
      query: ({ date, employee, zone, store_type }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_asm_overview`,
        method: 'GET',
        params: { date, employee, zone, store_type },
      }),
    }),

    // API 3 — Key Metrics Cards
    getAsmKeyMetrics: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          data: {
            team_size: number;
            team_present: number;
            team_absent: number;
            attendance_rate: number;
            outlets_planned: number;
            outlets_visited: number;
            outlets_pending: number;
            visit_rate: number;
            orders_today: number;
            order_value: number;
            orders_delivered: number;
            delivery_rate: number;
            store_created: number;
            store_created_success: number;
          };
        };
      },
      { date: string; employee: string }
    >({
      query: ({ date, employee }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_key_metrics`,
        method: 'GET',
        params: { date, employee },
      }),
    }),

    // API 4 — Store Created Card
    getAsmStoreCreated: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          data: { created: number; successful: number };
        };
      },
      { date: string; employee: string }
    >({
      query: ({ date, employee }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_store_created`,
        method: 'GET',
        params: { date, employee },
      }),
    }),

    // API 5 — Store Planning Section
    getAsmStorePlanning: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          data: {
            planned: number;
            visited: number;
            completed: number;
            pending: number;
            completion_rate: number;
          };
        };
      },
      { date: string; employee: string }
    >({
      query: ({ date, employee }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_store_planning`,
        method: 'GET',
        params: { date, employee },
      }),
    }),

    // API 6 — Business Generated Section
    getAsmBusinessGenerated: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          data: {
            total_orders: number;
            draft_orders: number;
            order_value: number;
            orders_delivered: number;
            orders_pending: number;
            delivery_rate: number;
            avg_order_value: number;
          };
        };
      },
      { date: string; employee: string }
    >({
      query: ({ date, employee }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_business_generated`,
        method: 'GET',
        params: { date, employee },
      }),
    }),

    // API 7 — Today's Orders List
    getAsmOrderStatus: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          data: {
            order_id: string;
            /** YYYY-MM-DD; shown next to the time when the dates differ. */
            date?: string;
            time: string;
            salesperson: string;
            store: string;
            order_value: number;
            items: number;
            status: string;
            workflow_state: string;
            docstatus: number;
            payment: string;
            delivery_status: string;
            delivery_display_status: string;
          }[];
        };
      },
      { employee: string } & AsmPeriodParams
    >({
      query: ({ employee, ...period }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_order_status`,
        method: 'GET',
        params: { employee, ...asmPeriodParams(period) },
      }),
    }),

    // API 8 — Team Performance List
    getAsmTeamPerformance: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          data: {
            employee_id: string;
            employee_name: string;
            initials: string;
            role: string;
            designation: string;
            reports_to?: string;
            attendance_status: string;
            check_in_time: string | null;
            check_out_time?: string | null;
            outlets_planned: number;
            outlets_visited: number;
            outlets_completed?: number;
            outlets_pending: number;
            completion_rate: number;
            orders: number;
            order_value: number;
            orders_delivered?: number;
            orders_pending?: number;
            store_created?: number;
            store_created_success?: number;
            avg_order_size?: number;
            conversion_rate?: number;
          }[];
        };
      },
      { date: string; employee: string }
    >({
      query: ({ date, employee }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_team_performance`,
        method: 'GET',
        params: { date, employee },
      }),
    }),

    // API 9 — Attendance Tab
    getAsmAttendanceTab: builder.query<
      {
        message: AsmAttendanceResponse;
      },
      {
        employee: string;
        month?: number;
        year?: number;
        from_date?: string;
        to_date?: string;
        from_month?: number;
        to_month?: number;
        date?: string;
      }
    >({
      query: params => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_attendance_tab`,
        method: 'GET',
        params,
      }),
      providesTags: ['Attendance'],
    }),

    // "My month" on Home for someone without a team: their own visits,
    // orders and attendance for a month or dates. Lives in
    // salesforce_automation only (not salesforce_management).
    getMyMonth: builder.query<
      { message: MyMonthResponse },
      { month?: number; year?: number; from_date?: string; to_date?: string }
    >({
      query: params => ({
        url: `/method/salesforce_automation.api.asm_dashboard.api_get_my_month`,
        method: 'GET',
        params,
      }),
      providesTags: ['Attendance'],
    }),

    // API 10 — Daily PJP Tab
    getAsmDailyPjpTab: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          summary: {
            total_planned: number;
            total_visited: number;
            total_completed: number;
            total_pending: number;
            completion_rate: number;
          };
          records: {
            employee_id: string;
            employee_name: string;
            initials: string;
            designation: string;
            role: string;
            attendance_status: string;
            planned: number;
            visited: number;
            completed: number;
            pending: number;
            completion_rate: number;
            store_visits: {
              store_id: string;
              store_name: string;
              store_type: string;
              check_in_time: string | null;
              check_out_time: string | null;
              spent_time: string | null;
              visit_status: string;
            }[];
          }[];
        };
      },
      { date: string; employee: string }
    >({
      query: ({ date, employee }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_daily_pjp_tab`,
        method: 'GET',
        params: { date, employee },
      }),
    }),

    // API 11 — PJP Target vs Achievement (Monthly)
    getAsmPjpTargetVsAchievement: builder.query<
      {
        message: {
          success: boolean;
          period: { month: number; year: number; from: string; to: string };
          summary: {
            total_planned: number;
            total_visited: number;
            total_unplanned?: number;
            achievement_rate: number;
          };
          records: {
            employee_id: string;
            employee_name: string;
            designation: string;
            role: string;
            total_planned: number;
            total_visited: number;
            total_completed: number;
            achievement_rate: number;
          }[];
        };
      },
      {
        employee: string;
        month?: number;
        year?: number;
        from_date?: string;
        to_date?: string;
        from_month?: number;
        to_month?: number;
      }
    >({
      query: params => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_pjp_target_vs_achievement`,
        method: 'GET',
        params,
      }),
    }),

    // API 12 — Target vs Achievement — PO vs SO (Monthly)
    getAsmTargetVsAchievement: builder.query<
      {
        message: {
          success: boolean;
          period: { month: number; year: number; from: string; to: string };
          summary: {
            total_target: number;
            total_so: number;
            achievement_pct: number;
          };
          records: {
            employee_id: string;
            employee_name: string;
            designation: string;
            role: string;
            target_amount: number;
            achieved_from_primary: number;
            so_total: number;
            achievement_pct: number;
          }[];
        };
      },
      {
        employee: string;
        month?: number;
        year?: number;
        from_date?: string;
        to_date?: string;
        from_month?: number;
        to_month?: number;
      }
    >({
      query: params => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_target_vs_achievement`,
        method: 'GET',
        params,
      }),
    }),

    // API 13 — Order Detail Page
    getAsmOrderDetail: builder.query<
      {
        message: {
          success: boolean;
          order: {
            order_id: string;
            date: string;
            customer: string;
            store: string;
            salesperson: string;
            status: string;
            workflow_state: string;
            docstatus: number;
            delivery_status: string;
            delivery_display_status: string;
            billing_status: string;
            grand_total: number;
            total_qty: number;
            delivery_date: string;
            po_no: string;
            remarks: string;
            distributor_name: string;
          };
          items: {
            item_code: string;
            item_name: string;
            qty: number;
            uom: string;
            rate: number;
            amount: number;
            delivered_qty: number;
            description: string;
          }[];
        };
      },
      { order_id: string }
    >({
      query: ({ order_id }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_order_detail?order_id=${order_id}`,
        method: 'GET',
      }),
    }),

    // API 14 — Team Detail Page
    getAsmTeamDetail: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          employee: {
            employee_id: string;
            employee_name: string;
            designation: string;
            attendance_status: string;
            check_in_time: string | null;
            check_out_time: string | null;
          };
          is_range?: boolean | 0 | 1;
          from_date?: string;
          to_date?: string;
          /** total_store counts planned stores only. */
          summary: {
            total_store: number;
            visited: number;
            pending: number;
            unplanned?: number;
          };
          orders_summary: {
            orders: number;
            draft: number;
            draft_value?: number;
            order_value: number;
            total_items: number;
            delivered: number;
            pending: number;
          };
          store_list: {
            store_id: string;
            store_name: string;
            store_type: string;
            zone: string;
            city: string;
            status: string;
            check_in_time: string | null;
            check_out_time: string | null;
            spent_time: string | null;
            pjp_store_time: string | null;
            // Two dates: these instead of the check-in time.
            planned_days?: number;
            visited_days?: number;
            last_visit?: string | null;
            is_unplanned?: 0 | 1 | boolean;
          }[];
        };
      },
      { employee: string } & AsmPeriodParams
    >({
      query: ({ employee, ...period }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_team_detail`,
        method: 'GET',
        params: { employee, ...asmPeriodParams(period) },
      }),
    }),

    // API 15 — Store Detail Page
    getAsmStoreDetail: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          is_range?: boolean | 0 | 1;
          from_date?: string;
          to_date?: string;
          store: {
            store_id: string;
            store_name: string;
            store_type: string;
            zone: string;
            city: string;
            address: string;
            gst_no: string;
            pan_no: string;
            status: string;
          };
          visit_info: {
            date?: string;
            employee: string;
            employee_name: string;
            check_in_time: string | null;
            check_out_time: string | null;
            spent_time: string | null;
            location: string;
          }[];
          orders: {
            order_id: string;
            date?: string;
            time: string;
            grand_total: number;
            total_qty: number;
            item_count: number;
            status: string;
            workflow_state: string;
            docstatus: number;
            delivery_display_status: string;
          }[];
        };
      },
      { store_id: string; employee?: string } & Omit<AsmPeriodParams, 'store_type'>
    >({
      query: ({ store_id, employee, ...period }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_store_detail`,
        method: 'GET',
        params: { store_id, employee, ...asmPeriodParams(period) },
      }),
    }),

    // API 16 — Detail By User Page
    getAsmUserDetail: builder.query<
      {
        message: {
          success: boolean;
          date: string;
          is_range?: boolean | 0 | 1;
          from_date?: string;
          to_date?: string;
          employee: {
            employee_id: string;
            employee_name: string;
            designation: string;
            attendance_status: string;
            check_in_time: string | null;
            check_out_time: string | null;
          };
          pjp_summary: {
            planned: number;
            visited: number;
            completed: number;
            pending: number;
          };
          orders_summary: {
            orders: number;
            draft: number;
            draft_value?: number;
            order_value: number;
            total_items: number;
            delivered: number;
            pending: number;
          };
          stores_created: { created: number; successful: number };
          orders: {
            order_id: string;
            date?: string;
            time: string;
            store: string;
            grand_total: number;
            total_qty: number;
            status: string;
            delivery_display_status: string;
            docstatus: number;
          }[];
          visits: {
            date?: string;
            store_id: string;
            store_name: string;
            store_type: string;
            zone: string;
            check_in_time: string | null;
            check_out_time: string | null;
            spent_time: string | null;
          }[];
        };
      },
      { employee: string } & AsmPeriodParams
    >({
      query: ({ employee, ...period }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.api_get_user_detail`,
        method: 'GET',
        params: { employee, ...asmPeriodParams(period) },
      }),
    }),

    getStoresByLocation: builder.query<
      {
        message: {
          status: string;
          radius_meters: number;
          total: number;
          stores: {
            name: string; // store ID e.g. "22000-9410"
            store_name: string;
            store_type: string;
            store_category: string;
            zone: string;
            state: string;
            city: string;
            pin_code: string;
            address: string;
            distributor: string;
            beat: string;
            status: string;
            pan_no: string | null;
            gst_no: string;
            store_street_address: string | null;
            start_time: string;
            end_time: string;
            weekly_off: string;
            latitude: number;
            longitude: number;
            distance_meters: number;
            store_image: string;
            store_owner_name: string;
          }[];
        };
      },
      { latitude: number; longitude: number; radius?: number }
    >({
      query: ({ latitude, longitude, radius = 500 }) => ({
        url: `/method/salesforce_management.mobile_app_apis.dms_apis.store.get_nearby_stores`,
        method: 'GET',
        params: { latitude, longitude, radius },
      }),
    }),
    //TARGET VS achievement
    getEmployeeTargets: builder.query<
      RGetEmployeeTargets,
      IGetEmployeeTargetsParams
    >({
      query: ({ month, year }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.get_employee_targets`,
        method: 'POST',
        body: { month, year },
      }),
    }),

    // Targets are set only from the beat plan Excel on the desk
    // (Daily PJP -> Monthly Beat Plan, SO Targets sheet). The server rejects
    // set_employee_targets / set_global_targets, so the app has no write call.

    // API 3 — Fetch SO stats for a date range
    // Use data.message.value for total SO achievement (₹)
    getSoStats: builder.query<RGetSoStats, ISoStatsParams>({
      query: ({ from_date, to_date }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.get_so_stats`,
        method: 'POST',
        body: { from_date, to_date },
      }),
      providesTags: ['SO'],
    }),

    // API 4 — Fetch DDN stats for a date range
    // Use data.message.value for total DDN achievement (₹)
    // fill_rate = (del_qty / ord_qty) × 100
    getDdnStats: builder.query<RGetDdnStats, IDdnStatsParams>({
      query: ({ from_date, to_date, zone, store }) => ({
        url: `/method/salesforce_management.api.asm_dashboard.get_ddn_stats`,
        method: 'POST',
        body: {
          from_date,
          to_date,
          ...(zone ? { zone } : {}),
          ...(store ? { store } : {}),
        },
      }),
    }),

    //Distributor Delivery Note
    getDeliveryNotesList: builder.query<
      RDistributorDeliveryNoteList,
      {
        page: number;
        page_size: number;
        status?: string;
        from_date?: string;
        to_date?: string;
        search?: string;
      }
    >({
      query: ({ page, page_size, status, from_date, to_date, search }) => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.delivery_note_mobile_api.get_delivery_notes_list',
        method: 'GET',
        params: {
          page,
          page_size,
          ...(status ? { status } : {}),
          ...(from_date ? { from_date } : {}),
          ...(to_date ? { to_date } : {}),
          ...(search ? { search } : {}),
        },
      }),
      providesTags: ['SO'],
    }),
    getDeliveryNoteById: builder.query<DeliveryNoteResponse, string>({
      query: id => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.delivery_note_mobile_api.get_delivery_note_details',
        method: 'GET',
        params: {
          delivery_note_id: id,
        },
      }),
      providesTags: ['SO'],
    }),
    // ─── STOCK MANAGEMENT APIs ────────────────────────────────────────────────

    // Stock A — Get Items with Current Stock
    // Call this first to show the item list before employee enters physical count.
    getStockItems: builder.query<RGetStockItems, { store: string }>({
      query: ({ store }) => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.stock_api.get_items',
        method: 'GET',
        params: { store },
      }),
      providesTags: ['Stock'],
    }),

    // Stock B — Submit Physical Stock Count
    // ⚠ items must be sent as a JSON string (use JSON.stringify on the items array before passing).
    // On success returns { message: true }.
    // If an item was already submitted today, returns a warning but remaining items still process.
    createStockBalance: builder.mutation<
      RCreateStockBalance,
      ICreateStockBalance
    >({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.stock_api.create_stock_balance',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Stock'],
    }),

    // Stock C — Get Stock Dashboard
    // Only items with activity or stock are returned (zero-zero items filtered out).
    // Mobile flow: getStockItems → employee counts → createStockBalance → getStoreStockStatus
    getStoreStockStatus: builder.query<RGetStoreStockStatus, { store: string }>({
      query: ({ store }) => {
        return {
          url: `/method/salesforce_management.mobile_app_apis.pjp_apis.stock_api.get_store_stock_status`,
          method: 'GET',
          params: { store },
        };
      },
      providesTags: ['Stock', 'SO', 'Store'],
    }),

    // ─── NON-PJP ACTIVITY ATTENDANCE APIs ────────────────────────────────────

    // Activity A — Get Activity Locations
    // Fetches all permanently saved Office/Event locations for the mobile dropdown.
    getActivityLocations: builder.query<RGetActivityLocations, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.activity_attendance_api.get_activity_locations',
        method: 'GET',
      }),
      providesTags: ['Activity'],
    }),

    // Activity B — Create Activity Location
    // Creates a new permanent location in the master database.
    createActivityLocation: builder.mutation<
      RCreateActivityLocation,
      ICreateActivityLocation
    >({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.activity_attendance_api.create_activity_location',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Activity'],
    }),

    // Activity C — Check-In (Activity)
    // Validates geofence, uploads selfie, logs check-in, creates "Present" Attendance in HRMS.
    // Auto-checkout at 11:50 PM if employee forgets to check out.
    // Check-in and status live in salesforce_automation (meeting_mode,
    // auto_checkout).
    activityCheckIn: builder.mutation<RActivityCheckIn, IActivityCheckIn>({
      query: body => ({
        url: '/method/salesforce_automation.mobile_app_apis.pjp_apis.activity_attendance_api.mobile_activity_checkin',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Activity'],
    }),

    // Activity D — Check-Out (Activity)
    activityCheckOut: builder.mutation<RActivityCheckOut, IActivityCheckOut>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.activity_attendance_api.mobile_activity_checkout',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Activity'],
    }),
    // Activity E — Get Activity Check-In Status
    // Returns current check-in state for the employee (checked in or not).
    getActivityCheckInStatus: builder.query<RGetActivityCheckInStatus, void>({
      query: () => ({
        url: '/method/salesforce_automation.mobile_app_apis.pjp_apis.activity_attendance_api.get_activity_checkin_status',
        method: 'GET',
      }),
      providesTags: ['Activity'],
    }),

    // Activity F — Add Activity Location Image
    addActivityLocationImage: builder.mutation<RAddActivityLocationImage, IAddActivityLocationImage>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.activity_attendance_api.add_activity_location_image',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Activity'],
    }),

    // Weekly Off
    markDayOff: builder.mutation<RMarkDayOff, IMarkDayOff>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.attendence.weekly_off.mark_weekly_off',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    cancelDayOff: builder.mutation<RCancelDayOff, ICancelDayOff>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.attendence.weekly_off.cancel_weekly_off',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PJP'],
    }),
    getDayOffs: builder.query<
      RGetDayOffs,
      { from_date?: string; to_date?: string }
    >({
      query: ({ from_date, to_date } = {}) => ({
        url: '/method/salesforce_management.mobile_app_apis.attendence.weekly_off.get_weekly_offs',
        method: 'GET',
        params: {
          ...(from_date ? { from_date } : {}),
          ...(to_date ? { to_date } : {}),
        },
      }),
      providesTags: ['PJP'],
    }),

    getLiveWorkingHours: builder.query<RGetLiveWorkingHours, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.pjp_workflow.get_live_working_hours',
        method: 'GET',
      }),
    }),

    // Fetch all active team employees (for manager's subordinate dropdown)
    getTeamEmployees: builder.query<RGetTeamEmployees, void>({
      query: () => ({
        url: '/method/salesforce_management.api.asm_dashboard.get_team_employees',
        method: 'GET',
      }),
    }),
    // Fetch employee targets for a specific employee + month/year
    getEmployeeTargetsForEmp: builder.query<
      RGetEmployeeTargetsWithEmp,
      IGetEmployeeTargetsWithEmpParams
    >({
      query: ({ month, year, employee }) => ({
        url: '/method/salesforce_management.api.asm_dashboard.get_employee_targets',
        method: 'POST',
        body: {
          ...(month !== undefined ? { month } : {}),
          ...(year !== undefined ? { year } : {}),
          employee,
        },
      }),
      providesTags: ['SO', 'Stock', 'Activity'],
    }),

    // Target achievement summary (aggregated SO + DDN vs targets)
    getTargetAchievementSummary: builder.query<
      RGetTargetAchievementSummary,
      IGetTargetAchievementSummaryParams
    >({
      query: ({ from_date, to_date, employee }) => ({
        url: '/method/salesforce_management.api.asm_dashboard.get_target_achievement_summary',
        method: 'POST',
        body: {
          ...(from_date ? { from_date } : {}),
          ...(to_date ? { to_date } : {}),
          ...(employee ? { employee } : {}),
        },
      }),
      providesTags: ['SO', 'Stock', 'Activity'],
    }),

    // ─────────────────────────────────────────────────────────────────────────────
    // LATE CHECK-IN APPROVAL ADDITIONS FOR baseApi.ts
    // ─────────────────────────────────────────────────────────────────────────────

    // LateCheckin A — Request Late Check-In Permission (Employee Action)
    // Employee calls this when mobile_check_in returns a "past 10:30 AM" error.
    // Monthly limit is 3 requests; duplicate pending/approved requests are blocked.
    requestLateCheckin: builder.mutation<RRequestLateCheckin, IRequestLateCheckin>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.late_checkin_api.request_late_checkin_approval',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['LateCheckin'],
    }),

    // LateCheckin B — Get Pending Late Check-In Requests (Manager Action)
    // Returns all pending requests from the manager's direct reports.
    getPendingLateApprovals: builder.query<RGetPendingLateApprovals, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.late_checkin_api.get_pending_late_approvals',
        method: 'GET',
      }),
      providesTags: ['LateCheckin'],
    }),

    // LateCheckin C — Approve or Reject a Late Check-In Request (Manager Action)
    // Once approved, the employee can immediately retry mobile_check_in.
    approveRejectLateCheckin: builder.mutation<RApproveRejectLateCheckin, IApproveRejectLateCheckin>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.late_checkin_api.approve_reject_late_checkin',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['LateCheckin'],
    }),

    // ── PJP reopen (manager approval), only for today's PJP ──────────────────
    // Employee: status of today's reopen request (can_request / data.status).
    getMyPjpReopenStatus: builder.query<RGetMyPjpReopenStatus, void>({
      query: () => ({
        url: `${PJP_REOPEN_API}.get_my_pjp_reopen_status`,
        method: 'GET',
      }),
      providesTags: ['PjpReopen'],
    }),

    // Employee: ask the manager to reopen today's ended PJP.
    requestPjpReopen: builder.mutation<RRequestPjpReopen, { reason: string }>({
      query: body => ({
        url: `${PJP_REOPEN_API}.request_pjp_reopen`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PjpReopen'],
    }),

    // Manager (ASM / RSM): reopen requests from the last `days` days.
    getPjpReopenRequests: builder.query<RGetPjpReopenRequests, { days?: number } | void>({
      query: args => ({
        url: `${PJP_REOPEN_API}.get_pjp_reopen_requests`,
        method: 'GET',
        params: { days: (args && args.days) ?? 7 },
      }),
      providesTags: ['PjpReopen'],
    }),

    // Manager: approve or reject. A remark is required to reject.
    decidePjpReopen: builder.mutation<RDecidePjpReopen, IDecidePjpReopen>({
      query: body => ({
        url: `${PJP_REOPEN_API}.decide_pjp_reopen`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PjpReopen', 'PJP'],
    }),

    // ── Sunday / holiday work (manager approval before Start PJP) ───────────
    // Employee: status of one day (default today).
    getHolidayWorkStatus: builder.query<
      RGetHolidayWorkStatus,
      { date?: string } | void
    >({
      query: args => ({
        url: `${HOLIDAY_WORK_API}.get_holiday_work_status`,
        method: 'GET',
        params: args && args.date ? { date: args.date } : undefined,
      }),
      providesTags: ['HolidayWork'],
    }),

    // Employee: one status per Sunday / holiday from today (max 45 days).
    getMyDaysOff: builder.query<RGetMyDaysOff, { days?: number } | void>({
      query: args => ({
        url: `${HOLIDAY_WORK_API}.get_my_days_off`,
        method: 'GET',
        params: { days: (args && args.days) ?? 45 },
      }),
      providesTags: ['HolidayWork'],
    }),

    // Employee: ask to work on a day off (today or up to 45 days ahead).
    requestHolidayWork: builder.mutation<RRequestHolidayWork, IRequestHolidayWork>({
      query: body => ({
        url: `${HOLIDAY_WORK_API}.request_holiday_work`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['HolidayWork', 'PJP'],
    }),

    // Employee: withdraw own Pending request.
    cancelHolidayWork: builder.mutation<RHolidayWorkAction, { request_id: string }>({
      query: body => ({
        url: `${HOLIDAY_WORK_API}.cancel_holiday_work`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['HolidayWork', 'PJP'],
    }),

    // Employee: own requests, newest first.
    getMyHolidayWorkRequests: builder.query<
      RGetHolidayWorkRequests,
      { days?: number } | void
    >({
      query: args => ({
        url: `${HOLIDAY_WORK_API}.get_my_holiday_work_requests`,
        method: 'GET',
        params: { days: (args && args.days) ?? 60 },
      }),
      providesTags: ['HolidayWork'],
    }),

    // Manager: team's requests. Empty status = all.
    getHolidayWorkRequests: builder.query<
      RGetHolidayWorkRequests,
      { status?: string; days?: number } | void
    >({
      query: args => ({
        url: `${HOLIDAY_WORK_API}.get_holiday_work_requests`,
        method: 'GET',
        params: {
          status: (args && args.status) ?? '',
          days: (args && args.days) ?? 30,
        },
      }),
      providesTags: ['HolidayWork'],
    }),

    // Manager: approve or reject. A remark is required to reject.
    decideHolidayWork: builder.mutation<RHolidayWorkAction, IDecideHolidayWork>({
      query: body => ({
        url: `${HOLIDAY_WORK_API}.decide_holiday_work`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['HolidayWork'],
    }),

    // ── Leave (manager in the app, then HR on the website) ──────────────────────────────────────
    // data.balances: one row each for Casual / Privilege Leave.
    // data.leave_types: the three types for the Apply screen.
    getLeaveBalances: builder.query<RGetLeaveBalances, void>({
      query: () => ({ url: `${LEAVE_API}.get_leave_balances`, method: 'GET' }),
      providesTags: ['Leave'],
    }),

    // On error, show `message` exactly: it says what to do.
    applyLeave: builder.mutation<RLeaveAction, IApplyLeave>({
      query: body => ({
        url: `${LEAVE_API}.apply_leave`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Leave'],
    }),

    getMyLeaves: builder.query<RGetMyLeaves, void>({
      query: () => ({ url: `${LEAVE_API}.get_my_leaves`, method: 'GET' }),
      providesTags: ['Leave'],
    }),

    // Withdraw a leave still waiting (status "Open").
    cancelLeave: builder.mutation<RLeaveAction, { leave_application_id: string }>({
      query: body => ({
        url: `${LEAVE_API}.cancel_leave`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Leave'],
    }),

    // Managers: team leave at the manager step. HR users also get every leave
    // at the HR step; the app drops those (managerStepRows): HR is website-only.
    getPendingLeaveApprovals: builder.query<RGetPendingLeaveApprovals, void>({
      query: () => ({
        url: `${LEAVE_API}.get_pending_leave_approvals`,
        method: 'GET',
      }),
      providesTags: ['Leave'],
    }),

    approveLeave: builder.mutation<RLeaveAction, { leave_application_id: string }>({
      query: body => ({
        url: `${LEAVE_API}.approve_leave`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Leave'],
    }),

    // A reason is required to reject.
    rejectLeave: builder.mutation<
      RLeaveAction,
      { leave_application_id: string; reason: string }
    >({
      query: body => ({
        url: `${LEAVE_API}.reject_leave`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Leave'],
    }),

    // ── Direct attendance (RSM) ─────────────────────────────────────────────
    // allowed: show the Attendance card at all. Then can_check_in /
    // can_check_out / already_marked say what to show.
    getDirectAttendanceStatus: builder.query<RGetDirectAttendanceStatus, void>({
      query: () => ({
        url: `${DIRECT_ATTENDANCE_API}.get_status`,
        method: 'GET',
      }),
      providesTags: ['DirectAttendance'],
    }),

    // Answers success: false with HTTP 200 on refusal; a double tap within
    // 2 minutes is answered success with data.duplicate.
    directCheckIn: builder.mutation<RDirectAttendanceAction, IDirectCheckIn>({
      query: body => ({
        url: `${DIRECT_ATTENDANCE_API}.check_in`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['DirectAttendance', 'PJP', 'Attendance'],
    }),

    directCheckOut: builder.mutation<RDirectAttendanceAction, IDirectCheckOut>({
      query: body => ({
        url: `${DIRECT_ATTENDANCE_API}.check_out`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['DirectAttendance', 'PJP', 'Attendance'],
    }),
  }),
});

export const {
  // PJP Workflow
  useGetPjpNextActionQuery,
  useLazyGetPjpNextActionQuery,
  useFetchPjpNextActionMutation,
  //Daily PJP Activity Check-in ---
  usePjpInitializeMutation,
  useLocationVerificationMutation,
  useAddCheckInMutation,
  useMarkActivityMutation,
  useCheckOutMutation,
  //Sales Order
  useAddSaleOrderMutation,
  useCreateSalesOrderWithStockMutation,
  useAmendSaleOrderMutation,
  useCancelSaleOrderMutation,
  useGetSalesOrderListQuery,
  useGetSalesOrderByIdQuery,
  useSubmitSaleOrderMutation,
  useUpdateSaleOrderMutation,
  //Purchase Order
  useCreatePurchaseOrderMutation,
  useAmendPurchaseOrderMutation,
  useCancelPurchaseOrderMutation,
  useSubmitPurchaseOrderMutation,
  useGetPurchaseOrderByIdQuery,
  useGetPurchaseOrderListQuery,
  useGetSalesPurchaseCountQuery,
  //PJP
  useGetDailyPjpListQuery,
  useLazyGetDailyPjpListQuery,
  useGetUpcomingPjpsQuery,
  useGetCompletedPjpsQuery,
  useGetDailyPjpByIdQuery,
  useGetLastPjpStoresQuery,
  useUpdateDailyPjpMutation,
  useAddDailyPjpMutation,
  useGetPjpDailyStoresForEditQuery,
  useLazyGetPjpDailyStoresForEditQuery,
  useGetProdCountQuery,
  useUpdatePjpRouteMutation,
  useLazyGetLastPjpStoresQuery,

  //Partner
  useGetStoreListQuery,
  useGetDistributorListQuery,
  useAddDistributorMutation,
  useUpdateDistributorMutation,
  useGetDistributorDetailsQuery,
  useAddStoreMutation,
  useUpdateStoreMutation,
  useGetStoreByIdQuery,
  useCheckStoreNameQuery,
  // New store approval
  useGetMyStoreApprovalsQuery,
  useGetStoresToApproveQuery,
  useApproveStoreMutation,
  useRejectStoreMutation,
  //Report
  useGetReportQuery,
  //ASM Dashboard
  useGetAsmDashboardQuery,
  useGetAsmZonesQuery,
  useGetAsmOverviewQuery,
  useGetAsmKeyMetricsQuery,
  useGetAsmStoreCreatedQuery,
  useGetAsmStorePlanningQuery,
  useGetAsmBusinessGeneratedQuery,
  useGetAsmOrderStatusQuery,
  useGetAsmTeamPerformanceQuery,
  useGetAsmAttendanceTabQuery,
  useGetMyMonthQuery,
  useGetAsmDailyPjpTabQuery,
  useGetAsmPjpTargetVsAchievementQuery,
  useGetAsmTargetVsAchievementQuery,
  useGetAsmOrderDetailQuery,
  useGetAsmTeamDetailQuery,
  useGetAsmStoreDetailQuery,
  useGetAsmUserDetailQuery,
  //Attendance
  useGetAttendanceQuery,
  useGetAttendanceV2Query,
  //Copy PJP
  useCopyPjpToOtherEmpMutation,
  useGetEmployeesToAssignQuery,

  //Sales
  useGetSalesRepotsQuery,

  //Visibility Claim
  useGetVisibiltyClaimListQuery,
  useGetVisibilityClaimDetailQuery,
  useCreateVisibilityClaimMutation,
  useSubmitVisibilityClaimMutation,
  useCancelVisibilityClaimMutation,

  //City
  useCreateNewCityMutation,

  //Location
  useGetLocationTrackerQuery,
  useStartPjpMutation,
  useEndPjpMutation,
  useMarkOutstationMutation,
  useGetMyDistributorApprovalsQuery,
  useGetDistributorsToApproveQuery,
  useApproveDistributorMutation,
  useRejectDistributorMutation,
  useGetStoresByLocationQuery,

  // TARGETVSACHIEVMENT
  useGetEmployeeTargetsQuery,
  useGetSoStatsQuery,
  useGetDdnStatsQuery,

  //Distributor Delivery Note
  useGetDeliveryNotesListQuery,
  useGetDeliveryNoteByIdQuery,

  // Stock Management
  useGetStockItemsQuery,
  useCreateStockBalanceMutation,
  useGetStoreStockStatusQuery,
  // Activity Attendance
  useGetActivityLocationsQuery,
  useCreateActivityLocationMutation,
  useActivityCheckInMutation,
  useActivityCheckOutMutation,
  useGetActivityCheckInStatusQuery,
  useAddActivityLocationImageMutation,

  // Weekly Off
  useMarkDayOffMutation,
  useCancelDayOffMutation,
  useGetDayOffsQuery,
  useLazyGetDayOffsQuery,
  useGetLiveWorkingHoursQuery,
  useLazyGetLiveWorkingHoursQuery,

  // Target Management
  useGetTeamEmployeesQuery,
  useGetEmployeeTargetsForEmpQuery,
  useLazyGetEmployeeTargetsForEmpQuery,
  useGetTargetAchievementSummaryQuery,
  useLazyGetTargetAchievementSummaryQuery,

  //   // Late Check-In Approval
  useRequestLateCheckinMutation,
  useGetPendingLateApprovalsQuery,
  useApproveRejectLateCheckinMutation,
  // PJP reopen
  useGetMyPjpReopenStatusQuery,
  useRequestPjpReopenMutation,
  useGetPjpReopenRequestsQuery,
  useDecidePjpReopenMutation,
  // Sunday / holiday work
  useGetHolidayWorkStatusQuery,
  useGetMyDaysOffQuery,
  useRequestHolidayWorkMutation,
  useCancelHolidayWorkMutation,
  useGetMyHolidayWorkRequestsQuery,
  useGetHolidayWorkRequestsQuery,
  useDecideHolidayWorkMutation,
  // Leave
  useGetLeaveBalancesQuery,
  useApplyLeaveMutation,
  useGetMyLeavesQuery,
  useCancelLeaveMutation,
  useGetPendingLeaveApprovalsQuery,
  useApproveLeaveMutation,
  useRejectLeaveMutation,
  useGetDirectAttendanceStatusQuery,
  useDirectCheckInMutation,
  useDirectCheckOutMutation,

} = baseApi;

interface PjpState {
  loading: boolean;
  error: boolean;
  status: 'idle' | 'pending' | 'fulfilled' | 'rejected';
  pjpInitializedData?: RPjpInitialize | null;
  locationVerifyData?: RLocationVerify | null;
  selectedStore?: string | null;
  pjpWorkflowData: pjpWorkflowDataType | null;
}

const initialState: PjpState = {
  loading: false,
  error: false,
  status: 'idle',
  pjpInitializedData: null,
  locationVerifyData: null,
  selectedStore: null,
  pjpWorkflowData: null,
};

export const pjpSlice = createSlice({
  name: 'pjp',
  initialState,
  reducers: {
    resetPjpState: () => initialState,
    setSelectedStore: (state, action: PayloadAction<string>) => {
      state.selectedStore = action.payload;
    },
    resetLocation: () => initialState,
  },
  extraReducers: builder => {
    builder
      .addMatcher(baseApi.endpoints.pjpInitialize.matchPending, state => {
        state.status = 'pending';
        state.loading = true;
        state.error = false;
      })
      .addMatcher(
        baseApi.endpoints.pjpInitialize.matchFulfilled,
        (state, action) => {
          state.status = 'fulfilled';
          state.loading = false;
          state.error = false;
          state.pjpInitializedData = action.payload;
        },
      )
      .addMatcher(baseApi.endpoints.pjpInitialize.matchRejected, state => {
        state.status = 'rejected';
        state.loading = false;
        state.error = true;
        state.pjpInitializedData = null;
      })

      .addMatcher(baseApi.endpoints.getPjpNextAction.matchPending, state => {
        state.status = 'pending';
        state.loading = true;
        state.error = false;
        state.pjpWorkflowData = null;
      })
      .addMatcher(
        baseApi.endpoints.getPjpNextAction.matchFulfilled,
        (state, action) => {
          state.status = 'fulfilled';
          state.loading = false;
          state.error = false;
          state.pjpWorkflowData = action.payload?.message?.data;
        },
      )
      .addMatcher(baseApi.endpoints.getPjpNextAction.matchRejected, state => {
        state.status = 'rejected';
        state.loading = false;
        state.error = true;
        state.pjpWorkflowData = null;
      })

      .addMatcher(
        baseApi.endpoints.locationVerification.matchPending,
        state => {
          state.status = 'pending';
          state.loading = true;
          state.error = false;
        },
      )
      .addMatcher(
        baseApi.endpoints.locationVerification.matchFulfilled,
        (state, action) => {
          state.status = 'fulfilled';
          state.loading = false;
          state.error = false;
          state.locationVerifyData = action.payload;
        },
      )
      .addMatcher(
        baseApi.endpoints.locationVerification.matchRejected,
        state => {
          state.status = 'rejected';
          state.loading = false;
          state.error = true;
          state.pjpInitializedData = null;
        },
      );
  },
});

export const { resetPjpState, setSelectedStore, resetLocation } =
  pjpSlice.actions;
export default pjpSlice.reducer;
