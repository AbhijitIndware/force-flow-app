import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import moment from 'moment';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import PageHeader from '../../../components/ui/PageHeader';
import {SoAppStackParamList} from '../../../types/Navigation';
import {DistributorForApproval} from '../../../types/baseType';
import {useGetDistributorsToApproveQuery} from '../../../features/base/base-api';
import {usePagedList} from '../../../hooks/usePagedList';
import {Colors} from '../../../utils/colors';
import {flexCol} from '../../../utils/styles';
import {Fonts} from '../../../constants';

type Props = {
  navigation: NativeStackNavigationProp<
    SoAppStackParamList,
    'DistributorsToApproveScreen'
  >;
};

/** Page size of the list; the Home link asks for the same page to share it. */
export const DISTRIBUTORS_TO_APPROVE_PAGE_SIZE = 20;

const age = (creation?: string) => {
  if (!creation) {
    return '';
  }
  const m = moment(creation.replace(' ', 'T'));
  return m.isValid() ? m.fromNow() : '';
};

/** "New distributor" for Pending, "Edited" for an approved one changed since. */
export const distributorApprovalKind = (item: DistributorForApproval) =>
  item.approval_status === 'Edited'
    ? {label: 'Edited', fg: '#1D4ED8', bg: '#EFF6FF', stripe: '#3B82F6'}
    : {label: 'New distributor', fg: '#B45309', bg: '#FFFBEB', stripe: '#F59E0B'};

/** RSM: new and edited distributors of the zone to check, oldest first. */
const DistributorsToApproveScreen = ({navigation}: Props) => {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed !== search) {
        setPage(1);
        setSearch(trimmed);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const {data, currentData, isLoading, isFetching, refetch} =
    useGetDistributorsToApproveQuery(
      {page, page_size: DISTRIBUTORS_TO_APPROVE_PAGE_SIZE, search},
      {refetchOnMountOrArgChange: true, refetchOnFocus: true},
    );

  const list = usePagedList(
    currentData?.message?.distributors,
    page,
    item => item.name,
    search,
  );
  const total = data?.message?.total ?? 0;
  const hasMore = list.length < total;

  const onRefresh = useCallback(() => {
    if (page === 1) {
      refetch();
    } else {
      setPage(1);
    }
  }, [page, refetch]);

  const loadMore = () => {
    if (!isFetching && hasMore) {
      setPage(p => p + 1);
    }
  };

  const renderItem = ({item}: {item: DistributorForApproval}) => {
    const kind = distributorApprovalKind(item);
    const by =
      item.sent_by_name ||
      [item.employee_name, item.employee_designation].filter(Boolean).join(' · ');
    const changes = item.changes_to_check?.trim();
    return (
      <TouchableOpacity
        style={[styles.card, {borderLeftColor: kind.stripe}]}
        activeOpacity={0.85}
        onPress={() =>
          navigation.navigate('DistributorApprovalDetailScreen', {
            distributor: item,
          })
        }>
        <View style={styles.flex}>
          {/* Edited: what changed, at the top of the card */}
          {changes ? (
            <Text style={styles.changes} numberOfLines={3}>
              {changes}
            </Text>
          ) : null}
          <View style={styles.nameRow}>
            <Text style={[styles.name, styles.flex]} numberOfLines={1}>
              {item.distributor_name}
            </Text>
            <View style={[styles.kind, {backgroundColor: kind.bg}]}>
              <Text style={[styles.kindText, {color: kind.fg}]}>
                {kind.label}
              </Text>
            </View>
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {[item.distributor_group, item.contact_person, item.mobile]
              .filter(Boolean)
              .join(' · ') || '—'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {[item.city, item.zone, item.name].filter(Boolean).join(' · ')}
          </Text>
          {!!by && (
            <Text style={styles.by} numberOfLines={1}>
              Sent by {by}
              {item.creation ? ` · ${age(item.creation)}` : ''}
            </Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[flexCol, styles.container]}>
      <PageHeader
        title="Distributors to approve"
        navigation={() => navigation.goBack()}
      />

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search name, ID, city or mobile"
          placeholderTextColor="#94A3B8"
          value={searchInput}
          onChangeText={setSearchInput}
          returnKeyType="search"
        />
        {searchInput ? (
          <TouchableOpacity onPress={() => setSearchInput('')}>
            <Ionicons name="close-circle" size={16} color="#94A3B8" />
          </TouchableOpacity>
        ) : null}
      </View>

      {!isLoading && total > 0 && (
        <Text style={styles.summary}>
          {total} distributor{total === 1 ? '' : 's'} to check · oldest first
        </Text>
      )}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.darkButton} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={item => item.name}
          renderItem={renderItem}
          onEndReached={loadMore}
          onEndReachedThreshold={0.3}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isFetching && page === 1 && !isLoading}
              onRefresh={onRefresh}
            />
          }
          ListFooterComponent={
            isFetching && page > 1 ? (
              <ActivityIndicator style={styles.footer} />
            ) : null
          }
          ListEmptyComponent={
            isFetching ? null : (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="checkmark-done" size={34} color="#15803D" />
                </View>
                <Text style={styles.emptyTitle}>
                  {search ? 'No distributor found' : 'All caught up'}
                </Text>
                <Text style={styles.emptySub}>
                  {search
                    ? 'No waiting distributor matches your search.'
                    : 'No new or edited distributors are waiting for you.'}
                </Text>
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
};

export default DistributorsToApproveScreen;

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1, backgroundColor: Colors.lightBg},
  centered: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  footer: {paddingVertical: 16},
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    padding: 0,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.darkButton,
  },
  summary: {
    marginHorizontal: 16,
    marginTop: 10,
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#64748B',
  },
  list: {paddingHorizontal: 16, paddingVertical: 8, flexGrow: 1},
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  changes: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: '#1E3A8A',
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    padding: 6,
    marginBottom: 6,
  },
  name: {fontFamily: Fonts.semiBold, fontSize: 14, color: '#0F172A'},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  kind: {paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8},
  kindText: {fontFamily: Fonts.semiBold, fontSize: 10},
  meta: {fontFamily: Fonts.regular, fontSize: 11, color: '#64748B'},
  by: {fontFamily: Fonts.regular, fontSize: 10, color: '#94A3B8', marginTop: 2},
  empty: {alignItems: 'center', paddingTop: 80, paddingHorizontal: 30},
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {fontFamily: Fonts.semiBold, fontSize: 15, color: '#0F172A'},
  emptySub: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
});
