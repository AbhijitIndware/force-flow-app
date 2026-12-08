import React from 'react';
import {Sun} from 'lucide-react-native';
import {Colors} from '../../../utils/colors';
import {useGetHolidayWorkRequestsQuery} from '../../../features/base/base-api';
import {ApprovalLinkCard} from './LateCheckinApprovalLink';
import {HOLIDAY_WORK_LIST_DAYS} from './holiday-work-approval-list-component';

interface Props {
  navigation: any;
}

/** Manager home card: Sunday / holiday work requests waiting for a decision. */
const HolidayWorkApprovalLink: React.FC<Props> = ({navigation}) => {
  // Same query args as the list screen so they share one cache entry.
  const {data} = useGetHolidayWorkRequestsQuery({days: HOLIDAY_WORK_LIST_DAYS});
  const pendingCount =
    data?.message?.data?.filter(r => r.can_decide).length ?? 0;
  return (
    <ApprovalLinkCard
      title="Sunday / Holiday Work"
      idleSubtitle="Review requests to work on a day off"
      pendingCount={pendingCount}
      icon={<Sun strokeWidth={2} color={Colors.white} size={20} />}
      onPress={() => navigation.navigate('HolidayWorkApprovalScreen')}
    />
  );
};

export default HolidayWorkApprovalLink;
