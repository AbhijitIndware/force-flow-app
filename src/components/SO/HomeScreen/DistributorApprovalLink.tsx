import React from 'react';
import {Building2} from 'lucide-react-native';
import {Colors} from '../../../utils/colors';
import {useGetDistributorsToApproveQuery} from '../../../features/base/base-api';
import {ApprovalLinkCard} from './LateCheckinApprovalLink';
import {DISTRIBUTORS_TO_APPROVE_PAGE_SIZE} from '../../../screens/SO/HomeScreen/DistributorsToApproveScreen';
import {useRefetchOnScreenFocus} from '../../../hooks/useRefetchOnScreenFocus';

interface Props {
  navigation: any;
}

/**
 * RSM home card, next to "Stores to approve" (7.5.0): new and edited
 * distributors of the zone. Shown only when the list has some: the server
 * returns none to anyone else, and none while the setting is off.
 */
const DistributorApprovalLink: React.FC<Props> = ({navigation}) => {
  // Same args as the list's first page, so both share one cache entry.
  const {data, refetch} = useGetDistributorsToApproveQuery(
    {page: 1, page_size: DISTRIBUTORS_TO_APPROVE_PAGE_SIZE, search: ''},
    {refetchOnFocus: true, refetchOnMountOrArgChange: true},
  );
  useRefetchOnScreenFocus(refetch);
  const total = data?.message?.total ?? 0;
  if (total <= 0) {
    return null;
  }
  return (
    <ApprovalLinkCard
      title="Distributors to approve"
      idleSubtitle="Check new and edited distributors of your zone"
      pendingCount={total}
      icon={<Building2 strokeWidth={2} color={Colors.white} size={20} />}
      onPress={() => navigation.navigate('DistributorsToApproveScreen')}
    />
  );
};

export default DistributorApprovalLink;
