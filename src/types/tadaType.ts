// ─── Response Types ────────────────────────────────────────────────────────

export interface TadaApiResponse<T = any> {
  message: {
    status: 'success' | 'error';
    message?: string;
    data?: T;
    error_code?: string;
    success: boolean;
  };
}

// ─── Common Error Codes ────────────────────────────────────────────────────

export type TadaErrorCode =
  | 'NO_EMPLOYEE'
  | 'UNAUTHORIZED'
  | 'VALIDATION_ERROR'
  | 'NOT_DRAFT'
  | 'CLAIM_EXISTS'
  | 'PARTIAL'
  | 'NONE_DONE'
  | 'NOT_SUBMITTED'
  | 'INVALID_STATUS'
  | 'INVALID_STATE'
  | 'NOT_FOUND'
  | 'SERVER_ERROR';

// ─── Phase 1 – Employee Endpoints (Claim Submission Flow) ──────────────────
export type CreateExpenseClaim = {
  claim_id: string;
  distance_km: number;
  travel_type: 'Local' | 'Outstation' | string;
  travel_date: string; // ISO date string "YYYY-MM-DD"
  from_city: string;
  to_city: string;
  /** Set when the day already has a claim (CLAIM_EXISTS / existing draft) */
  existing_claim?: boolean;
  editable?: boolean;
  approval_status?: string;
  total_claimed_amount?: number;
};

export interface ExpenseClaim {
  name: string;
  posting_date: string;
  workflow_state: string;
  approval_status: string;
  custom_travel_start_date: string;
  custom_travel_end_date: string;
  total_claimed_amount: number;
  total_sanctioned_amount: number;
  custom_travel_type: string;
  custom_city_class: string;
}
export interface ClaimDetailExpense {
  row_id: string;
  expense_type: string;
  amount: number;
  sanctioned_amount: number;
  date: string;
  description?: string;
  ta_mode?: string;
}

export interface ExpenseClaimResponse {
  message: {
    status: string;
    message: string;
    data: ExpenseClaimData;
  };
}

export interface ExpenseClaimData {
  claim_id: string;
  employee: string;
  employee_name: string;
  posting_date: string;
  workflow_state: string;
  approval_status: string;
  docstatus: number;
  pjp_store_id: string;
  travel_start_date: string;
  travel_end_date: string;
  from_city: string;
  to_city: string;
  distance_km: number;
  travel_type: string;
  city_class: string;
  is_self_arranged_stay: number;
  expense_approver: string | null;
  authorized_approver: string;
  authorized_approver_name: string | null;
  total_claimed_amount: number;
  total_sanctioned_amount: number;
  expenses: Expense[];
  attachments: string[];
  revision_count?: number;
  max_revisions?: number;
  revisions_remaining?: number;
  /** KM Gone From HQ (decides HQ / Ex-HQ / Outstation; not the km paid) */
  hq_distance_km?: number | null;
  /** KM Home to PJP Start (0 until the employee's home is entered) */
  home_to_start_km?: number | null;
  /** KM PJP End to Home (0 until the employee's home is entered) */
  end_to_home_km?: number | null;
  /** Total km (home to home): home → PJP start + PJP km + PJP end → home */
  journey_km?: number | null;
  /** PJP km, start to end only. Approver breakdown only; never shown to the field team. */
  pjp_km?: number | null;
  /** Approver only: the ticks the approve sheet shows */
  approval_options?: ApprovalOption[];
  /** Approver only: why this claim must be approved on its own */
  needs_review?: string[];
  /** Approver only: same km check as the HR Claims Desk */
  distance_check?: DistanceCheck | null;
}

export type ApprovalOptionKey = 'bike_over_100' | 'extra' | 'promotional';

export interface ApprovalOption {
  key: ApprovalOptionKey | string;
  label: string;
  help?: string;
  value: number;
  needed: boolean;
}

export interface DistanceCheckLine {
  level: 'ok' | 'look' | 'info' | string;
  text: string;
}

export interface DistanceCheck {
  entered?: number;
  travelled?: number;
  legs?: number;
  paid_on?: number;
  away?: number;
  lines: DistanceCheckLine[];
}

export interface Expense {
  row_id: string;
  expense_type: string;
  amount: number;
  sanctioned_amount: number;
  date: string;
  description?: string;
  ta_mode?: string | null;
  is_local?: number | null;
  ta_km?: number | null;
  ta_rail_class?: string | null;
  telecom_bill_month?: string | null;
  mobile_number?: string | null;
  incidental_bill_month?: string | null;
  receipt_url?: string | null;
  /** All receipts on the row (multi-attachment). Falls back to receipt_url. */
  receipt_urls?: string[] | null;
  approver_note?: string | null;
}

export interface Attachment {
  // Add fields when available
}

// ─── Phase 2 – Manager Approval ────────────────────────────────────────────

