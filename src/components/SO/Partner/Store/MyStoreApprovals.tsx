import React, {useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {Fonts} from '../../../../constants';
import {Colors} from '../../../../utils/colors';
import {useGetMyStoreApprovalsQuery} from '../../../../features/base/base-api';
import {StoreForApproval} from '../../../../types/baseType';
import {StoreApprovalBadge, StoreApprovalNotice} from './StoreApprovalBadge';

// The list may come as message.stores or under message.data.
const storesOf = (msg: any): StoreForApproval[] => {
  if (Array.isArray(msg?.stores)) return msg.stores;
  if (Array.isArray(msg?.data)) return msg.data;
  if (Array.isArray(msg?.data?.stores)) return msg.data.stores;
  return [];
};

/**
 * Creator's own Pending and Rejected stores, on the Stores tab. Hidden when
 * there are none (and while the server setting is off).
 */
const MyStoreApprovals = ({navigation}: {navigation: any}) => {
  const {data} = useGetMyStoreApprovalsQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const [open, setOpen] = useState(true);
  const stores = storesOf(data?.message);
  if (stores.length === 0) return null;

  const rejected = stores.filter(s => s.approval_status === 'Rejected').length;

  return (
    <View style={styles.box}>
      <TouchableOpacity
        style={styles.header}
        activeOpacity={0.8}
        onPress={() => setOpen(o => !o)}>
        <Ionicons name="hourglass-outline" size={16} color="#B45309" />
        <View style={{flex: 1}}>
          <Text style={styles.title}>My stores waiting for approval</Text>
          <Text style={styles.sub}>
            {stores.length} store{stores.length === 1 ? '' : 's'}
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
        stores.map(store => (
          <TouchableOpacity
            key={store.name}
            activeOpacity={0.85}
            style={styles.row}
            onPress={() =>
              navigation.navigate('StoreDetailScreen', {storeId: store.name})
            }>
            <View style={styles.rowTop}>
              <View style={{flex: 1}}>
                <Text style={styles.name} numberOfLines={1}>
                  {store.store_name}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {[store.name, store.city].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <StoreApprovalBadge store={store} small />
            </View>
            {store.approval_status === 'Rejected' ? (
              <StoreApprovalNotice
                compact
                store={store}
                onEdit={() =>
                  navigation.navigate('AddStoreScreen', {storeId: store.name})
                }
              />
            ) : null}
          </TouchableOpacity>
        ))}
    </View>
  );
};

export default MyStoreApprovals;

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginTop: 8,
    marginBottom: 4,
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
