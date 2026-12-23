import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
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
import {StoreForApproval} from '../../../types/baseType';
import {useGetStoresToApproveQuery} from '../../../features/base/base-api';
import {usePagedList} from '../../../hooks/usePagedList';
import {imageBaseUrl} from '../../../features/apiBaseUrl';
import {Colors} from '../../../utils/colors';
import {flexCol} from '../../../utils/styles';
import {Fonts} from '../../../constants';

type Props = {
  navigation: NativeStackNavigationProp<
    SoAppStackParamList,
    'StoresToApproveScreen'
  >;
};

/** Page size of the list; the Home link asks for the same page to share it. */
export const STORES_TO_APPROVE_PAGE_SIZE = 20;

const age = (creation?: string) => {
  if (!creation) return '';
  const m = moment(creation.replace(' ', 'T'));
  return m.isValid() ? m.fromNow() : '';
};

/** "New store" for Pending, "Edited" for an approved store changed since. */
export const approvalKind = (item: StoreForApproval) =>
  item.approval_status === 'Edited'
    ? {label: 'Edited', fg: '#1D4ED8', bg: '#EFF6FF', stripe: '#3B82F6'}
    : {label: 'New store', fg: '#B45309', bg: '#FFFBEB', stripe: '#F59E0B'};

/** RSM: new and edited stores of the zone to check, oldest first. */
const StoresToApproveScreen = ({navigation}: Props) => {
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
    useGetStoresToApproveQuery(
      {page, page_size: STORES_TO_APPROVE_PAGE_SIZE, search},
      {refetchOnMountOrArgChange: true, refetchOnFocus: true},
    );

  const stores = usePagedList(
    currentData?.message?.stores,
    page,
    item => item.name,
    search,
  );
  const total = data?.message?.total ?? 0;
  const hasMore = stores.length < total;

  const onRefresh = useCallback(() => {
    if (page === 1) refetch();
    else setPage(1);
  }, [page, refetch]);

  const loadMore = () => {
    if (!isFetching && hasMore) setPage(p => p + 1);
  };

  const renderItem = ({item}: {item: StoreForApproval}) => {
    const kind = approvalKind(item);
    const by =
      item.sent_by_name ||
      [item.created_by_employee_name, item.created_by_employee_designation]
        .filter(Boolean)
        .join(' · ');
    return (
      <TouchableOpacity
        style={[styles.card, {borderLeftColor: kind.stripe}]}
        activeOpacity={0.85}
        onPress={() =>
          navigation.navigate('StoreApprovalDetailScreen', {store: item})
        }>
        {item.store_image ? (
          <Image
            source={{uri: imageBaseUrl + item.store_image}}
            style={styles.photo}
          />
        ) : (
          <View style={[styles.photo, styles.photoEmpty]}>
            <Ionicons name="storefront-outline" size={20} color="#B45309" />
          </View>
        )}
        <View style={{flex: 1}}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, {flex: 1}]} numberOfLines={1}>
              {item.store_name}
            </Text>
            <View style={[styles.kind, {backgroundColor: kind.bg}]}>
              <Text style={[styles.kindText, {color: kind.fg}]}>
                {kind.label}
              </Text>
            </View>
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {[item.store_type, item.store_category].filter(Boolean).join(' · ') ||
              '—'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {[item.city, item.name].filter(Boolean).join(' · ')}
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
        title="Stores to approve"
        navigation={() => navigation.goBack()}
      />

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search store name, code or city"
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
          {total} store{total === 1 ? '' : 's'} to check · oldest first
        </Text>
      )}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.darkButton} />
        </View>
      ) : (
        <FlatList
          data={stores}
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
              <ActivityIndicator style={{paddingVertical: 16}} />
            ) : null
          }
          ListEmptyComponent={
            isFetching ? null : (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="checkmark-done" size={34} color="#15803D" />
                </View>
                <Text style={styles.emptyTitle}>
                  {search ? 'No store found' : 'All caught up'}
                </Text>
                <Text style={styles.emptySub}>
                  {search
                    ? 'No waiting store matches your search.'
                    : 'No new or edited stores are waiting for you.'}
                </Text>
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
};

export default StoresToApproveScreen;

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.lightBg},
  centered: {flex: 1, justifyContent: 'center', alignItems: 'center'},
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
  photo: {width: 52, height: 52, borderRadius: 10},
  photoEmpty: {
    backgroundColor: '#FFFBEB',
    alignItems: 'center',
    justifyContent: 'center',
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
