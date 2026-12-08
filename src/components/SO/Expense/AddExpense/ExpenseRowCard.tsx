import {
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useState } from 'react';
import { Trash2, Upload } from 'lucide-react-native';
import moment from 'moment';
import { Colors } from '../../../../utils/colors';
import { Fonts } from '../../../../constants';
import { Size } from '../../../../utils/fontSize';
import { LocalExpenseItem } from '../add-expense';
import { imageBaseUrl } from '../../../../features/apiBaseUrl';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { parseExpenseNote } from '../../../../utils/expenseNote';
import { MAX_EXPENSE_ATTACHMENTS } from '../../../../types/schema';
import { BillFile, BillPickerSheet } from './BillPickerSheet';

const TYPE_CONFIG: Record<string, { icon: string; bg: string }> = {
  'Daily Allowance': { icon: '💵', bg: '#EAF3DE' },

  'TA - Auto': { icon: '🛺', bg: '#E6F1FB' },
  'TA - Cab': { icon: '🚕', bg: '#E6F1FB' },
  'TA - Bus': { icon: '🚌', bg: '#E6F1FB' },
  'TA - Rail': { icon: '🚆', bg: '#E6F1FB' },
  'TA - Bike (Petrol)': { icon: '🏍️', bg: '#E6F1FB' },
  'TA - Local Travel': { icon: '🚗', bg: '#E6F1FB' },

  'Lodging / Boarding / Hotel': { icon: '🏨', bg: '#FAEEDA' },

  'Food / Meals': { icon: '🍽️', bg: '#FFF4E5' },

  'Mobile Bill': { icon: '📱', bg: '#EEEDFE' },

  Courier: { icon: '📦', bg: '#FAECE7' },
  Xerox: { icon: '📄', bg: '#FAECE7' },
};

const normalizeExpenseType = (type: string) =>
  type?.replace(/[–—]/g, '-').trim();

type Props = {
  expense: LocalExpenseItem;
  loading: boolean;
  onRemove: any;
  /** Draft claims only: attach more bills to this saved row. */
  onAddBills?: (files: BillFile[]) => void;
  /** Draft claims only: remove one saved bill (its server file_url). */
  onRemoveBill?: (fileUrl: string) => void;
};

const fileNameOf = (attachment: any): string => {
  if (typeof attachment !== 'string') {
    return attachment?.name || 'Bill';
  }
  const last = attachment.split('?')[0].split('/').pop() || 'Bill';
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
};

