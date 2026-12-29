import { createApi } from '@reduxjs/toolkit/query/react';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { baseQueryWithAuthGuard } from '../utility';
import {
  ApiCredentials,
  Employee,
  EmployeeProfileResponse,
  ILogin,
  RCheckSession,
  RLogin,
} from '../../types/authType';
import { Distributor } from '../../types/baseType.js';
import {
  clearSecureSession,
  getCachedSecureSession,
  SecureSession,
} from '../../utils/secureStorage';
import { apiBaseUrl } from '../apiBaseUrl';
import { DEVICE_ID_HEADER, getDeviceId } from '../../utils/deviceId';

//Auth api calling
export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: baseQueryWithAuthGuard,
  tagTypes: ['Login'],
  endpoints: builder => ({
    login: builder.mutation<RLogin, ILogin>({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.authentications.login.login',
        method: 'POST',
        body,
      }),
    }),
    // No sid in the address (security retest A17): the Authorization header
    // is enough; the server answers {valid: true, auth_type: "token"}.
    checkSession: builder.query<RCheckSession, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.authentications.login.check_session',
        method: 'GET',
      }),
    }),
    getProfileData: builder.query<EmployeeProfileResponse, { emp_id: string }>({
      query: ({ emp_id }) => ({
        url: '/method/salesforce_management.mobile_app_apis.authentications.profile.profile_data',
        method: 'GET',
        params: {
          emp_id,
        },
      }),
    }),
    sendOtp: builder.mutation<
      { message: { success: boolean; message: string } },
      { email: string }
    >({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.authentications.login.send_otp',
        method: 'POST',
        body,
      }),
    }),
    verifyOtpAndDelete: builder.mutation<
      { message: { success: boolean; reset_token: string; message: string } },
      { email: string; otp: string }
    >({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.authentications.login.verify_otp_and_delete',
        method: 'POST',
        body,
      }),
    }),
    resetPassword: builder.mutation<
      { message: { success: boolean; message: string } },
      { reset_token: string; new_password: string }
    >({
      query: body => ({
        url: '/method/salesforce_management.mobile_app_apis.authentications.reset_pwd.reset_pwd',
        method: 'POST',
        body,
      }),
    }),
  }),
});

interface InitialState {
  status?: String | null;
  loading?: Boolean;
  error?: Boolean;
  user: any | null;
  api_credentials: ApiCredentials | null;
  employee: Employee | null;
  sId: string | null;
  empId: string | null;
  distributor: Distributor | null | undefined;
  sessionExpired: boolean;
  globalError: any | null;
  resetToken: string | null;
  rateLimitUntil: number | null;
  /** Set by HTTP 426: message to show on the "Update app" screen */
  updateRequired: string | null;
  /** Set by HTTP 426: where "Update app" downloads the new APK from */
  updateDownloadUrl: string | null;
}
const initialState: InitialState = {
  status: null,
  loading: false,
  error: false,
  user: null,
  api_credentials: null,
  employee: null,
  sId: null,
  empId: null,
  distributor: null,
  sessionExpired: false,
  globalError: null,
  resetToken: null,
  rateLimitUntil: null,
  updateRequired: null,
  updateDownloadUrl: null,
};

