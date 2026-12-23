import {store} from '../store/store';
import {baseApi} from '../features/base/base-api';
import {navigate} from './navigationRef';

/**
 * A store approval notification, tapped on the notification page or as a
 * push. Payload: {type: "store_approval", store, status, action}.
 * action "check" (RSM): Check new store, with Reject / Edit details / Approve.
 * action "view" (field login): the store's details, with its status.
 */
export function openStoreApprovalNotification(data?: Record<string, any>) {
  // The store's status has just changed: reload what shows it.
  store.dispatch(baseApi.util.invalidateTags(['StoreApproval', 'Store']));
  const storeId = data?.store;
  if (!storeId) {
    navigate('NotificationListScreen');
  } else if (data?.action === 'check') {
    navigate('StoreApprovalDetailScreen', {storeId});
  } else {
    navigate('StoreDetailScreen', {storeId});
  }
}
