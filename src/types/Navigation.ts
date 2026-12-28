import {
  PjpDailyStore,
  PjpListStatus,
  ProductFeedbackItem,
  StockHistoryEntry,
  StoreForApproval,
  DistributorForApproval,
  TeamTargetsShow,
} from './baseType';
import {UserManualVideo} from './userManualType';

//Stack ParamList Type
export type MainNavigationStackParamList = {
  PromoterNavigation: undefined;
  SoNavigation: undefined;
  LoginScreen: undefined;
  ForgotPasswordScreen: undefined;
  SignupScreen: undefined;
  DistributorNavigation: undefined;
  UserManualScreen: undefined;
  UserManualVideoScreen: {video?: UserManualVideo; video_id?: string};
};
export type PromoterAppStackParamList = {
  Home: undefined;
  HomeScreen: undefined;
  AttendanceScreen: undefined;
  SalesScreen: undefined;
  PromoterSaleDetailScreen: {id: string};
  AddSalesScreen: undefined;
  StockScreen: undefined;
  DailySalesScreen: {store?: string} | undefined;
  StockEntryFormScreen: {store: string; storeName: string};
  // `correct`: an entry from History, opened in the form to be corrected.
  StockReceivedScreen:
    | {store?: string; correct?: StockHistoryEntry}
    | undefined;
  CustomerReturnScreen:
    | {store?: string; correct?: StockHistoryEntry}
    | undefined;
  DistributorReturnScreen:
    | {store?: string; correct?: StockHistoryEntry}
    | undefined;
  MySalesScreen: undefined;
  IncentiveScreen: undefined;
  CheckingScreen: undefined;
  CheckOutScreen: undefined;
  DownloadScreen: undefined;
  ProductFeedbackScreen: undefined;
  AddProductFeedbackScreen: undefined;
  ProductFeedbackDetailScreen: {feedback: ProductFeedbackItem};
  StoreActivityScreen: undefined;
  AddStoreActivityScreen: undefined;
  ProfileScreen: undefined;
  NotificationListScreen: undefined;
  UserManualScreen: undefined;
  UserManualVideoScreen: {video?: UserManualVideo; video_id?: string};
} & TeamLeaderSoScreens;

// SO / ASM screens a Team Leader also gets in the promoter app.
type TeamLeaderSoScreens = Pick<
  SoAppStackParamList,
  | 'PartnersScreen'
  | 'OrdersScreen'
  | 'AddDistributorScreen'
  | 'AddStoreScreen'
  | 'StoreDetailScreen'
  | 'DistributorDetailScreen'
  | 'AddSaleScreen'
  | 'SaleDetailScreen'
  | 'PurchaseDetailScreen'
  | 'DeliveryNoteDetailScreen'
  | 'PromoterShiftsScreen'
  | 'PromoterDayDetailScreen'
  | 'TeamPromotersScreen'
  | 'TeamTargetsScreen'
  | 'TeamAttendanceScreen'
  | 'TeamReportsScreen'