export const ExpenseRowCard = ({
  expense,
  loading,
  onRemove,
  onAddBills,
  onRemoveBill,
}: Props) => {
  const [showBillSheet, setShowBillSheet] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState('');

  const normalizedExpenseType = normalizeExpenseType(expense.expense_type);
  const config = TYPE_CONFIG[normalizedExpenseType] ?? {
    icon: '💰',
    bg: '#F1EFE8',
  };
  const note = parseExpenseNote(expense.custom_claim_description);
  // `attachment` is an array of server paths (strings) or local files
  const attachments: any[] = Array.isArray(expense.attachment)
    ? expense.attachment
    : expense.attachment
    ? [expense.attachment]
    : [];
  const toUri = (attachment: any) =>
    typeof attachment === 'string'
      ? `${imageBaseUrl}${attachment}`
      : attachment?.uri || attachment?.url;
  const current = attachments[previewIndex];
  const attachmentUri = current ? toUri(current) : undefined;

  const openPreview = (index: number) => {
    setImageError('');
    setPreviewIndex(index);
    setShowImagePreview(true);
  };

  const isPDF = (attachment: any) => {
    const name =
      typeof attachment === 'string'
        ? attachment
        : attachment?.name || attachment?.uri || attachment?.url || '';
    return typeof name === 'string' && name.toLowerCase().includes('.pdf');
  };

  // Saved row of a Draft claim: bills can be added / removed one by one
  const canEditBills = !!onAddBills && !!onRemoveBill;
  const remainingBills = MAX_EXPENSE_ATTACHMENTS - attachments.length;
  const sanctioned = expense.sanctioned_amount;
  const showSanctioned =
    typeof sanctioned === 'number' && sanctioned !== expense.amount;

  return (
    <>
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <View style={[styles.iconBox, { backgroundColor: config.bg }]}>
            <Text style={{ fontSize: 18 }}>{config.icon}</Text>
          </View>

          <View style={styles.body}>
            <Text style={styles.type}>{expense.expense_type}</Text>
            <Text style={styles.meta}>
              {moment(expense.expense_date).format('MMM D, YYYY')}
              {expense.ta_mode ? ` · ${expense.ta_mode}` : ''}
              {expense.ta_rail_class ? ` · ${expense.ta_rail_class}` : ''}
            </Text>
            {note.employee.length ? (
              <Text style={styles.desc} numberOfLines={3}>
                {note.employee.join(' | ')}
              </Text>
            ) : null}
            {note.approver.map((text, i) => (
              <Text key={`a${i}`} style={styles.approverNote}>
                {text}
              </Text>
            ))}
            {note.system.map((text, i) => (
              <Text key={`s${i}`} style={styles.systemNote}>
                Why: {text}
              </Text>
            ))}
            {attachments.length && !canEditBills ? (
              <TouchableOpacity
                style={styles.receiptBtn}
                onPress={() => openPreview(0)}>
                <Ionicons name="attach-outline" size={11} color="#2563eb" />
                <Text style={styles.receiptText}>
                  {attachments.length > 1
                    ? `View Receipts (${attachments.length})`
                    : 'View Receipt'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.right}>
            <Text style={styles.amount}>
              ₹ {expense.amount.toLocaleString('en-IN')}
            </Text>
            {showSanctioned ? (
              <Text style={styles.sanctioned}>
                Sanctioned ₹ {sanctioned!.toLocaleString('en-IN')}
              </Text>
            ) : null}
            {/* Only a Draft's rows can be removed */}
            {onRemove ? (
              <TouchableOpacity
                disabled={loading}
                onPress={onRemove}
                style={[styles.removeBtn, loading && { opacity: 0.5 }]}>
                <Trash2 size={12} color="#A32D2D" />
                <Text style={styles.removeText}>Remove</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {canEditBills ? (
          <View style={styles.bills}>
            <Text style={styles.billsTitle}>
              Bills ({attachments.length}/{MAX_EXPENSE_ATTACHMENTS})
            </Text>
            {attachments.map((bill, index) => (
              <View key={`${String(bill)}-${index}`} style={styles.billRow}>
                <TouchableOpacity
                  style={styles.billMain}
                  onPress={() => openPreview(index)}>
                  {isPDF(bill) ? (
                    <View style={[styles.billThumb, styles.billDocThumb]}>
                      <Text style={{ fontSize: 16 }}>📄</Text>
                    </View>
                  ) : (
                    <Image
                      source={{ uri: toUri(bill) }}
                      style={styles.billThumb}
                      resizeMode="cover"
                    />
                  )}
                  <Text style={styles.billName} numberOfLines={1}>
                    {fileNameOf(bill)}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={loading || typeof bill !== 'string'}
                  onPress={() => onRemoveBill!(bill)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={[styles.billRemove, loading && { opacity: 0.5 }]}>
                  <Text style={styles.billRemoveText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
            {remainingBills > 0 ? (
              <TouchableOpacity
                disabled={loading}
                onPress={() => setShowBillSheet(true)}
                style={[styles.addBillBtn, loading && { opacity: 0.5 }]}>
                <Text style={styles.addBillText}>+ Add bill</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>

      {canEditBills ? (
        <BillPickerSheet
          visible={showBillSheet}
          onClose={() => setShowBillSheet(false)}
          maxFiles={remainingBills}
          limit={MAX_EXPENSE_ATTACHMENTS}
          onPicked={files => onAddBills!(files)}
        />
      ) : null}

      <Modal
        visible={showImagePreview}
        transparent
        animationType="fade"
        onRequestClose={() => setShowImagePreview(false)}>
        <View style={styles.fullScreenOverlay}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => setShowImagePreview(false)}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
          {attachments.length > 1 ? (
            <View style={styles.pager}>
              <TouchableOpacity
                disabled={previewIndex === 0}
                onPress={() => openPreview(previewIndex - 1)}
                style={[
                  styles.pagerBtn,
                  previewIndex === 0 && { opacity: 0.3 },
                ]}>
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.pagerText}>
                {previewIndex + 1} / {attachments.length}
              </Text>
              <TouchableOpacity
                disabled={previewIndex === attachments.length - 1}
                onPress={() => openPreview(previewIndex + 1)}
                style={[
                  styles.pagerBtn,
                  previewIndex === attachments.length - 1 && { opacity: 0.3 },
                ]}>
                <Ionicons name="chevron-forward" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : null}
          {attachmentUri ? (
            isPDF(current) ? (
              <View style={styles.pdfPlaceholder}>
                <Text style={styles.pdfText}>
                  PDF preview is not supported.
                </Text>
              </View>
            ) : (
              <>
                {imageLoading && (
                  <ActivityIndicator
                    size="large"
                    color={Colors.white}
                    style={styles.imageLoader}
                  />
                )}
                <Image
                  source={{ uri: attachmentUri }}
                  style={styles.fullImage}
                  resizeMode="contain"
                  onLoadStart={() => {
                    setImageError('');
                    setImageLoading(true);
                  }}
                  onLoadEnd={() => setImageLoading(false)}
                  onError={() => {
                    setImageLoading(false);
                    setImageError('Unable to load attachment preview.');
                  }}
                />
                {imageError ? (
                  <Text style={styles.previewErrorText}>{imageError}</Text>
                ) : null}
              </>
            )
          ) : (
            <View style={styles.pdfPlaceholder}>
              <Text style={styles.pdfText}>No attachment available</Text>
            </View>
          )}
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    borderWidth: 0.5,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 10,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sanctioned: {
    fontSize: 11,
    fontFamily: Fonts.regular,
    color: Colors.gray,
  },
  bills: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: '#E2E8F0',
    gap: 8,
  },
  billsTitle: {
    fontSize: 12,
    fontFamily: Fonts.medium,
    color: Colors.darkButton,
  },
  billRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  billMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 6,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 0.5,
    borderColor: '#E2E8F0',
  },
  billThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  billDocThumb: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  billName: {
    flex: 1,
    fontSize: 12,
    fontFamily: Fonts.regular,
    color: '#1E293B',
  },
  billRemove: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  billRemoveText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '600',
  },
  addBillBtn: {
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  addBillText: {
    fontSize: 12,
    fontFamily: Fonts.medium,
    color: Colors.darkButton,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  type: {
    fontSize: 14,
    fontFamily: Fonts.medium,
    color: Colors.darkButton,
    marginBottom: 2,
  },
  meta: {
    fontSize: 12,
    fontFamily: Fonts.regular,
    color: Colors.gray,
  },
  desc: {
    fontSize: 11,
    fontFamily: Fonts.regular,
    color: Colors.gray,
    marginTop: 2,
  },
  approverNote: {
    fontSize: 11,
    fontFamily: Fonts.medium,
    color: '#B45309',
    marginTop: 2,
  },
  systemNote: {
    fontSize: 10.5,
    fontFamily: Fonts.regular,
    color: '#94A3B8',
    marginTop: 3,
  },
  attachPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    borderWidth: 0.5,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  attachText: {
    fontSize: 11,
    fontFamily: Fonts.medium,
    color: Colors.gray,
    maxWidth: 120,
  },
  right: {
    alignItems: 'flex-end',
    gap: 8,
    flexShrink: 0,
  },
  amount: {
    fontSize: 15,
    fontFamily: Fonts.medium,
    color: Colors.sucess,
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FCEBEB',
    borderWidth: 0.5,
    borderColor: '#F7C1C1',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  removeText: {
    fontSize: 11,
    fontFamily: Fonts.medium,
    color: '#A32D2D',
  },
  fullScreenOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  fullImage: {
    width: '100%',
    height: '80%',
  },
  closeBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  imageLoader: {
    position: 'absolute',
    top: '45%',
    left: 0,
    right: 0,
  },
  pdfPlaceholder: {
    width: '100%',
    height: '80%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  pdfText: {
    color: Colors.white,
    fontFamily: Fonts.regular,
    fontSize: Size.sm,
    textAlign: 'center',
  },
  previewErrorText: {
    marginTop: 12,
    color: '#F87171',
    fontFamily: Fonts.regular,
    fontSize: Size.xs,
    textAlign: 'center',
  },
  pager: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
    zIndex: 10,
  },
  pagerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pagerText: {
    color: '#fff',
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  receiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  receiptText: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: '#2563eb',
  },
});
