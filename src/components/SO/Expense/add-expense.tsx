import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React, {useEffect, useRef, useState} from 'react';
import {Colors} from '../../../utils/colors';
import {Size} from '../../../utils/fontSize';
import {Fonts} from '../../../constants';
import {CirclePlus} from 'lucide-react-native';
import moment from 'moment';
import AddExpenseModal from './add-expense-modal';
import Toast from 'react-native-toast-message';
import {
  useCreateExpenseDraftMutation,
  useAddExpenseRowMutation,
  useSubmitExpenseClaimMutation,
  useDeleteExpenseRowMutation,
  useReviseExpenseClaimMutation,
  useRecallExpenseClaimMutation,
  useGetClaimDetailQuery,
  useAddRowBillMutation,
  useRemoveRowBillMutation,
} from '../../../features/tada/tadaApiv2';
import {BillFile} from './AddExpense/BillPickerSheet';
import {fileToBase64} from '../../../utils/fileUtils';
import {validateFile} from '../../../utils/uploadValidation';
import {useAppSelector} from '../../../store/hook';
import ReusableDatePicker from '../../ui-lib/reusable-date-picker';
import {Switch} from 'react-native-paper';
import {EmployeeStrip} from './AddExpense/EmployeeStrip';
import {PjpSelectionDropdown} from './AddExpense/PjpSelectionDropdown';
import {DraftStatusBadge} from './AddExpense/DraftStatusBadge';
import {ProgressOverlay} from './AddExpense/ProgressOverlay';
import ResultModal from '../../ui/ResultModal';
import {ExpenseRowCard} from './AddExpense/ExpenseRowCard';
import {ExpenseClaimResponse} from '../../../types/tadaType';
import {
  getUserFacingError,
  getSafeServerMessage,
  isServerSuccess,
  getServerBody,
  getServerErrorCode,
} from '../../../utils/errorMessage';

export type LocalExpenseItem = {
  expense_type: string;
  expense_date: string;
  custom_claim_description: string;
  amount: number;
  attachment?: any;
  ta_mode?: string;
  ta_rail_class?: string;
  is_local?: 0 | 1;
  telecom_bill_month?: string;
  mobile_number?: string;
  ta_km?: number;
  incidental_bill_month?: string;
  row_id?: string;
  is_self_arranged_stay?: number;
  /** Server's amount for the row after its rules (set once saved) */
  sanctioned_amount?: number;
};

type Props = {
  navigation: any;
  existingClaimId?: string;
  existingDetail: ExpenseClaimResponse | undefined;
};

