import React from 'react';
import {Store} from 'lucide-react-native';
import {Colors} from '../../../utils/colors';
import {useGetStoresToApproveQuery} from '../../../features/base/base-api';
import {ApprovalLinkCard} from './LateCheckinApprovalLink';
import {STORES_TO_APPROVE_PAGE_SIZE} from '../../../screens/SO/HomeScreen/StoresToApproveScreen';
import {useRefetchOnScreenFocus} from '../../../hooks/useRefetchOnScreenFocus';

interface Props {
  navigation: any;
}

/**
 * RSM home card: new stores of the zone waiting for approval. Shown only when
 * the list has stores, which is how an RSM is told apart (the server returns
 * none to anyone else, and none while the setting is off).
 */
const StoreApprovalLink: React.FC<Props> = ({navigation}) => {
  // Same args as the list's first page, so both share one cache entry.
  const {data, refetch} = useGetStoresToApproveQuery(
    {page: 1, page_size: STORES_TO_APPROVE_PAGE_SIZE, search: ''},
    {refetchOnFocus: true, refetchOnMountOrArgChange: true},
  );
  useRefetchOnScreenFocus(refetch);
  const total = data?.message?.total ?? 0;
  if (total <= 0) return null;
  return (
    <ApprovalLinkCard
      title="Stores to approve"
      idleSubtitle="Check new and edited stores of your zone"
      pendingCount={total}
      icon={<Store strokeWidth={2} color={Colors.white} size={20} />}
      onPress={() => navigation.navigate('StoresToApproveScreen')}
    />
  );
};

export default StoreApprovalLink;