export interface PendingApprovalClaim {
  name: string;
  employee: string;
  employee_name: string;
  posting_date: string;
  workflow_state: string;
  approval_status: string;
  total_claimed_amount: number;
  total_sanctioned_amount: number;
  employee_number?: string;
  custom_travel_start_date?: string;
  custom_travel_type?: string;
  is_editable?: boolean;
  needs_review?: string[];
  bulk_allowed?: boolean;
}

export interface BulkClaimActionPayload {
  claim_ids: string[] | string;
  reason?: string;
}

export interface BulkClaimActionResult {
  claim_id: string;
  status: 'success' | 'error';
  message: string;
  error_code?: string;
  workflow_state?: string;
  total_sanctioned_amount?: number;
  needs_review?: string[];
}

export interface BulkClaimActionData {
  requested: number;
  succeeded: number;
  failed: number;
  /** Claim ids skipped because they must be approved on their own */
  needs_review?: string[];
  results: BulkClaimActionResult[];
}

export interface ApproverExpenseClaimResponse {
  message: {
    status: string;
    message: string;
    data: ApproverExpenseClaimsData;
  };
}

export interface ExpenseClaimsData {
  expense_claims: ExpenseClaim[];
  pagination: Pagination;
}

export interface ApproverExpenseClaimsData {
  expense_claims: ApproverExpenseClaim[];
  pagination: Pagination;
}

export interface ApproverExpenseClaim {
  name: string;
  employee: string;
  employee_number?: string;
  employee_name: string;
  posting_date: string;
  workflow_state: string;
  approval_status: string;
  custom_travel_start_date: string;
  custom_travel_end_date: string;
  total_claimed_amount: number;
  total_sanctioned_amount: number;
  custom_travel_type: string;
  custom_city_class: string;
  custom_is_self_arranged_stay: number;
  custom_manager_approval_promotional: number;
  custom_manager_approval_for_extra: number;
  custom_manager_approval_bike_over_100: number;
  needs_review?: string[];
  bulk_allowed?: boolean;
}

// ─── Phase 3 – Dashboard ───────────────────────────────────────────────────

export interface TadaSummary {
  month: number;
  year: number;
  consumed: {
    DA: number;
    Lodging: number;
    TA: number;
    Telecom: number;
    Incidental: number;
  };
  status_summary: {
    Draft: {count: number; amount: number};
    'Pending Approval': {count: number; amount: number};
    Approved: {count: number; amount: number};
    Rejected: {count: number; amount: number};
  };
  recent_claims: Array<{
    claim_id: string;
    date: string;
    amount: number;
    workflow_state: string;
    approval_status: string;
  }>;
}

// ─── Phase 4 – Visibility Claims ──────────────────────────────────────────
export interface VisibilityClaimsResponse {
  message: {
    success: boolean;
    data: VisibilityClaimsData;
  };
}

export interface VisibilityClaimsData {
  visibility_claims: VisibilityClaim[];
  pagination: Pagination;
}

export interface Pagination {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_more: boolean;
}
export interface VisibilityClaim {
  claim_id: string;
  employee: string;
  employee_name: string;
  date: string;
  store: string;
  store_name: string;
  collection_amount: number;
  visibility_image: string;
  approval_status: string;
  expense_approver: string;
  authorized_approver: string;
  authorized_approver_name: string;
  docstatus: number;
  attachments: string[];

  visibility_image_2: string | null;
  visibility_image_3: string | null;
  approved_amount: number;
  state: string | null;
  distributor: string | null;
  distributor_name: string;
  creation: string;
  modified: string;
  owner: string;
}

export interface CollectionResponse {
  state: string;
  distributor: string;
  collection_amount: number;
  distributor_name: string;
}

// ─── Phase 5 – Softsens Utility APIs ──────────────────────────────────────

export interface ApproverInfo {
  success: boolean;
  employee_number: string;
  employee_name: string;
  approver_employee_no: string;
  approver_name: string;
  /** Indicates whether approver came from 'expense_approver' or 'reports_to' field */
  approver_source: 'expense_approver' | 'reports_to';
}

export interface ExpenseRow {
  claim: string;
  date: string;
  expense_type: string;
  description: string;
  claimed: number;
  sanctioned: number;
}

// ─── Request Payload Types ─────────────────────────────────────────────────

// Phase 1

export interface CreateExpenseDraftPayload {
  pjp_store_id: string;
  from_city?: string;
  to_city?: string;
  /** 1 = self-arranged stay (lower payout caps), 0 = hotel */
  // is_self_arranged_stay?: 0 | 1;
}

export interface ImagePayload {
  mime: string; // e.g. "image/jpeg"
  data: string; // base64 encoded string (without data URI prefix)
  source?: 'gallery' | 'camera'; // image source
}

export interface AddExpenseRowPayload {
  claim_id: string;
  expense_type:
    | 'Daily Allowance'
    | 'TA – Auto'
    | 'TA – Cab'
    | 'TA – Bus'
    | 'TA – Rail'
    | 'TA – Bike (Petrol)'
    | 'TA – Ex-HQ Local Travel'
    | 'Lodging / Boarding / Hotel'
    | 'Food / Meals'
    | 'Mobile Bill'
    | 'Courier'
    | 'Xerox';
  amount: number;
  date: string; // YYYY-MM-DD
  description?: string;
  /** Receipt image/PDF. Attach as { mime, data } — stored as private file linked to the row */
  image?: ImagePayload;
  /** Up to 5 bills for the row. If `image` is also sent it is stored as an extra first bill. */
  images?: ImagePayload[];

