import {
  BaseQueryFn,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query';
import {apiBaseUrl} from './apiBaseUrl';
import {RootState} from '../store/store';
import {
  clearSecureSession,
  getCachedSecureSession,
} from '../utils/secureStorage';
import {getRetryAfterUntil} from '../utils/security';
import {DEVICE_ID_HEADER, getDeviceId} from '../utils/deviceId';

// We avoid importing from ./auth/auth to prevent circular dependencies.
// Action types are derived from the 'authSlice' slice name.
const LOGOUT_TYPE = 'authSlice/logout';
const SET_SESSION_EXPIRED_TYPE = 'authSlice/setSessionExpired';
const SET_GLOBAL_ERROR_TYPE = 'authSlice/setGlobalError';
const SET_RATE_LIMIT_UNTIL_TYPE = 'authSlice/setRateLimitUntil';
const SET_UPDATE_REQUIRED_TYPE = 'authSlice/setUpdateRequired';
const SET_UPDATE_DOWNLOAD_URL_TYPE = 'authSlice/setUpdateDownloadUrl';

// 503 "The server is busy": retry once after this delay (never loop).
const BUSY_RETRY_DELAY_MS = 3000;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

function getBodyMessage(data: any): string | undefined {
  if (typeof data?.message === 'string') return data.message;
  if (typeof data?.message?.message === 'string') return data.message.message;
  if (typeof data?.exception === 'string') return data.exception;
  return undefined;
}

// Signed with the Authorization header only (security retest A12): no
// cookies (credentials 'omit', and the native client has no cookie jar) and
// no session id. X-Device-Id on every call (A11).
export const baseQuery = fetchBaseQuery({
  baseUrl: apiBaseUrl,
  credentials: 'omit',
  prepareHeaders: (headers, {getState}) => {
    const auth = (getState() as RootState).persistedReducer.authSlice;
    const secure = getCachedSecureSession();

    const zone = auth.employee?.zone || secure?.zone || '';

    const api_key = auth?.api_credentials?.api_key || secure?.api_key || '';
    const api_secret =
      auth?.api_credentials?.api_secret || secure?.api_secret || '';

    if (zone) {
      headers.set('zone', `${zone}`);
    }
    if (api_key && api_secret) {
      headers.set('Authorization', `Basic ${btoa(`${api_key}:${api_secret}`)}`);
    }
    const deviceId = getDeviceId();
    if (deviceId) {
      headers.set(DEVICE_ID_HEADER, deviceId);
    }
    return headers;
  },
});


// True from the first 401 until the logout it triggers has run.
let endingSession = false;

// Runs a request, retrying once on 503, and applies the app-wide handling
// for 401 / 426 / 429 and other errors.
const withGuards =
  (
    query: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>,
  ): BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> =>
  async (args, api, extraOptions) => {
    let result = await query(args, api, extraOptions);
    if (result?.error?.status === 503) {
      await wait(BUSY_RETRY_DELAY_MS);
      result = await query(args, api, extraOptions);
    }

    if (result?.error) {
      const status = result.error.status;
      const signedIn = !!(
        (api.getState() as RootState).persistedReducer.authSlice
          ?.api_credentials?.api_key || getCachedSecureSession()?.api_key
      );
      if (status === 401 && signedIn) {
        // App key expired (unused for too long), or this device signed out (on
        // another phone, or by an admin): show the session-expired banner, then
        // log out. Several calls fail at once; only the first one acts.
        if (!endingSession) {
          endingSession = true;
          api.dispatch({type: SET_SESSION_EXPIRED_TYPE, payload: true});
          setTimeout(() => {
            clearSecureSession();
            api.dispatch({type: LOGOUT_TYPE});
            api.dispatch({type: SET_SESSION_EXPIRED_TYPE, payload: false});
            endingSession = false;
          }, 3000);
        }
      } else if (status === 426) {
        // Upgrade Required: this app version is no longer accepted.
        api.dispatch({
          type: SET_UPDATE_REQUIRED_TYPE,
          payload:
            getBodyMessage(result.error.data) ??
            'Update required! Please install the latest version of the app.',
        });
        // Our own server's APK link (the app is not on the Play Store).
        const body: any = result.error.data;
        api.dispatch({
          type: SET_UPDATE_DOWNLOAD_URL_TYPE,
          payload: body?.download_url ?? body?.message?.download_url ?? null,
        });
      } else if (status === 429) {
        // HTTP 429 Too Many Requests: Parse Retry-After header/body and set countdown
        const until = getRetryAfterUntil(result);
        if (until) {
          api.dispatch({type: SET_RATE_LIMIT_UNTIL_TYPE, payload: until});
        }
        api.dispatch({type: SET_GLOBAL_ERROR_TYPE, payload: result.error});
      } else {
        // 403 and others: don't log out, just record the error
        api.dispatch({type: SET_GLOBAL_ERROR_TYPE, payload: result.error});
      }
    }
    return result;
  };

export const baseQueryWithAuthGuard = withGuards(baseQuery);

export const baseQueryForTada = fetchBaseQuery({
  baseUrl: apiBaseUrl,
  credentials: 'omit',
  prepareHeaders: (headers, {getState}) => {
    const auth = (getState() as RootState).persistedReducer.authSlice;
    const secure = getCachedSecureSession();

    const api_key = auth?.api_credentials?.api_key || secure?.api_key || '';
    const api_secret =
      auth?.api_credentials?.api_secret || secure?.api_secret || '';

    if (api_key && api_secret) {
      headers.set('Authorization', `Basic ${btoa(`${api_key}:${api_secret}`)}`);
    }
    const deviceId = getDeviceId();
    if (deviceId) {
      headers.set(DEVICE_ID_HEADER, deviceId);
    }
    return headers;
  },
});

export const baseQueryForTadaWithAuthGuard = withGuards(baseQueryForTada);
