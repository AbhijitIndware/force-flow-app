import {store} from '../store/store';
import {baseApi} from '../features/base/base-api';
import {navigate} from './navigationRef';

/**
 * A distributor approval notification, tapped as a push or in the
 * notification list: {type: "distributor_approval", distributor, status, action}.
 * action "check" (RSM): the approve screen (it shows the details if the
 * distributor is no longer waiting). action "view": the details.
 */
export function openDistributorApprovalNotification(
  data?: Record<string, any>,
) {
  store.dispatch(
    baseApi.util.invalidateTags(['DistributorApproval', 'Distributor']),
  );
  const distributorId = data?.distributor;
  if (!distributorId) {
    navigate('NotificationListScreen');
  } else if (data?.action === 'check') {
    navigate('DistributorApprovalDetailScreen', {distributorId});
  } else {
    navigate('DistributorDetailScreen', {distributorId});
  }
}