const AddExpenseComponent = ({
  navigation,
  existingClaimId,
  existingDetail,
}: Props) => {
  const [total, setTotal] = useState(0);
  // Server's claim total after its rules; null until the claim is loaded
  const [sanctionedTotal, setSanctionedTotal] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [expenses, setExpenses] = useState<LocalExpenseItem[]>([]);
  const [claimId, setClaimId] = useState<string | null>(
    existingClaimId || null,
  );
  const [loading, setLoading] = useState(false);
  const [uploadStep, setUploadStep] = useState('');
  const [pjpStoreId, setPjpStoreId] = useState('');
  const [selectedDate, setSelectedDate] = useState(
    moment().format('YYYY-MM-DD'),
  );
  const [isSelfArrangedStay, setIsSelfArrangedStay] = useState(false);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const draftAttempted = useRef(false);

  const [createExpenseDraft] = useCreateExpenseDraftMutation();
  const [addExpenseRow] = useAddExpenseRowMutation();
  const [addRowBill] = useAddRowBillMutation();
  const [removeRowBill] = useRemoveRowBillMutation();
  const [submitExpenseClaim] = useSubmitExpenseClaimMutation();
  const [deleteExpenseRow] = useDeleteExpenseRowMutation();
  const [reviseExpenseClaim] = useReviseExpenseClaimMutation();
  const [recallExpenseClaim] = useRecallExpenseClaimMutation();
  const [showRecallConfirm, setShowRecallConfirm] = useState(false);

  const employee = useAppSelector(
    state => state?.persistedReducer?.authSlice?.employee,
  );
  const empId = useAppSelector(
    state => state?.persistedReducer?.authSlice?.empId,
  );

  const workflowStatus: string =
    existingDetail?.message?.data?.workflow_state || '';

  const isDraft = workflowStatus === 'Draft' || !workflowStatus;
  const isPendingApproval = workflowStatus === 'Pending Approval';
  const isApproved = workflowStatus === 'Approved';
  const isRejected = workflowStatus === 'Rejected';
  const isReadOnly = isPendingApproval || isApproved || isRejected;

  const revisionsRemaining =
    existingDetail?.message?.data?.revisions_remaining ?? 1;
  const maxRevisions = existingDetail?.message?.data?.max_revisions ?? 1;
  const isMaxRevisionReached = isRejected && revisionsRemaining <= 0;

  // Edit (recall) is offered only on the user's own claim while it waits for
  // the manager. The server re-checks both.
  const claimOwner = existingDetail?.message?.data?.employee;
  const isOwnClaim = !claimOwner || !empId || claimOwner === empId;
  const canRecall = isPendingApproval && isOwnClaim;

  // One km figure for the employee: Total km (home to home) = journey_km,
  // the server's figure (home → PJP start + PJP km + PJP end → home).
  // Before the claim is loaded, the draft's distance_km is the same total.
  const detailData = existingDetail?.message?.data;
  const totalKm = detailData?.journey_km ?? distanceKm;
  // KM Gone From HQ decides HQ / Ex-HQ / Outstation, so the DA.
  const hqKm = claimId ? detailData?.hq_distance_km : undefined;

  // ── Derive workflow status from API ──
  useEffect(() => {
    const rows = existingDetail?.message?.data?.expenses;
    setSelectedDate(
      existingDetail?.message?.data?.travel_start_date ||
        moment().format('YYYY-MM-DD'),
    );
    setDistanceKm(existingDetail?.message?.data?.distance_km as number);
    setIsSelfArrangedStay(
      existingDetail?.message?.data?.is_self_arranged_stay === 1,
    );
    const serverTotal = existingDetail?.message?.data?.total_sanctioned_amount;
    setSanctionedTotal(typeof serverTotal === 'number' ? serverTotal : null);
    if (!rows?.length) return;
    const mapped: LocalExpenseItem[] = rows.map((r: any) => ({
      expense_type: r.expense_type,
      expense_date: r.date,
      custom_claim_description: r.description,
      amount: Number(r.amount),
      ta_mode: r.ta_mode,
      ta_rail_class: r.ta_rail_class,
      is_local: r.is_local,
      telecom_bill_month: r.telecom_bill_month,
      mobile_number: r.mobile_number,
      ta_km: r.ta_km,
      incidental_bill_month: r.incidental_bill_month,
      row_id: r.row_id,
      sanctioned_amount:
        r.sanctioned_amount != null ? Number(r.sanctioned_amount) : undefined,
      attachment: r.receipt_urls?.length
        ? r.receipt_urls
        : r.receipt_url
        ? [r.receipt_url]
        : null,
    }));
    setExpenses(mapped);
    setTotal(mapped.reduce((s, r) => s + r.amount, 0));
  }, [existingDetail]);

  // Reload the claim from the server. The screen shows it read-only when it
  // is no longer a Draft (e.g. after NOT_DRAFT or CLAIM_EXISTS).
  const reopenClaim = (id: string) => {
    clearFormData();
    navigation.replace('AddExpenseScreen', {claimId: id});
  };

  // NOT_DRAFT: the claim was submitted/approved elsewhere. Show the server's
  // message and reload it read-only instead of leaving the draft screen open.
  const handleNotDraft = (resOrError: any, fallback: string): boolean => {
    if (getServerErrorCode(resOrError) !== 'NOT_DRAFT') return false;
    Toast.show({
      type: 'error',
      text1:
        getSafeServerMessage(getServerBody(resOrError)?.message) ?? fallback,
      position: 'top',
    });
    if (claimId) reopenClaim(claimId);
    return true;
  };

  // ── Step 1: Create Draft ──
  const handleCreateDraft = async () => {
    if (!pjpStoreId) {
      Toast.show({type: 'error', text1: 'Please select a PJP first'});
      return;
    }
    if (claimId) return;
    try {
      setLoading(true);
      setUploadStep('Creating draft...');
      const draftRes = await createExpenseDraft({
        pjp_store_id: pjpStoreId,
        // is_self_arranged_stay: isSelfArrangedStay ? 1 : 0,
      }).unwrap();
      const draftData = draftRes.message.data;
      const serverMsg = getSafeServerMessage(draftRes.message.message);

      // The day already has a claim. Open that claim (read-only when it is
      // not editable) instead of an empty draft.
      if (draftData?.existing_claim && draftData?.claim_id) {
        const editable = draftData.editable === true;
        Toast.show({
          type: editable ? 'info' : 'error',
          text1:
            serverMsg ??
            (editable
              ? 'Opening your existing draft for this day.'
              : 'You already claimed this day.'),
          position: 'top',
        });
        reopenClaim(draftData.claim_id);
        return;
      }
      if (draftRes.message.success === false) {
        Toast.show({
          type: 'error',
          text1: serverMsg ?? 'Failed to create draft',
          position: 'top',
        });
        return;
      }
      const newClaimId = draftData?.claim_id;
      const distance = draftRes.message.data?.distance_km;
      if (!newClaimId) throw new Error('Failed to obtain claim ID');
      setClaimId(newClaimId);
      setDistanceKm(distance as number);
      Toast.show({
        type: 'success',
        text1: 'Draft created! Now add your expenses.',
        position: 'top',
      });
    } catch (error: any) {
      draftAttempted.current = false;
      const errData = getServerBody(error)?.data;
      if (errData?.existing_claim && errData?.claim_id) {
        Toast.show({
          type: 'error',
          text1: getUserFacingError(error, 'You already claimed this day.'),
          position: 'top',
        });
        reopenClaim(errData.claim_id);
        return;
      }
      Toast.show({
        type: 'error',
        text1: getUserFacingError(error, 'Failed to create draft'),
        position: 'top',
      });
    } finally {
      setLoading(false);
      setUploadStep('');
    }
  };

  // Read and validate picked bills. Returns null (after a toast) if one fails.
  const prepareBillImages = async (
    files: BillFile[],
  ): Promise<{mime: string; data: string}[] | null> => {
    const images: {mime: string; data: string}[] = [];
    for (const [i, file] of files.entries()) {
      if (files.length > 1) {
        setUploadStep(`Preparing bill ${i + 1} of ${files.length}...`);
      }
      const base64 = await fileToBase64(file.uri, file.type);
      const validation = validateFile(
        {name: file.name, type: file.type},
        {allowPdf: true, base64Data: base64},
      );
      if (!validation.valid) {
        Toast.show({
          type: 'error',
          text1: `${file.name || 'Bill'} rejected: ${validation.reason}`,
          position: 'top',
        });
        return null;
      }
      images.push({mime: file.type, data: base64});
    }
    return images;
  };

  // ── Bills on a saved row (Draft only) ──
  // The server re-prices the row, so take its amounts from the response.
  const applyRowBillResult = (rowId: string, data: any) => {
    if (!data) return;
    setExpenses(prev =>
      prev.map(e =>
        e.row_id === rowId
          ? {
              ...e,
              attachment: data.receipt_urls?.length ? data.receipt_urls : null,
              sanctioned_amount:
                data.sanctioned_amount != null
                  ? Number(data.sanctioned_amount)
                  : e.sanctioned_amount,
            }
          : e,
      ),
    );
    if (data.total_sanctioned_amount != null) {
      setSanctionedTotal(Number(data.total_sanctioned_amount));
    }
  };

  const runRowBillCall = async (
    step: string,
    fallback: string,
    call: () => Promise<any>,
    rowId: string,
  ) => {
    try {
      setLoading(true);
      setUploadStep(step);
      const res = await call();
      if (res === null) return; // a picked file failed validation (toast shown)
      if (res?.message?.status === 'error' || res?.message?.success === false) {
        if (handleNotDraft(res, 'This claim is no longer a draft.')) return;
        // Show the server's reason, e.g. a rail row's last bill can't go
        Toast.show({
          type: 'error',
          text1: getSafeServerMessage(res?.message?.message) ?? fallback,
          position: 'top',
        });
        return;
      }
      applyRowBillResult(rowId, res?.message?.data);
    } catch (error: any) {
      if (handleNotDraft(error, 'This claim is no longer a draft.')) return;
      Toast.show({
        type: 'error',
        text1: getUserFacingError(error, fallback),
        position: 'top',
      });
    } finally {
      setLoading(false);
      setUploadStep('');
    }
  };

  const handleAddRowBills = (rowId: string, files: BillFile[]) => {
    if (!claimId || !files.length) return;
    return runRowBillCall(
      'Adding bill...',
      'Failed to add the bill',
      async () => {
        const images = await prepareBillImages(files);
        if (!images) return null;
        setUploadStep('Adding bill...');
        return addRowBill({claim_id: claimId, row_id: rowId, images}).unwrap();
      },
      rowId,
    );
  };

  const handleRemoveRowBill = (rowId: string, fileUrl: string) => {
    if (!claimId) return;
    return runRowBillCall(
      'Removing bill...',
      'Failed to remove the bill',
      () =>
        removeRowBill({
          claim_id: claimId,
          row_id: rowId,
          file_url: fileUrl,
        }).unwrap(),
      rowId,
    );
  };

  // BILL_USED: the same bill is on another claim. The Add Expense form
  // stays open with the server's message so another bill can be picked.
  const billUsedMessage = (resOrError: any): string | undefined =>
    getServerErrorCode(resOrError) === 'BILL_USED'
      ? getSafeServerMessage(getServerBody(resOrError)?.message) ??
        getUserFacingError(resOrError, 'This bill is already used in another claim.')
      : undefined;

  // ── Step 2: Add Row ──
  // Resolves with `saved` once the server has the row; `billUsed` when the
  // form should stay open for another bill. Anything else (offline, timeout,
  // server error) keeps the form open with what was typed.
  const handleAddLocalExpense = async (
    item: LocalExpenseItem,
  ): Promise<{billUsed?: string; saved?: boolean} | void> => {
    if (!claimId) {
      Toast.show({type: 'error', text1: 'Please create a draft first.'});
      return;
    }
    try {
      setLoading(true);
      setUploadStep('Adding expense item...');
      const files: any[] = Array.isArray(item.attachment)
        ? item.attachment
        : item.attachment
        ? [item.attachment]
        : [];
      const images = await prepareBillImages(files);
      if (!images) return;
      setUploadStep('Adding expense item...');
      const rowRes = await addExpenseRow({
        claim_id: claimId,
        expense_type: item.expense_type as any,
        amount: item.amount,
        date: item.expense_date,
        description: item.custom_claim_description,
        // Send only `images`: the server stores `image` as a separate bill
        images: images.length ? images : undefined,
        ta_rail_class: item.ta_rail_class as any,
        is_local: item.is_local as any,
        telecom_bill_month: item.telecom_bill_month,
        mobile_number: item.mobile_number,
        ta_km: item.ta_km,
        incidental_bill_month: item.incidental_bill_month,
        is_self_arranged_stay: item.is_self_arranged_stay,
      }).unwrap();
      // Validation failures come back as HTTP 200 with status "error", so
      // unwrap() doesn't throw; don't add the row locally.
      if (
        rowRes?.message?.status === 'error' ||
        rowRes?.message?.success === false
      ) {
        if (handleNotDraft(rowRes, 'This claim is no longer a draft.')) {
          setShowModal(false); // the claim is read-only now
          return;
        }
        const billUsed = billUsedMessage(rowRes);
        if (billUsed) {
          return {billUsed};
        }
        Toast.show({
          type: 'error',
          text1:
            getSafeServerMessage(rowRes.message.message) ??
            'Failed to add expense item',
          position: 'top',
        });
        return;
      }
      const row_id = rowRes?.message?.data?.row_id;
      setExpenses(prev => [...prev, {...item, row_id}]);
      setTotal(prev => prev + item.amount);
      return {saved: true};
    } catch (error: any) {
      if (handleNotDraft(error, 'This claim is no longer a draft.')) {
        setShowModal(false); // the claim is read-only now
        return;
      }
      const billUsed = billUsedMessage(error);
      if (billUsed) {
        return {billUsed};
      }
      Toast.show({
        type: 'error',
        text1: getUserFacingError(error, 'Failed to add expense item'),
        position: 'top',
      });
    } finally {
      setLoading(false);
      setUploadStep('');
    }
  };

  // ── Remove Row ──
  const handleRemoveItem = async (index: number) => {
    const item = expenses[index];
    if (claimId && item.row_id) {
      try {
        setLoading(true);
        setUploadStep('Removing item...');
        const res = await deleteExpenseRow({
          claim_id: claimId,
          row_id: item.row_id,
        }).unwrap();
        if (
          res?.message?.status === 'error' ||
          res?.message?.success === false
        ) {
          if (handleNotDraft(res, 'This claim is no longer a draft.')) return;
          Toast.show({
            type: 'error',
            text1:
              getSafeServerMessage(res.message.message) ??
              'Failed to remove item',
            position: 'top',
          });
          return;
        }
      } catch (error: any) {
        if (handleNotDraft(error, 'This claim is no longer a draft.')) return;
        Toast.show({
          type: 'error',
          text1: getUserFacingError(error, 'Failed to remove item'),
          position: 'top',
        });
        return;
      } finally {
        setLoading(false);
        setUploadStep('');
      }
    }
    setExpenses(prev => prev.filter((_, i) => i !== index));
    setTotal(prev => prev - item.amount);
  };

  // ── Step 3: Submit ──
  const handleSubmitClaim = async () => {
    if (expenses.length === 0) {
      Toast.show({
        type: 'error',
        text1: 'Please add at least one expense item',
      });
      return;
    }
    if (!claimId) {
      Toast.show({type: 'error', text1: 'No active draft found'});
      return;
    }
    try {
      setLoading(true);
      setUploadStep('Finalizing submission...');
      const res = await submitExpenseClaim({claim_id: claimId}).unwrap();
      if (
        res?.message?.status === 'error' ||
        res?.message?.success === false
      ) {
        if (handleNotDraft(res, 'This claim is no longer a draft.')) return;
        Toast.show({
          type: 'error',
          text1:
            getSafeServerMessage(res.message.message) ??
            'Failed to submit expense',
          position: 'top',
        });
        return;
      }
      Toast.show({
        type: 'success',
        text1: 'Expense claim submitted successfully',
        position: 'top',
      });
      clearFormData();
      navigation.goBack();
    } catch (error: any) {
      if (handleNotDraft(error, 'This claim is no longer a draft.')) return;
      Toast.show({
        type: 'error',
        text1: getUserFacingError(error, 'Failed to submit expense'),
        position: 'top',
      });
    } finally {
      setLoading(false);
      setUploadStep('');
    }
  };

  // ── Revise Claim (Rejected → Draft) ──
  const handleReviseClaim = async () => {
    if (!claimId) return;
    try {
      setLoading(true);
      setUploadStep('Revising claim...');
      const res = await reviseExpenseClaim({claim_id: claimId}).unwrap();

      if (res?.message?.status === 'error') {
        Toast.show({
          type: 'error',
          text1:
            getSafeServerMessage(res.message.message) ??
            'Failed to revise claim',
          position: 'top',
        });
        return;
      }

      Toast.show({
        type: 'success',
        text1: 'Claim is now open for revision.',
        position: 'top',
      });
      clearFormData();
      navigation.goBack();
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: getUserFacingError(error, 'Failed to revise claim'),
        position: 'top',
      });
    } finally {
      setLoading(false);
      setUploadStep('');
    }
  };

  // ── Edit after submit (Pending Approval → Draft) ──
  const doRecallClaim = async () => {
    if (!claimId) return;
    try {
      setLoading(true);
      setUploadStep('Pulling claim back to Draft...');
      const res = await recallExpenseClaim({claim_id: claimId}).unwrap();
      const msg = getSafeServerMessage(res?.message?.message);
      if (!isServerSuccess(res)) {
        // e.g. the manager has already acted on it
        Toast.show({
          type: 'error',
          text1: msg ?? 'This claim can no longer be edited.',
          position: 'top',
        });
        return;
      }
      Toast.show({
        type: 'success',
        text1: msg ?? 'Claim is back in Draft. Submit it again when done.',
        position: 'top',
      });
      // It's a Draft now: reload so the usual edit and submit screens apply.
      reopenClaim(claimId);
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: getUserFacingError(error, 'Failed to edit claim'),
        position: 'top',
      });
    } finally {
      setLoading(false);
      setUploadStep('');
    }
  };

  const handleRecallClaim = () => setShowRecallConfirm(true);

  const clearFormData = () => {
    setExpenses([]);
    setTotal(0);
    setPjpStoreId('');
    setClaimId(null);
    setDistanceKm(0);
    setIsSelfArrangedStay(false);
    draftAttempted.current = false;
  };

  const handlePjpSelect = (id: string) => {
    if (id !== pjpStoreId) {
      setClaimId(null);
      setExpenses([]);
      setTotal(0);
      draftAttempted.current = false;
    }
    setPjpStoreId(id);
  };

  const isEditMode = !!existingClaimId;
  // ── Status banner config ──
  const STATUS_BANNER: Record<
    string,
    {label: string; bg: string; color: string; dot: string}
  > = {
    Draft: {label: 'Draft', bg: '#f8fafc', color: '#475569', dot: '#94a3b8'},
    'Pending Approval': {
      label: 'Pending Approval',
      bg: '#fffbeb',
      color: '#d97706',
      dot: '#fbbf24',
    },
    Approved: {
      label: 'Approved',
      bg: '#f0fdf4',
      color: '#16a34a',
      dot: '#22c55e',
    },
    Rejected: {
      label: 'Rejected',
      bg: '#fff1f2',
      color: '#dc2626',
      dot: '#f87171',
    },
  };
  const bannerCfg = STATUS_BANNER[workflowStatus] ?? STATUS_BANNER['Draft'];

  return (
    <View style={styles.container}>
      <EmployeeStrip employee={employee} />
      {/* ── Workflow status banner (only when viewing existing) ── */}
      {/* {existingClaimId && workflowStatus ? (
        <View style={[extraStyles.statusBanner, { backgroundColor: bannerCfg.bg }]}>
          <View style={[extraStyles.statusDot, { backgroundColor: bannerCfg.dot }]} />
          <Text style={[extraStyles.statusBannerText, { color: bannerCfg.color }]}>
            {bannerCfg.label}
          </Text>
          <Text style={extraStyles.readOnlyHint}>
            ·  Revise left: {revisionsRemaining}
          </Text>
        </View>
      ) : null} */}
      {/* ── Date + PJP ── */}
      <View style={styles.rowInputs}>
        <View style={{flex: 1}}>
          <ReusableDatePicker
            label="Date"
            value={selectedDate}
            onChange={(val: string) => setSelectedDate(val)}
            marginBottom={0}
            labelStyle={styles.inputLabel}
            inputStyle={{fontSize: 13}}
            height={42}
            disabled={!!claimId || isReadOnly}
          />
        </View>
        <View style={{flex: 1.3}}>
          <PjpSelectionDropdown
            value={pjpStoreId}
            onSelect={handlePjpSelect}
            selectedDate={selectedDate}
            disabled={!!claimId || isReadOnly}
          />
        </View>
      </View>

      {/* ── Distance KM Display ── */}
      <View style={styles.distanceCard}>
        <View style={styles.distanceContent}>
          <Text style={styles.distanceLabel}>Total KM (Home To Home)</Text>
          <Text style={styles.distanceValue}>
            {totalKm || totalKm === 0 ? `${totalKm} km` : 'N/A'}
          </Text>
        </View>
        {hqKm != null ? (
          <View style={styles.distanceContent}>
            <Text style={styles.distanceLabel}>KM Gone From HQ</Text>
            <Text style={styles.distanceValue}>{hqKm} km</Text>
          </View>
        ) : null}
      </View>

      {/* ── Self Arranged Stay (only before draft, not in edit mode) ── */}

      {/* <View
        style={[
          styles.toggleRow,
          claimId && isEditMode && { backgroundColor: '#E2E8F0', opacity: 0.6 },
        ]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.toggleTitle}>Self Arranged Stay</Text>
          <Text style={styles.toggleSub}>
            {claimId && isEditMode
              ? 'Cannot be changed while updating'
              : 'Enable if you arranged your own lodging'}
          </Text>
        </View>
        <Switch
          value={isSelfArrangedStay}
          disabled={claimId && isEditMode ? true : false || expenses.length > 0}
          trackColor={{ false: '#CBD5E1', true: Colors.primary + '80' }}
          thumbColor={isSelfArrangedStay ? Colors.primary : '#f4f3f4'}
          onValueChange={setIsSelfArrangedStay}
        />
      </View> */}

      {/* ── Draft Status Badge ── */}
      {claimId && (
        <DraftStatusBadge
          claimId={claimId}
          itemCount={expenses.length}
          status={existingDetail?.message?.data?.workflow_state}
          revisionsRemaining={
            existingDetail?.message?.data?.revisions_remaining
          }
          maxRevisions={existingDetail?.message?.data?.max_revisions}
        />
      )}

      {/* ── Expense Section Header ── */}
      {claimId && (
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>Expenses</Text>
            <Text style={styles.addBtnTotal}>
              ₹ {total.toLocaleString('en-IN')}
            </Text>
            {sanctionedTotal != null && sanctionedTotal !== total ? (
              <Text style={styles.sanctionedTotal}>
                Sanctioned ₹ {sanctionedTotal.toLocaleString('en-IN')}
              </Text>
            ) : null}
          </View>
          {isDraft && (
            <TouchableOpacity
              disabled={loading}
              onPress={() => setShowModal(true)}
              style={styles.addBtn}>
              <CirclePlus size={16} color={Colors.darkButton} />
              <Text style={styles.addBtnLabel}>Add Expense</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      <AddExpenseModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onAddExpense={handleAddLocalExpense}
        selectedDate={selectedDate}
      />

      {/* ── Expense List ── */}
      {claimId && (
        <Animated.ScrollView contentContainerStyle={styles.listContent}>
          {expenses.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No items added</Text>
              <Text style={styles.emptySubtitle}>
                Tap the '+' icon above to add your first expense.
              </Text>
            </View>
          ) : (
            expenses.map((expense, index) => (
              <ExpenseRowCard
                key={expense.row_id || index}
                expense={expense}
                loading={loading}
                onRemove={isDraft ? () => handleRemoveItem(index) : undefined}
                onAddBills={
                  isDraft && expense.row_id
                    ? files => handleAddRowBills(expense.row_id!, files)
                    : undefined
                }
                onRemoveBill={
                  isDraft && expense.row_id
                    ? url => handleRemoveRowBill(expense.row_id!, url)
                    : undefined
                }
              />
            ))
          )}
        </Animated.ScrollView>
      )}

      {/* ── Action Button ── */}
      {!claimId ? (
        <TouchableOpacity
          style={[
            styles.actionBtn,
            {backgroundColor: Colors.darkButton},
            (!pjpStoreId || loading) && styles.disabled,
          ]}
          onPress={handleCreateDraft}
          disabled={!pjpStoreId || loading}>
          <Text style={styles.actionBtnText}>Create Draft</Text>
        </TouchableOpacity>
      ) : (
        <>
          {claimId && isDraft ? (
            <TouchableOpacity
              style={[
                styles.actionBtn,
                {backgroundColor: Colors.darkButton},
                (loading || expenses.length === 0) && styles.disabled,
              ]}
              onPress={handleSubmitClaim}
              disabled={loading || expenses.length === 0}>
              <Text style={styles.actionBtnText}>Submit Claim</Text>
            </TouchableOpacity>
          ) : claimId && isRejected ? (
            <View style={styles.rejectedActions}>
              <Text
                style={[
                  styles.revisionInfo,
                  isMaxRevisionReached && styles.revisionInfoBold,
                ]}>
                {isMaxRevisionReached
                  ? 'Revisions count reached max.'
                  : `Revisions remaining: ${revisionsRemaining}`}
              </Text>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  isMaxRevisionReached
                    ? {backgroundColor: '#94A3B8', flex: 1}
                    : {backgroundColor: '#dc2626', flex: 1},
                  (loading || isMaxRevisionReached) && styles.disabled,
                ]}
                onPress={handleReviseClaim}
                disabled={loading || isMaxRevisionReached}>
                <Text style={styles.actionBtnText}>
                  {isMaxRevisionReached
                    ? 'Max Revisions Reached'
                    : 'Revise Claim'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : claimId && canRecall ? (
            <TouchableOpacity
              style={[
                styles.actionBtn,
                {backgroundColor: Colors.darkButton},
                loading && styles.disabled,
              ]}
              onPress={handleRecallClaim}
              disabled={loading}>
              <Text style={styles.actionBtnText}>Edit Claim</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.actionBtn,
                {backgroundColor: Colors.darkButton},
                styles.disabled,
              ]}>
              <Text style={styles.actionBtnText}>Submit Claim</Text>
            </TouchableOpacity>
          )}
        </>
      )}

      <ResultModal
        result={
          showRecallConfirm
            ? {
                tone: 'warning',
                title: 'Edit this claim?',
                message:
                  'Pull this claim back to Draft to correct it? Submit it again when done.',
                points: [
                  'Your manager won’t see it until you submit again.',
                  'This doesn’t use up a revision.',
                ],
                buttonLabel: 'Cancel',
                action: {label: 'Edit claim', onPress: doRecallClaim},
              }
            : null
        }
        onClose={() => setShowRecallConfirm(false)}
      />

      <ProgressOverlay visible={loading} step={uploadStep} />
    </View>
  );
};

