import * as Yup from 'yup';
import { FORBIDDEN_NAME_CHARACTERS } from '../utils/security';

const forbiddenNameTest = (value?: string | null) =>
  !value || !FORBIDDEN_NAME_CHARACTERS.test(value);

// Never sent with a blank user id or password: the server counts a blank
// password as a failed try towards the lockout.
export const loginSchema = Yup.object().shape({
  usr: Yup.string()
    .required('UserId is required')
    .test('not-blank', 'UserId is required', v => !!v?.trim()),
  pwd: Yup.string()
    .required('Password is required')
    .test('not-blank', 'Password is required', v => !!v?.trim()),
});

// PAN and GSTIN formats, as the server checks them (empty is allowed).
// PAN: ABCDE1234F. GSTIN: 2-digit state code + PAN + 3, e.g. 27ABCDE1234F1Z5.
export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const GST_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/;
const optionalPan = Yup.string()
  .nullable()
  .test(
    'pan-format',
    'PAN has 10 characters, like ABCDE1234F',
    v => !v || PAN_PATTERN.test(v),
  );
const optionalGst = Yup.string()
  .nullable()
  .test(
    'gst-format',
    'GST No. has 15 characters, like 27ABCDE1234F1Z5',
    v => !v || GST_PATTERN.test(v),
  );

// Create / Update Distributor: a Sub Stockist only. The group is read-only
// (the server sets it) and there is no SAP code (System Code comes from the
// server).
export const distributorSchema = Yup.object().shape({
  distributor_name: Yup.string()
    .required('Distributor name is required')
    .test('no-forbidden-chars', 'Distributor name cannot contain <, >, -, {, }, [, ], or control characters', forbiddenNameTest),
  // A person's name, free text as on the server. No format rule: the old
  // form saved digits here, and an edit of such a distributor must still save.
  contact_person: Yup.string().trim().max(140, 'Contact person is too long'),
  mobile: Yup.string()
    .required('Mobile number is required')
    .matches(/^[0-9]{10}$/, 'Enter a 10-digit mobile number'),
  email: Yup.string()
    .email('Please enter a valid email address')
    .required('Email address is required'),
  gst_no: optionalGst,
  zone: Yup.string().required('Please select a zone'),
  state: Yup.string().required('Please select a state'),
  city: Yup.string(),
  pin_code: Yup.string().matches(/^$|^[0-9]{6}$/, 'Enter a 6-digit pin code'),
  address: Yup.string(),
});

// Employee, Reports To, Designation and the codes are set by the server.
export const distributorEditSchema = distributorSchema;

export const storeSchema = Yup.object().shape({
  store_name: Yup.string()
    .required('Store name is required')
    .test('no-forbidden-chars', 'Store name cannot contain <, >, -, {, }, [, ], or control characters', forbiddenNameTest),
  store_owner_name: Yup.string()
    .required('Store owner name is required')
    .test('no-forbidden-chars', 'Owner name cannot contain <, >, -, {, }, [, ], or control characters', forbiddenNameTest),
  store_type: Yup.string().required('Store type is required'),
  store_category: Yup.string().required('Store category is required'),
  zone: Yup.string().required('Zone is required'),
  state: Yup.string().required('State is required'),
  map_location: Yup.string().required('Map location is required'),
  // start_time: Yup.string().required('Start time is required'),
  // end_time: Yup.string().required('End time is required'),
  // Optional; when filled, the format the server checks.
  pan_no: optionalPan,
  gst_no: optionalGst,
  city: Yup.string().required('City is required'),
  pin_code: Yup.string().required('PIN code is required'),
  distributor: Yup.string().required('Distributor is required'),
  address: Yup.string().required('Address is required'),
  // weekly_off: Yup.string().required('Weekly off is required'),

  store_image: Yup.object()
    .shape({
      mime: Yup.string().required(),
      data: Yup.string().required(),
    })
    .required('Store image is required'),
  created_by_employee: Yup.string().nullable(),
  created_by_employee_name: Yup.string().nullable(),
  created_by_employee_designation: Yup.string().nullable(),
});

