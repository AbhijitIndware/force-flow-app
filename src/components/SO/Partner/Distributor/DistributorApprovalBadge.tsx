import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {Fonts} from '../../../../constants';
import {
  DISTRIBUTOR_BADGE,
  distributorBadgeText,
  getDistributorApprovalStatus,
} from '../../../../utils/distributorApproval';

type DistributorLike = {
  approval_status?: string | null;
  rejection_reason?: string | null;
};

/** "Waiting for RSM approval" / "RSM is checking your change" /
 *  "Rejected: <reason>"; nothing when Approved. */
export const DistributorApprovalBadge = ({
  distributor,
  small,
}: {
  distributor?: DistributorLike | null;
  small?: boolean;
}) => {
  const status = getDistributorApprovalStatus(distributor);
  if (status === 'Approved') {
    return null;
  }
  const b = DISTRIBUTOR_BADGE[status];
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
      <Text
        style={[styles.badgeText, small && styles.badgeTextSmall, {color: b.fg}]}
        numberOfLines={small ? 1 : 3}>
        {distributorBadgeText(distributor)}
      </Text>
    </View>
  );
};

/**
 * Pending: it can't be used until the RSM approves. Edited: still usable.
 * Rejected: the RSM's reason and an Edit button (saving sends it back).
 */
export const DistributorApprovalNotice = ({
  distributor,
  onEdit,
  compact,
}: {
  distributor?: DistributorLike | null;
  onEdit?: () => void;
  compact?: boolean;
}) => {
  const status = getDistributorApprovalStatus(distributor);
  if (status === 'Approved') {
    return null;
  }
  const b = DISTRIBUTOR_BADGE[status];
  const reason = distributor?.rejection_reason?.trim();
  return (
    <View
      style={[
        styles.notice,
        compact && styles.noticeCompact,
        {backgroundColor: b.bg, borderColor: b.border},
      ]}>
      <View style={styles.noticeBody}>
        {status === 'Pending' ? (
          <Text style={[styles.noticeText, {color: b.fg}]}>
            Your RSM has to approve this distributor before stores can be put
            under it.
          </Text>
        ) : status === 'Edited' ? (
          <Text style={[styles.noticeText, {color: b.fg}]}>
            The change is saved and you can keep using it. Your RSM will check
            it.
          </Text>
        ) : (
          <>
            <Text style={[styles.noticeTitle, {color: b.fg}]}>
              Rejected by RSM
            </Text>
            <Text
              style={[styles.noticeText, styles.rejectText]}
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
    maxWidth: '100%',
  },
  badgeSmall: {paddingHorizontal: 6, paddingVertical: 2},
  badgeText: {fontFamily: Fonts.medium, fontSize: 11, flexShrink: 1},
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
  noticeBody: {flex: 1},
  noticeTitle: {fontFamily: Fonts.semiBold, fontSize: 12, marginBottom: 2},
  noticeText: {fontFamily: Fonts.regular, fontSize: 12, lineHeight: 17},
  rejectText: {color: '#7F1D1D'},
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
