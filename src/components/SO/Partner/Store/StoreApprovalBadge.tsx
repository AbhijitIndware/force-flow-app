import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {Fonts} from '../../../../constants';
import {APPROVAL_BADGE, getApprovalStatus} from '../../../../utils/storeApproval';

type StoreLike = {
  approval_status?: string | null;
  rejection_reason?: string | null;
};

/** "Waiting for RSM approval" / "Edited - RSM to check" / "Rejected by RSM";
 *  nothing when Approved. */
export const StoreApprovalBadge = ({
  store,
  small,
}: {
  store?: StoreLike | null;
  small?: boolean;
}) => {
  const status = getApprovalStatus(store);
  if (status === 'Approved') return null;
  const b = APPROVAL_BADGE[status];
  return (
    <View
      style={[
        styles.badge,
        small && styles.badgeSmall,
        {backgroundColor: b.bg, borderColor: b.border},
      ]}>
      <Ionicons
        name={
          status === 'Pending'
            ? 'time-outline'
            : status === 'Edited'
            ? 'create-outline'
            : 'close-circle-outline'
        }
        size={small ? 11 : 13}
        color={b.fg}
      />
      <Text style={[styles.badgeText, small && styles.badgeTextSmall, {color: b.fg}]}>
        {b.label}
      </Text>
    </View>
  );
};

/**
 * Pending: a line saying it can't be used yet. Edited: still usable, the RSM
 * will check the change. Rejected: the RSM's reason and an Edit button (saving
 * sends it back to the RSM). Nothing when Approved.
 */
export const StoreApprovalNotice = ({
  store,
  onEdit,
  compact,
}: {
  store?: StoreLike | null;
  onEdit?: () => void;
  compact?: boolean;
}) => {
  const status = getApprovalStatus(store);
  if (status === 'Approved') return null;
  const b = APPROVAL_BADGE[status];
  const reason = store?.rejection_reason?.trim();
  return (
    <View
      style={[
        styles.notice,
        compact && styles.noticeCompact,
        {backgroundColor: b.bg, borderColor: b.border},
      ]}>
      <View style={{flex: 1}}>
        {status === 'Pending' ? (
          <Text style={[styles.noticeText, {color: b.fg}]}>
            Your RSM has to approve this store before it can be used for a
            PJP, check-in or order.
          </Text>
        ) : status === 'Edited' ? (
          <Text style={[styles.noticeText, {color: b.fg}]}>
            The change is saved and the store can still be used. Your RSM
            will check it.
          </Text>
        ) : (
          <>
            <Text style={[styles.noticeTitle, {color: b.fg}]}>
              Reason from RSM
            </Text>
            <Text
              style={[styles.noticeText, {color: '#7F1D1D'}]}
              numberOfLines={compact ? 3 : undefined}>
              {reason || 'No reason given.'}
            </Text>
          </>
        )}
      </View>
      {status === 'Rejected' && onEdit ? (
        <TouchableOpacity
          onPress={onEdit}
          activeOpacity={0.8}
          style={[styles.editBtn, {borderColor: b.fg}]}>
          <Ionicons name="create-outline" size={14} color={b.fg} />
          <Text style={[styles.editText, {color: b.fg}]}>Edit</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  badgeSmall: {paddingHorizontal: 6, paddingVertical: 2},
  badgeText: {fontFamily: Fonts.medium, fontSize: 11},
  badgeTextSmall: {fontSize: 10},
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  noticeCompact: {marginBottom: 0, marginTop: 8, padding: 8},
  noticeTitle: {fontFamily: Fonts.semiBold, fontSize: 12, marginBottom: 2},
  noticeText: {fontFamily: Fonts.regular, fontSize: 12, lineHeight: 17},
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  editText: {fontFamily: Fonts.semiBold, fontSize: 12},
});