  // Conditional parameters based on expense_type
  /** Required when expense_type is "TA – Rail" */
  ta_rail_class?: 'Sleeper' | 'Non-AC Chair Car' | 'III-AC' | 'AC Chair Car';
  /** Distance traveled in KM (optional if amount is entered manually) */
  ta_km?: number;
  /** 1 = local travel, 0 = outstation */
  is_local?: 0 | 1;

  // Mobile Bill specific
  /** Required when expense_type is "Mobile Bill". Format: YYYY-MM-DD */
  telecom_bill_month?: string;
  /** Required when expense_type is "Mobile Bill" */
  mobile_number?: string;

  // Incidental specific (Courier, Xerox)
  /** Required when expense_type is "Courier" or "Xerox". Format: YYYY-MM-DD */
  incidental_bill_month?: string;
  is_self_arranged_stay?: number;
}

export interface RowBillPayload {
  claim_id: string;
  row_id: string;
  image?: ImagePayload;
  images?: ImagePayload[];
}

export interface RemoveRowBillPayload {
  claim_id: string;
  row_id: string;
  file_url: string;
}

export interface RowBillResponse {
  row_id: string;
  receipt_urls: string[];
  sanctioned_amount: number;
  total_sanctioned_amount: number;
}

export interface DeleteExpenseRowPayload {
  claim_id: string;
  row_id: string;
}

export interface SubmitExpenseClaimPayload {
  claim_id: string;
}

export interface SubmitExpenseClaimResponse {
  claim_id: string;
  status: string;
  docstatus: number;
  workflow_state: string;
}

export interface ReviseExpenseClaimPayload {
  claim_id: string;
}

export interface ReviseExpenseClaimResponse {
  claim_id: string;
  workflow_state: string;
  approval_status: string;
}

export interface ApproveClaimPayload {
  claim_id: string;
  /** Send only the keys the approve sheet shows (from approval_options). */
  bike_over_100?: number;
  extra?: number;
  promotional?: number;
}

export interface ApproverEditClaimRow {
  row_id: string;
  sanctioned_amount?: number;
  approver_note?: string;
  delete?: boolean;
}

export interface ApproverEditClaimPayload {
  claim_id: string;
  approver_remarks?: string;
  rows: ApproverEditClaimRow[];
}

export interface ApproveClaimResponse {
  claim_id: string;
  approval_status: string;
  docstatus: number;
  workflow_state: string;
}

export interface RejectClaimPayload {
  claim_id: string;
  /** Saved as a permanent comment for audit trail */
  reason?: string;
}

export interface RejectClaimResponse {
  claim_id: string;
  approval_status: string;
  workflow_state: string;
}

// Phase 4

export interface StandardQueryParams {
  month?: number;
  year?: number;
  page?: number;
  page_size?: number;
  status?: string;
  employee?: string;
  search?: string;
  from_date?: string;
  to_date?: string;
  travel_type?: string;
  order?: 'asc' | 'desc';
}

export interface GetVisibilityClaimsParams extends StandardQueryParams {
  /** Pass "manager" to see the team's claims */
  view?: 'manager';
  from_date?: string; // YYYY-MM-DD
  to_date?: string; // YYYY-MM-DD
  store?: string;
  search?: string;
}

export interface CreateVisibilityClaimPayload {
  store: string;
  pjp_store_id: string;
  date: string;
  do_submit?: boolean;
  image: ImagePayload | null;
  image_2?: ImagePayload | null;
  image_3?: ImagePayload | null;
  image_source?: 'gallery' | 'camera';
  image_source_2?: 'gallery' | 'camera';
  image_source_3?: 'gallery' | 'camera';
}

export interface SubmitVisibilityClaimPayload {
  claim_id: string;
}

export interface ApproveVisibilityClaimPayload {
  claim_id: string;
}

export interface RejectVisibilityClaimPayload {
  claim_id: string;
  /** Saved as comment. Sets approval_status = "Rejected" */
  reason?: string;
}

export interface CancelVisibilityClaimPayload {
  claim_id: string;
  reason?: string;
}

// Phase 5

export interface GetApproverByEmployeeNoPayload {
  employee_number: string;
}

export interface GetExpenseRowsByEmployeeParams {
  employee: string;
  date_from?: string; // YYYY-MM-DD
  date_to?: string; // YYYY-MM-DD
  limit?: number;
}

// ─── Legacy (kept for compatibility — prefer image?: ImagePayload in AddExpenseRowPayload) ──

/** @deprecated Use ImagePayload inside AddExpenseRowPayload.image instead */
export interface UploadClaimAttachmentPayload {
  claim_id: string;
  row_id?: string;
  filedata: string;
  filename: string;
}