export const plannedActivityItemSchema = Yup.object().shape({
  activity_type: Yup.string().required('Activity type is required'),
  activity_location: Yup.string().required('Activity location is required'),
});

export const dailyPjpSchema = Yup.object()
  .shape({
    date: Yup.string().required('Date is required'),
    employee: Yup.string().optional(),
    stores: Yup.array().of(
      Yup.object().shape({
        store: Yup.string().required('Store is required'),
      }),
    ),
    planned_activities: Yup.array().of(plannedActivityItemSchema),
  })
  .test(
    'stores-or-activities',
    'At least one store or one planned activity is required.',
    function (values) {
      const hasStores = (values.stores ?? []).some(s =>
        (s as any).store?.trim(),
      );
      const hasActivities = (values.planned_activities ?? []).some(
        (a: any) => a.activity_type?.trim() || a.activity_location?.trim(),
      );
      return hasStores || hasActivities;
    },
  );

export const checkInSchema = Yup.object().shape({
  // date: Yup.string().required('Date is required'),
  // employee: Yup.string().required('Employee is required'),
  // store: Yup.string().required('Store is required'),
  // image: Yup.string().required('Live image is required'),
});

export const markActivitySchema = Yup.object().shape({
  store: Yup.string().required('Store is required'),
  activity_type: Yup.array().of(
    Yup.object().shape({
      activity_type: Yup.string().required('Activity type is required'),
    }),
  ),
});

//Sales Order
export const addSalesOrderSchema = Yup.object().shape({
  transaction_date: Yup.string().required('Transaction date is required'),
  delivery_date: Yup.string().required('Delivery date is required'),
  custom_warehouse: Yup.string().required('Warehouse is required'),
  items: Yup.array()
    .of(
      Yup.object().shape({
        item_code: Yup.string().required('Item is required'),
        qty: Yup.number().typeError('Quantity must be a number').optional(),
        rate: Yup.number()
          .typeError('Rate must be a number')
          // .positive('Rate must be greater than 0')
          .optional(),
        delivery_date: Yup.string()
          .typeError('Item delivery date is required')
          .optional(),
      }),
    )
    .min(1, 'At least one item is required'),
  terms: Yup.string().nullable(),
  submit_order: Yup.boolean().required(),
});

export const AUTO_TA_THRESHOLD = 100; // change this value as needed

// Claim type labels mix "-" and "–", so compare with dashes normalised
const normaliseClaimType = (claim_type?: string) =>
  (claim_type || '').replace(/[–—]/g, '-').trim();
export const isBikeClaim = (claim_type?: string) =>
  normaliseClaimType(claim_type) === 'TA - Bike (Petrol)';
export const isShareTaxiClaim = (claim_type?: string) =>
  normaliseClaimType(claim_type) === 'TA - Share Taxi';

// Max receipts a single expense row can carry.
export const MAX_EXPENSE_ATTACHMENTS = 5;
// `attachment` on an expense row is an array of files (or null).
export const hasAttachment = (attachment?: unknown) =>
  Array.isArray(attachment) ? attachment.length > 0 : !!attachment;

// Day's measured distance covers every mode, so bike / un-billed share taxi km must be entered
export const isKmRequired = (claim_type?: string, attachment?: unknown) =>
  isBikeClaim(claim_type) ||
  (isShareTaxiClaim(claim_type) && !hasAttachment(attachment));