export default AddExpenseComponent;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  distanceCard: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#E0F2FE',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 12,
    justifyContent: 'space-between',
  },
  distanceContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  distanceLabel: {
    fontSize: 12,
    fontFamily: Fonts.regular,
    color: '#64748B',
  },
  distanceValue: {
    fontSize: 14,
    fontFamily: Fonts.bold,
    color: Colors.darkButton,
  },
  inputLabel: {
    fontSize: 11,
    fontFamily: Fonts.medium,
    color: '#666',
    marginBottom: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  toggleTitle: {
    fontSize: 13,
    fontFamily: Fonts.medium,
    color: '#334155',
  },
  toggleSub: {
    fontSize: 11,
    fontFamily: Fonts.regular,
    color: '#94A3B8',
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    // marginBottom: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: Fonts.medium,
    fontSize: 16,
    color: Colors.darkButton,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    // justifyContent: 'flex-start',
    gap: 4,
  },
  addBtnTotal: {
    fontSize: Size.sm,
    fontFamily: Fonts.medium,
    color: Colors.darkButton,
  },
  sanctionedTotal: {
    fontSize: Size.xxs,
    fontFamily: Fonts.regular,
    color: Colors.gray,
  },
  listContent: {
    paddingVertical: 8,
  },
  emptyState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: Fonts.bold,
    fontSize: Size.sm,
    color: Colors.darkButton,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: Size.xs,
    color: Colors.gray,
    textAlign: 'center',
    lineHeight: 20,
  },
  actionBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  actionBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.xs,
    color: Colors.white,
  },
  disabled: {
    opacity: 0.5,
  },
  readOnlyBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FBBF24',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  readOnlyBannerApproved: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  readOnlyBannerRejected: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
  },
  readOnlyText: {
    fontFamily: Fonts.medium,
    fontSize: Size.sm,
    color: '#92400E',
    textAlign: 'center',
  },
  readOnlyTextApproved: {
    color: '#166534',
  },
  readOnlyTextRejected: {
    color: '#991B1B',
  },
  addBtnLabel: {
    fontSize: Size.sm,
    fontWeight: '600',
    color: Colors.darkButton,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rejectedActions: {
    flexDirection: 'row',
    gap: 1,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  revisionInfo: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    width: '100%',
    // marginBottom: 2,
  },
  revisionInfoBold: {
    fontFamily: Fonts.bold,
    color: '#dc2626',
  },
});

// ── Additional styles (merge with existing StyleSheet) ──
const extraStyles = StyleSheet.create({
  // Status banner at top
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 0,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusBannerText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  readOnlyHint: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.danger,
  },

  // Approve / Reject row
  approvalRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    marginBottom: 16,
  },
  rejectBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#dc2626',
  },
  rejectBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#dc2626',
  },
  approveBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#16a34a',
  },
  approveBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#fff',
  },

  // Read-only footer bar
  readOnlyBar: {
    marginTop: 10,
    marginBottom: 16,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
  },
  readOnlyBarText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#64748b',
  },
});