//auth api response handling(saving the token)
export const authSlice = createSlice({
  name: 'authSlice',
  initialState,
  reducers: {
    logout: state => {
      state.status = null;
      state.loading = false;
      state.error = false;
      state.user = null;
      state.api_credentials = null;
      state.employee = null;
      state.sId = null;
      state.empId = null;
      state.sessionExpired = false;
      state.resetToken = null;
      state.rateLimitUntil = null;
    },
    setSessionExpired: (state, action) => {
      state.sessionExpired = action.payload;
    },
    setGlobalError: (state, action) => {
      state.globalError = action.payload;
    },
    setResetToken: (state, action) => {
      state.resetToken = action.payload;
    },
    clearResetToken: state => {
      state.resetToken = null;
    },
    setRateLimitUntil: (state, action) => {
      state.rateLimitUntil = action.payload;
    },
    setUpdateRequired: (state, action) => {
      state.updateRequired = action.payload;
    },
    setUpdateDownloadUrl: (state, action) => {
      state.updateDownloadUrl = action.payload || null;
    },
    restoreSession: (state, action) => {
      const session = action.payload as SecureSession | null;
      // Not kept any more (A12); signed in = api_credentials.
      state.sId = null;
      state.api_credentials =
        session?.api_key && session?.api_secret
          ? { api_key: session.api_key, api_secret: session.api_secret }
          : null;
      state.empId = session?.emp_id ?? null;
      state.user = session?.user ?? null;
      state.employee =
        session?.zone || session?.designation
          ? ({ zone: session.zone, designation: session.designation } as unknown as Employee)
          : null;
    },
  },
  extraReducers: builder => {
    builder
      .addMatcher(authApi.endpoints.login.matchFulfilled, (state, action) => {
        state.status = 'Fullfilled';
        state.loading = false;
        state.error = false;
        state.employee = action?.payload.message?.employee;
        state.api_credentials = action?.payload.message?.api_credentials;
        // Without the sid: it isn't used, and the server will stop sending it.
        state.user = withoutSid(action?.payload.message?.user);
        state.sId = null;
        state.empId = action?.payload.message?.employee?.id;
        state.distributor = action?.payload.message?.distributor;
      })
      .addMatcher(authApi.endpoints.login.matchRejected, state => {
        state.status = 'Rejected';
        state.loading = false;
        state.error = true;
      })
      .addMatcher(authApi.endpoints.login.matchPending, state => {
        state.status = 'Pending';
        state.loading = true;
        state.error = false;
      })
      .addMatcher(
        authApi.endpoints.getProfileData.matchFulfilled,
        (state, action) => {
          state.status = 'Fullfilled';
          state.loading = false;
          state.error = false;
          state.employee = action?.payload?.message?.employee;
        },
      )
      .addMatcher(authApi.endpoints.getProfileData.matchRejected, state => {
        state.status = 'Rejected';
        state.loading = false;
        state.error = true;
      })
      .addMatcher(authApi.endpoints.getProfileData.matchPending, state => {
        state.status = 'Pending';
        state.loading = true;
        state.error = false;
      });
  },
});

export const {
  logout,
  setSessionExpired,
  setGlobalError,
  setResetToken,
  clearResetToken,
  setRateLimitUntil,
  setUpdateRequired,
  setUpdateDownloadUrl,
  restoreSession,
} = authSlice.actions;
export default authSlice.reducer;

// Logout. From the profile screens (server: true) the server is told first,
// with the usual Authorization and X-Device-Id, so only this phone is signed
// out (security retest A11); no network still logs out here. On a 401 the
// key or device is already refused, so the server isn't called.
export const performLogout = createAsyncThunk(
  'authSlice/performLogout',
  async (arg: { server?: boolean } | undefined, thunkAPI) => {
    if (arg?.server) {
      await signOutOnServer(getCachedSecureSession());
    }
    await clearSecureSession();
    thunkAPI.dispatch(logout());
  },
);

const LOGOUT_TIMEOUT_MS = 8000;

async function signOutOnServer(session: SecureSession | null) {
  if (!session?.api_key || !session?.api_secret) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOGOUT_TIMEOUT_MS);
  try {
    await fetch(`${apiBaseUrl}/method/logout`, {
      method: 'POST',
      credentials: 'omit',
      signal: controller.signal,
      headers: {
        Authorization: `Basic ${btoa(`${session.api_key}:${session.api_secret}`)}`,
        [DEVICE_ID_HEADER]: getDeviceId(),
      },
    });
  } catch {
    // Offline or timed out: log out on the phone anyway.
  } finally {
    clearTimeout(timer);
  }
}

// The login reply's user, without the session id (A12).
function withoutSid<T extends { sid?: unknown } | null | undefined>(user: T): T {
  if (!user) return user;
  const copy = { ...(user as any) };
  delete copy.sid;
  return copy as T;
}

export const {
  useLoginMutation,
  useCheckSessionQuery,
  useGetProfileDataQuery,
  useSendOtpMutation,
  useVerifyOtpAndDeleteMutation,
  useResetPasswordMutation,
} = authApi;