export const expenseItemSchema = Yup.object().shape({
  claim_type: Yup.string().required('Claim type is required'),
  amount: Yup.number()
    .typeError('Amount must be a number')
    .required('Amount is required'),
  ta_mode: Yup.string().when('claim_type', {
    is: 'TA',
    then: schema => schema.required('Travel mode is required'),
  }),
  ta_rail_class: Yup.string().when(['claim_type', 'ta_mode'], {
    is: (claim_type: string, ta_mode: string) =>
      claim_type === 'TA' && ta_mode === 'Rail',
    then: schema => schema.required('Rail class is required'),
  }),
  mobile_number: Yup.string().when('claim_type', {
    is: 'Telecom',
    then: schema => schema.required('Mobile number is required'),
  }),
  telecom_bill_month: Yup.string().when('claim_type', {
    is: 'Telecom',
    then: schema => schema.required('Bill month is required'),
  }),
  incidental_bill_month: Yup.string().when('claim_type', {
    is: 'Incidental',
    then: schema => schema.required('Bill month is required'),
  }),
  ta_km: Yup.string().test('ta-km-required', function (value) {
    const {claim_type, attachment} = this.parent;
    if (!isKmRequired(claim_type, attachment)) {
      return true;
    }
    if ((parseFloat(value || '') || 0) > 0) {
      return true;
    }
    return this.createError({
      message: isBikeClaim(claim_type)
        ? 'Enter the km you travelled by bike.'
        : 'Enter the km you travelled by share taxi, or attach the bill.',
    });
  }),
  attachment: Yup.mixed()
    .nullable()
    .test('attachment-required', 'Attachment is required', function (value) {
      const {claim_type, amount} = this.parent;
      const isAuto = claim_type === 'TA - Auto';
      const amountNum = parseFloat(amount) || 0;

      // TA - Bike (Petrol) → always optional
      // TA - Share Taxi → bill OR km; enforced by the ta_km rule
      if (isBikeClaim(claim_type) || isShareTaxiClaim(claim_type)) {
        return true;
      }

      // TA - Auto below threshold → optional
      if (isAuto && amountNum < AUTO_TA_THRESHOLD) {
        return true;
      }

      // All other cases → mandatory
      return hasAttachment(value);
    }),
});

//Promoter
export const PromoterCheckinSchema = Yup.object().shape({
  store: Yup.string().required('Store is required'),
  image: Yup.object().shape({
    mime: Yup.string().required('Photo is required'),
    data: Yup.string().required('Photo is required'),
  }),
  latitude: Yup.number()
    .required('Latitude is required')
    .typeError('Latitude must be a number'),
  longitude: Yup.number()
    .required('Longitude is required')
    .typeError('Longitude must be a number'),
  address: Yup.string().required('Address is required'),
});

export const PromoterCheckOutSchema = Yup.object().shape({
  // store: Yup.string().required('Store is required'),
  image: Yup.object().shape({
    mime: Yup.string().required('Photo is required'),
    data: Yup.string().required('Photo is required'),
  }),
  latitude: Yup.number()
    .required('Latitude is required')
    .typeError('Latitude must be a number'),
  longitude: Yup.number()
    .required('Longitude is required')
    .typeError('Longitude must be a number'),
  address: Yup.string().required('Address is required'),
});

export const addSalesInvoiceSchema = Yup.object({
  discount_percentage: Yup.number()
    .min(0, 'Discount percentage cannot be less than 0%')
    .max(50, 'Discount percentage cannot exceed 50%')
    .optional(),
  items: Yup.array()
    .of(
      Yup.object({
        item_code: Yup.string().required('Item code is required'),

        qty: Yup.number()
          .typeError('Quantity must be a number')
          .required('Quantity is required')
          .positive('Quantity must be greater than 0'),

        warehouse: Yup.string().required('Warehouse is required'),
      }),
    )
    .min(1, 'At least one item is required')
    .required('Items are required'),
});
export const LateCheckinRequestSchema = Yup.object().shape({
  reason: Yup.string().max(500, 'Reason must be at most 500 characters'),
});

export const visibilityClaimSchema = Yup.object().shape({
  store: Yup.string().required('Store is required'),
  pjp_store_id: Yup.string().required('PJP is required'),
  date: Yup.string().required('Date is required'),

  images: Yup.array()
    .of(
      Yup.object({
        mime: Yup.string(),
        data: Yup.string(),
        source: Yup.string().oneOf(['Gallery', 'Camera']).optional(),
      }),
    )
    .min(1, 'At least one image required')
    .max(3)
    .required(),
});