>;
export type DistributorAppStackParamList = {
  DistributorHome: undefined;
  DistributorHomeScreen: undefined;
  PurchaseOrdersScreen: undefined;
  DeliveryNotesScreen: undefined;
  DistributorProfileScreen: undefined;
  PurchaseOrderDetailScreen: {order_id?: string};
  DeliveryNoteDetailScreen: {id: string};
  NotificationListScreen: undefined;
  UserManualScreen: undefined;
  UserManualVideoScreen: {video?: UserManualVideo; video_id?: string};
};
export type SoAppStackParamList = {
  Home: undefined;
  HomeScreen: undefined;
  AttendanceScreen: undefined;
  SalesScreen: {index?: number} | undefined;
  ActivityScreen: undefined;
  /** title: set by the home link ("Create Order"); defaults to "Orders". */
  OrdersScreen: {index?: number; title?: string} | undefined;
  PartnersScreen: {index?: number} | undefined;
  ProfileScreen: undefined;
  // Create Distributor, or Update Distributor with distributorId.
  AddDistributorScreen: {distributorId?: string} | undefined;
  // Update Store with storeId. approveStore: the RSM checking a new store
  // before approving it (Save = Approve).
  AddStoreScreen: {storeId?: string; approveStore?: StoreForApproval} | undefined;
  AddMarketVisitScreen: undefined;
  AddPjpScreen: {id?: string; beatPlan?: string | null} | undefined;
  AddSaleScreen: {orderId?: string} | undefined;
  CheckInForm: undefined;
  MarkActivityScreen: undefined;
  NotificationListScreen: undefined;
  SaleDetailScreen: {id: string};
  PurchaseDetailScreen: {id: string};
  PjpDetailScreen: {
    details: PjpDailyStore;
    readOnly?: boolean;
    listStatus?: PjpListStatus;
  };
  StockReport: {reportName: string};
  TeamsSalesReport: {reportName: string};
  AsmDashboard: undefined;

  ExpenseScreen: undefined;
  AddExpenseScreen: {claimId?: string} | undefined;
  AddExpenseItemScreen: undefined;
  ExpenseClaimScreen: {id: string; name: string};
  ExpenseListScreen: {id: string; name: string};

  VisibilityScreen: undefined;
  AddVisibilityScreen: undefined;
  VisibilityApprovalScreen: undefined;
  VisibilityApprovalDetailScreen: {claimId: string; isApprover: boolean};
  StoreDetailScreen: {storeId: string};
  DistributorDetailScreen: {distributorId: string};
  // Dashboard dates (and store type) are passed on from screen to screen.
  TeamDetailScreen: {
    date: string;
    employee_id: string;
    from_date?: string;
    to_date?: string;
    store_type?: string;
  };
  DetailByStoreScreen: {
    store_id: string;
    date: string;
    employee_id: string;
    from_date?: string;
    to_date?: string;
  };
  DetailByUserScreen: {
    employee_id: string;
    date: string;
    from_date?: string;
    to_date?: string;
    store_type?: string;
  };
  AllOrdersScreen: {
    date: string;
    employee: string;
    from_date?: string;
    to_date?: string;
    store_type?: string;
  };
  OrderDetailScreen: {order_id: string};
  DeliveryNoteDetailScreen: {id: string};
  TeamAttendanceListScreen: {apiParams: any; today: string};
  TeamPerformanceListScreen: {
    apiParams: any;
    today: string;
    mode: 'pjp' | 'value' | 'attendance';
  };
  StockManagementScreen: undefined;
  StockManagementFormScreen: {store: string; storeName: string; items?: any[]};
  AddActivityLocationScreen: undefined;
  /** title: set by the home link; defaults to "Activity Locations". */
  ActivityLocationScreen: {title?: string} | undefined;
  ActivityCheckInScreen: undefined;
  ExpenseApprovalScreen: {index?: number} | undefined;
  ExpenseApprovalDetailScreen: {claimId: string};
  WeeklyOffScreen: undefined;
  LateCheckinApprovalScreen: undefined;
  LateCheckinRequestScreen: undefined;
  PjpReopenApprovalScreen: undefined;
  HolidayWorkApprovalScreen: undefined;
  HolidayWorkScreen: undefined;
  // RSM: new stores of the zone waiting for approval.
  StoresToApproveScreen: undefined;
  // From the list: store. From a notification: storeId only (looked up).
  StoreApprovalDetailScreen: {store?: StoreForApproval; storeId?: string};
  // RSM: new and edited distributors of the zone (7.5.0).
  DistributorsToApproveScreen: undefined;
  // From the list: distributor. From a notification: distributorId (looked up).
  DistributorApprovalDetailScreen: {
    distributor?: DistributorForApproval;
    distributorId?: string;
  };
  LeaveScreen: undefined;
  DirectCheckInScreen: undefined;
  ApplyLeaveScreen: {leaveTypes?: string[]} | undefined;
  LeaveApprovalScreen: undefined;
  CreatePromoterShiftScreen: undefined;
  PromoterShiftsScreen: undefined;
  PromoterDayDetailScreen: {employee?: string; date?: string} | undefined;
  TeamPromotersScreen: undefined;
  /** show=behind: only promoters under 50% (Home's "Needs a push"). */
  TeamTargetsScreen: {show?: TeamTargetsShow} | undefined;
  TeamAttendanceScreen: undefined;
  TeamReportsScreen: undefined;
  UserManualScreen: undefined;
  UserManualVideoScreen: {video?: UserManualVideo; video_id?: string};
};

export type menuType = {
  name: string;
  leftIcon: any;
};
export type DropDownList = {
  label: string;
  value: string;
};

export type ApiResponse = {
  message: {
    status: string;
  };
};
export interface PaginationInfo {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
// Filters
export interface Filters {
  search: string | null;
  item_group: string | null;
  price_range: string | null;
}
