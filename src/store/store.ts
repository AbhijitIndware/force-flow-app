import {
  combineReducers,
  configureStore,
  createListenerMiddleware,
} from '@reduxjs/toolkit';
import { persistReducer, persistStore } from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi, authSlice } from '../features/auth/auth';
import { dropdownApi } from '../features/dropdown/dropdown-api';
import { baseApi, pjpSlice } from '../features/base/base-api';
import { tadaApi, tadaSlice } from '../features/tada/tadaApi';
import {
  promoterBaseApi,
  promoterSlice,
} from '../features/base/promoter-base-api';
import { distributorBaseApi, distributorSlice } from '../features/base/distributor-api';
import { tadaApiV2, tadaV2Slice } from '../features/tada/tadaApiv2';
import { fcmApi } from '../features/fcm/fccm-api';
import { userManualApi } from '../features/user-manual/user-manual-api';
import { clearCheckoutWatch } from '../utils/checkoutWatch';

// AsyncStorage is not encrypted (security retest A13). The only thing kept
// across restarts is the store picked for check-in (a store code), which Mark
// Activity reads after the app is reopened. Everything else is fetched again
// on start; the key and secret live in the Keychain.
const pjpPersistConfig = {
  key: 'pjp',
  storage: AsyncStorage,
  whitelist: ['selectedStore'],
};

// What versions up to 7.4.1 saved: every slice but auth, unencrypted.
export const LEGACY_PERSIST_KEY = 'persist:root';

// The name stays `persistedReducer` (screens read state.persistedReducer.*);
// only pjpSlice.selectedStore is actually persisted.
const persistedReducer = combineReducers({
  authSlice: authSlice.reducer,
  pjpSlice: persistReducer(pjpPersistConfig, pjpSlice.reducer),
  tadaSlice: tadaSlice.reducer,
  promoterSlice: promoterSlice.reducer,
  distributorSlice: distributorSlice.reducer,
  tadaV2Slice: tadaV2Slice.reducer
});

// Every logout (profile screen, or a 401 when the key expired / the device
// was signed out) empties every API cache, so the next person to sign in on
// this phone never sees the previous user's data.
const logoutListener = createListenerMiddleware();
logoutListener.startListening({
  type: 'authSlice/logout',
  effect: (_action, listenerApi) => {
    // The auto check-out service holds the sign-in: stop it and forget it.
    clearCheckoutWatch();
    [
      authApi,
      dropdownApi,
      baseApi,
      promoterBaseApi,
      tadaApi,
      distributorBaseApi,
      tadaApiV2,
      fcmApi,
      userManualApi,
    ].forEach(api => listenerApi.dispatch(api.util.resetApiState() as any));
  },
});

export const store = configureStore({
  reducer: {
    persistedReducer,

    [authApi.reducerPath]: authApi.reducer,
    [dropdownApi.reducerPath]: dropdownApi.reducer,
    [baseApi.reducerPath]: baseApi.reducer,
    [promoterBaseApi.reducerPath]: promoterBaseApi.reducer,
    [tadaApi.reducerPath]: tadaApi.reducer,
    [distributorBaseApi.reducerPath]: distributorBaseApi.reducer,
    [tadaApiV2.reducerPath]: tadaApiV2.reducer,
    [fcmApi.reducerPath]: fcmApi.reducer,
    [userManualApi.reducerPath]: userManualApi.reducer
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({ serializableCheck: false }).prepend(logoutListener.middleware).concat([
      authApi.middleware,
      dropdownApi.middleware,
      baseApi.middleware,
      tadaApi.middleware,
      promoterBaseApi.middleware,
      distributorBaseApi.middleware,
      tadaApiV2.middleware,
      fcmApi.middleware,
      userManualApi.middleware
    ]),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const persistor = persistStore(store);
