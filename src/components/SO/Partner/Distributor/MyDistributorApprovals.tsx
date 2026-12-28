import React, {useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {Fonts} from '../../../../constants';
import {Colors} from '../../../../utils/colors';
import {useGetMyDistributorApprovalsQuery} from '../../../../features/base/base-api';
import {
  DistributorApprovalBadge,
  DistributorApprovalNotice,
} from './DistributorApprovalBadge';

/**
 * "My distributor approvals" on the Distributors tab (7.5.0): the user's own
 * Pending, Rejected and Edited distributors. Hidden when there are none (and
 * while the server setting is off). A rejected one opens Update Distributor;
 * saving it sends it to the RSM again.
 */
const MyDistributorApprovals = ({navigation}: {navigation: any}) => {
  const {data} = useGetMyDistributorApprovalsQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const [open, setOpen] = useState(true);
  const list = data?.message?.distributors ?? [];
  if (list.length === 0) {
    return null;
  }
  const rejected = list.filter(d => d.approval_status === 'Rejected').length;

  return (
    <View style={styles.box}>
      <TouchableOpacity
        style={styles.header}
        activeOpacity={0.8}
        onPress={() => setOpen(o => !o)}>
        <Ionicons name="hourglass-outline" size={16} color="#B45309" />
        <View style={styles.flex}>
          <Text style={styles.title}>My distributor approvals</Text>
          <Text style={styles.sub}>
            {list.length} distributor{list.length === 1 ? '' : 's'}
            {rejected ? ` · ${rejected} rejected, to correct` : ''}
          </Text>
        </View>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={16}
          color="#64748B"
        />
      </TouchableOpacity>

      {open &&
        list.map(d => {
          const edit = () =>
            navigation.navigate('AddDistributorScreen', {distributorId: d.name});
          const rejectedOne = d.approval_status === 'Rejected';
          return (
            <TouchableOpacity
              key={d.name}
              activeOpacity={0.85}
              style={styles.row}
              onPress={
                rejectedOne
                  ? edit
                  : () =>
                      navigation.navigate('DistributorDetailScreen', {
                        distributorId: d.name,
                      })
              }>
              <View style={styles.rowTop}>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {d.distributor_name}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {[d.name, d.city].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {rejectedOne ? null : (
                  <DistributorApprovalBadge distributor={d} small />
                )}
              </View>
              {rejectedOne ? (
                <DistributorApprovalNotice compact distributor={d} onEdit={edit} />
              ) : null}
            </TouchableOpacity>
          );
        })}
    </View>
  );
};

export default MyDistributorApprovals;

const styles = StyleSheet.create({
  flex: {flex: 1},
  box: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginTop: 8,
    marginBottom: 8,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFBEB',
  },
  title: {fontFamily: Fonts.semiBold, fontSize: 13, color: '#0F172A'},
  sub: {fontFamily: Fonts.regular, fontSize: 11, color: '#64748B'},
  row: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  rowTop: {flexDirection: 'row', alignItems: 'center', gap: 8},
  name: {fontFamily: Fonts.semiBold, fontSize: 13, color: '#0F172A'},
  meta: {fontFamily: Fonts.regular, fontSize: 10, color: '#94A3B8'},
});
