import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {readCheckoutLocation} from '../../../utils/checkoutLocation';
import {stopCheckoutWatch} from '../../../utils/checkoutWatch';
import {useStopWatchWhenClosed} from '../../../hooks/useStopWatchWhenClosed';
import {useCheckoutReminder} from '../../../utils/checkoutReminder';
import {
  Alert,
  AppState,
  RefreshControl,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useIsFocused} from '@react-navigation/native';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import DateTimePicker from '@react-native-community/datetimepicker';

import {flexCol} from '../../../utils/styles';
import {Colors} from '../../../utils/colors';
import {
  getCurrentLocation,
  requestLocationPermission,
} from '../../../utils/utils';
import {useAppDispatch, useAppSelector} from '../../../store/hook';
import {SoAppStackParamList} from '../../../types/Navigation';
import {ICheckOut, LocationPayload, StoreData} from '../../../types/baseType';

import {
  resetLocation,
  setSelectedStore,
  useCheckOutMutation,
  useGetAsmAttendanceTabQuery,
  useGetAsmPjpTargetVsAchievementQuery,
  useGetAsmTargetVsAchievementQuery,
  useGetLocationTrackerQuery,
  useGetProdCountQuery,
  useStartPjpMutation,
  useEndPjpMutation,
  useGetMyMonthQuery,
  useGetActivityCheckInStatusQuery,
  useActivityCheckOutMutation,
  usePjpInitializeMutation,
  useGetPjpNextActionQuery,
  useGetDailyPjpByIdQuery,
  useGetDirectAttendanceStatusQuery,
  baseApi,
} from '../../../features/base/base-api';

import LoadingScreen from '../../../components/ui/LoadingScreen';
import {HeaderSection} from '../../../components/SO/HomeScreen/HeaderSection';
import {StatsOverview} from '../../../components/SO/HomeScreen/StatsOverview';
import {
  MyTeamSection,
  MyTeamPeriodChoice,
} from '../../../components/SO/HomeScreen/MyTeamSection';
import {MyMonthSection} from '../../../components/SO/HomeScreen/MyMonthSection';
import {useHasTeam} from '../../../hooks/useHasTeam';
import {ActivityCheckInBlock} from '../../../components/SO/HomeScreen/ActivityCheckInBlock';
import {QuickLinks} from '../../../components/SO/HomeScreen/QuickLinks';
import {NeedHelp} from '../../../components/SO/HomeScreen/NeedHelp';
import {ClaimsSection} from '../../../components/SO/HomeScreen/ClaimsSection';
import LateCheckinApprovalLink from '../../../components/SO/HomeScreen/LateCheckinApprovalLink';
import PjpReopenApprovalLink from '../../../components/SO/HomeScreen/PjpReopenApprovalLink';
import HolidayWorkApprovalLink from '../../../components/SO/HomeScreen/HolidayWorkApprovalLink';
import StoreApprovalLink from '../../../components/SO/HomeScreen/StoreApprovalLink';
import DistributorApprovalLink from '../../../components/SO/HomeScreen/DistributorApprovalLink';
import {CheckoutConfirmModal} from '../../../components/SO/HomeScreen/CheckoutConfirmModal';
import {useGetProfileDataQuery} from '../../../features/auth/auth';
import {
  getUserFacingError,
  getSafeServerMessage,
  getServerBody,
  getServerCode,
  isServerSuccess,
} from '../../../utils/errorMessage';
import ResultModal from '../../../components/ui/ResultModal';
import {PromotorShift} from '../../../components/SO/HomeScreen/PromoterShift';

// ─── Types ────────────────────────────────────────────────────────────────────

type NavigationProp = NativeStackNavigationProp<
  SoAppStackParamList,
  'HomeScreen'
>;
type Props = {navigation: NavigationProp; route: any};
type FilterMode = 'month' | 'date_range';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractServerMessage(resp: any): string | null {
  try {
    if (!resp?._server_messages) return null;
    const arr = JSON.parse(resp._server_messages);
    if (!arr?.length) return null;
    return getSafeServerMessage(JSON.parse(arr[0])?.message) ?? null;
  } catch {
    return null;
  }
}

async function getLocation(): Promise<string | null> {
  const granted = await requestLocationPermission();
  if (!granted) {
    Toast.show({type: 'error', text1: '📍 Location permission required'});
    return null;
  }
  return await getCurrentLocation();
}

async function getParsedLocation() {
  const location = await getLocation();
  if (!location) return null;
  const [latitude, longitude] = location.split(',').map(Number);
  if (isNaN(latitude) || isNaN(longitude)) return null;
  return {latitude, longitude};
}

// ─── Component ────────────────────────────────────────────────────────────────

const HomeScreen = ({navigation}: Props) => {
  // Worked out each render (local time) so it rolls over at midnight.
  const TODAY = moment().format('YYYY-MM-DD');
  const dispatch = useAppDispatch();
  const isFocused = useIsFocused();

  const currentMonth = moment().month() + 1;
  const currentYear = moment().year();

  // ── Global state ────────────────────────────────────────────────────────────
  const employee = useAppSelector(s => s.persistedReducer.authSlice.employee);
  const isSoOrIsr =
    employee?.designation === 'Sales Officer' ||
    employee?.designation === 'ISR';

  // Fetch the full employee profile by id so the header greeting and stats
  // show the latest details even after a cold start (authSlice.employee is
  // restored with only zone/designation).
  const empId = useAppSelector(s => s.persistedReducer.authSlice.empId);
  useGetProfileDataQuery(
    {emp_id: empId as string},
    {refetchOnMountOrArgChange: true, refetchOnFocus: true, skip: !empId},
  );
  const selectedStore = useAppSelector(
    s => s.persistedReducer.pjpSlice.selectedStore,
  );

  // ── Local state ─────────────────────────────────────────────────────────────
  const [refreshing, setRefreshing] = useState(false);
  const [isStartingPjp, setIsStartingPjp] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedStoreValue, setSelectedStoreValue] =
    useState<StoreData | null>(null);
  const [checkoutModalVisible, setCheckoutModalVisible] = useState(false);
  const [checkoutPayload, setCheckoutPayload] = useState<ICheckOut | null>(
    null,
  );

  // ── Filter state ─────────────────────────────────────────────────────────────
  const [filterMode, setFilterMode] = useState<FilterMode>('month');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [startDate, setStartDate] = useState(
    new Date(currentYear, currentMonth - 1, 1),
  );
  const [endDate, setEndDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickingType, setPickingType] = useState<'start' | 'end'>('start');
  // "Choose dates…" on My team: after From, ask for To straight away.
  const [chainEndPick, setChainEndPick] = useState(false);

  // Home always opens on the current month: on start, and whenever the app
  // comes back to the front (it may have sat in the background for weeks).
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        setFilterMode('month');
        setSelectedMonth(moment().month() + 1);
        setSelectedYear(moment().year());
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, []);

  // ── Computed date params ─────────────────────────────────────────────────────
  // Single source of truth for from/to dates used by SO, DDN, and summary queries
  const dateRangeParams = useMemo(() => {
    if (filterMode === 'month') {
      return {
        from_date: moment({
          year: selectedYear,
          month: selectedMonth - 1,
          day: 1,
        }).format('YYYY-MM-DD'),
        to_date: moment({year: selectedYear, month: selectedMonth - 1})
          .endOf('month')
          .format('YYYY-MM-DD'),
      };
    }
    return {
      from_date: moment(startDate).format('YYYY-MM-DD'),
      to_date: moment(endDate).format('YYYY-MM-DD'),
    };
  }, [filterMode, selectedMonth, selectedYear, startDate, endDate]);

  // The period for My team / My month: a month, or dates.
  const periodParams = useMemo(
    () =>
      filterMode === 'month'
        ? {month: selectedMonth, year: selectedYear}
        : dateRangeParams,
    [filterMode, selectedMonth, selectedYear, dateRangeParams],
  );
  // Params for attendance/pjp/value-target queries
  const apiParams = useMemo(
    () => ({employee: employee?.id as string, ...periodParams}),
    [periodParams, employee],
  );

  // ── Queries ──────────────────────────────────────────────────────────────────
  const pjpWorkflowQuery = useGetPjpNextActionQuery(undefined, {
    refetchOnFocus: true,
  });
  const {
    data: pjpWorkflowData,
    isFetching: isPjpWorkflowLoading,
    refetch: refetchPjpWorkflow,
  } = pjpWorkflowQuery;
  console.log('🚀 ~ HomeScreen ~ pjpWorkflowData:', pjpWorkflowData);

  // Same cache entry as the Attendance card in the header; here only so
  // pull-to-refresh updates it too.
  const {refetch: refetchDirectAttendance} =
    useGetDirectAttendanceStatusQuery();

  const {data: prodData, refetch: refetchProdCount} = useGetProdCountQuery(
    {date: TODAY},
    {refetchOnMountOrArgChange: true},
  );

  const {
    data: locationTrackerData,
    isFetching: isLocationTrackerFetching,
    refetch: refetchLocationTracker,
  } = useGetLocationTrackerQuery(undefined, {refetchOnMountOrArgChange: true});

  const activityStatusQuery = useGetActivityCheckInStatusQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const {data: activityStatusData, refetch: refetchActivityStatus} =
    activityStatusQuery;

  // My team or My month: the same team check as the Sales screen.
  const {hasTeam, known: attendanceKnown} = useHasTeam();

  const {data: attendanceData, refetch: refetchAttendance} =
    useGetAsmAttendanceTabQuery(apiParams, {
      skip: !employee?.id || !hasTeam,
    });

  const {data: pjpTargetData, refetch: refetchPjpTarget} =
    useGetAsmPjpTargetVsAchievementQuery(apiParams, {
      skip: !employee?.id || !hasTeam,
    });

  const {data: valueTargetData, refetch: refetchValueTarget} =
    useGetAsmTargetVsAchievementQuery(apiParams, {
      skip: !employee?.id || !hasTeam,
    });

  const {data: myMonthData, refetch: refetchMyMonth} = useGetMyMonthQuery(
    periodParams,
    {skip: !employee?.id || !attendanceKnown || hasTeam},
  );

  // ── Mutations ────────────────────────────────────────────────────────────────
  const [pjpInitialize, {data: pjpInitData}] = usePjpInitializeMutation();
  const [checkOut, {isLoading: isCheckingOut}] = useCheckOutMutation();
  const [startPjp] = useStartPjpMutation();
  const [endPjp] = useEndPjpMutation();
  const [isEndingPjp, setIsEndingPjp] = useState(false);
  const [showEndTripConfirm, setShowEndTripConfirm] = useState(false);
  const [activityCheckOut, {isLoading: isActivityCheckingOut}] =
    useActivityCheckOutMutation();

  // Store check-out is refused in the first minute after check-in
  // ("too_soon" with wait_seconds): count down and keep the button off.
  const [checkoutReadyAt, setCheckoutReadyAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    if (!checkoutReadyAt) {
      return;
    }
    const timer = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now >= checkoutReadyAt) {
        setCheckoutReadyAt(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [checkoutReadyAt]);
  const checkoutWaitSeconds = checkoutReadyAt
    ? Math.max(0, Math.ceil((checkoutReadyAt - nowMs) / 1000))
    : 0;

  // ── Derived values ───────────────────────────────────────────────────────────
  const pjpState = pjpWorkflowData?.message.data?.current_state;
  const pjpActions = pjpWorkflowData?.message.data?.allowed_actions ?? [];
  const pjpDocumentName =
    pjpWorkflowData?.message.data?.pjp_document_name ?? null;
  const activeStoreId = pjpWorkflowData?.message.data?.active_store_id;
  // The far-stores hint for the outstation question at Start PJP is only in
  // the PJP's own reply (get_pjp_store_by_id), so read it while ready.
  const {data: pjpBeforeStart} = useGetDailyPjpByIdQuery(
    pjpDocumentName ?? '',
    {skip: pjpState !== 'READY_TO_START' || !pjpDocumentName},
  );
  const outstationHint =
    pjpState === 'READY_TO_START'
      ? pjpBeforeStart?.message?.data?.outstation_hint
      : null;
  const lateCheckInInfo = pjpWorkflowData?.message?.data?.late_checkin_info;
  const liveWorkingHours = pjpWorkflowData?.message?.data?.live_working_hours;

  // The open visit's check-in time ("HH:mm:ss", today). Check-out is not
  // allowed in its first minute, so the button waits that out without
  // having to be refused first.
  const storeCheckInTime =
    pjpWorkflowData?.message?.data?.pjp_data?.store_times?.find(
      t => t.store === activeStoreId && !t.check_out_time,
    )?.check_in_time;
  useEffect(() => {
    if (pjpState !== 'STORE_CHECKED_IN' || !storeCheckInTime) {
      return;
    }
    const checkedIn = moment(storeCheckInTime, 'HH:mm:ss.SSSSS');
    if (!checkedIn.isValid()) {
      return;
    }
    const readyAt = checkedIn.valueOf() + 60 * 1000;
    const left = readyAt - Date.now();
    // Only a check-in in the last minute; anything else (another day,
    // phone clock off) is left to the server.
    if (left > 0 && left <= 60 * 1000) {
      setNowMs(Date.now());
      setCheckoutReadyAt(prev => Math.max(prev ?? 0, readyAt));
    }
  }, [pjpState, storeCheckInTime]);
  const isOvernightOutstationJourney =
    pjpWorkflowData?.message?.data?.pjp_data?.pjp_details
      ?.is_overnight_outstation_journey === 1;
  // An overnight trip left open from an earlier day: End PJP is otherwise only
  // on PJP Detail, which the rep can't find from today's Home.
  const openTripDate =
    pjpWorkflowData?.message?.data?.pjp_data?.pjp_details?.date;
  const canEndOpenTrip =
    pjpState === 'PJP_RUNNING_IDLE' &&
    pjpActions.includes('END_PJP') &&
    isOvernightOutstationJourney &&
    !!openTripDate &&
    openTripDate < TODAY;

  const isActivityCheckedIn =
    activityStatusData?.message?.is_checked_in === true;

  // Closed on the server (2-hour auto check-out, night close, another phone,
  // the office): stop the phone's watch, once the status has really loaded.
  useStopWatchWhenClosed(
    'store_visit',
    pjpWorkflowQuery,
    pjpWorkflowData?.message?.data?.current_state === 'STORE_CHECKED_IN',
  );
  useStopWatchWhenClosed('activity', activityStatusQuery, isActivityCheckedIn);
  const isDisabled =
    isLocationTrackerFetching || !locationTrackerData?.message?.data?.enabled;

  const pjpSummary = pjpTargetData?.message?.summary;

  // ── My team / My month ───────────────────────────────────────────────────────
  const periodIncludesToday =
    dateRangeParams.from_date <= TODAY && TODAY <= dateRangeParams.to_date;
  const myTeamLabels = useMemo(() => {
    if (filterMode === 'month') {
      const m = moment({year: selectedYear, month: selectedMonth - 1, day: 1});
      return {label: m.format('MMMM YYYY'), short: m.format('MMMM')};
    }
    const f = moment(dateRangeParams.from_date, 'YYYY-MM-DD');
    const t = moment(dateRangeParams.to_date, 'YYYY-MM-DD');
    const short = `${f.format('D MMM')} – ${t.format('D MMM')}`;
    return {
      label:
        f.year() === t.year()
          ? `${short} ${t.format('YYYY')}`
          : `${f.format('D MMM YYYY')} – ${t.format('D MMM YYYY')}`,
      short,
    };
  }, [filterMode, selectedMonth, selectedYear, dateRangeParams]);

  const handleChooseTeamPeriod = (choice: MyTeamPeriodChoice) => {
    if (choice.kind === 'month') {
      setSelectedMonth(choice.month);
      setSelectedYear(choice.year);
      setFilterMode('month');
      return;
    }
    setFilterMode('date_range');
    setPickingType('start');
    setChainEndPick(true);
    setShowDatePicker(true);
  };

  // ── Refresh ──────────────────────────────────────────────────────────────────
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      pjpInitialize();
      refetchProdCount();
      if (hasTeam) {
        refetchAttendance();
        refetchPjpTarget();
        refetchValueTarget();
      } else if (attendanceKnown) {
        refetchMyMonth();
      }
      refetchLocationTracker();
      refetchActivityStatus();
      refetchPjpWorkflow();
      refetchDirectAttendance();
      // Sunday / holiday work status and the manager's request list
      dispatch(baseApi.util.invalidateTags(['HolidayWork']));
    }, 2000);
  }, [
    pjpInitialize,
    refetchProdCount,
    refetchDirectAttendance,
    refetchAttendance,
    refetchPjpTarget,
    refetchValueTarget,
    refetchLocationTracker,
    refetchMyMonth,
    hasTeam,
    attendanceKnown,
    refetchActivityStatus,
    refetchPjpWorkflow,
    dispatch,
  ]);

  // ── Check-out flow ───────────────────────────────────────────────────────────
  const handleCheckOut = async () => {
    try {
      // Location, accuracy, GPS time and fake-GPS flag; after two failed
      // tries, location_unavailable (7.5.0). null: the user cancelled.
      const location = await readCheckoutLocation();
      if (!location) return;
      setCheckoutPayload({
        store: selectedStore as string,
        ...location,
        validate_geofence: false,
      });
      setCheckoutModalVisible(true);
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: `❌ ${err?.message || 'Location permission denied'}`,
        position: 'top',
      });
    }
  };

  const confirmCheckOut = async () => {
    setCheckoutModalVisible(false);
    if (!checkoutPayload) return;
    try {
      const res = await checkOut(checkoutPayload).unwrap();
      if (res?.message?.success) {
        Toast.show({
          type: 'success',
          text1:
            getSafeServerMessage(res.message.message) ??
            'Checked out successfully',
          position: 'top',
        });
        dispatch(setSelectedStore(''));
        dispatch(resetLocation());
        setSelectedStoreValue(null);
        setCheckoutPayload(null);
        stopCheckoutWatch('store_visit');
      } else {
        showCheckoutRefusal(res, 'Check-out failed');
      }
    } catch (err: any) {
      showCheckoutRefusal(err, 'Check-out failed');
    }
  };

  // The visit stays checked in; on "too_soon" the button waits it out.
  const showCheckoutRefusal = (resOrError: any, fallback: string) => {
    // TEMP (debug builds only): the raw check-out reply, to see why it fails.
    if (__DEV__) {
      console.log(
        'CHECKOUT_DEBUG',
        JSON.stringify({
          status: resOrError?.status,
          data: resOrError?.data ?? resOrError,
        }).slice(0, 2000),
      );
    }
    const body = getServerBody(resOrError);
    // Read from the body or its `data`, whichever the server used.
    const code = getServerCode(resOrError) ?? body?.data?.code;
    if (code === 'too_soon') {
      const wait = Number(body?.wait_seconds ?? body?.data?.wait_seconds);
      if (wait > 0) {
        setNowMs(Date.now());
        setCheckoutReadyAt(Date.now() + wait * 1000);
      }
    }
    Toast.show({
      type: 'error',
      text1:
        getSafeServerMessage(body?.message) ??
        getUserFacingError(resOrError, fallback),
      position: 'top',
    });
  };

  // ── Start PJP ────────────────────────────────────────────────────────────────
  const handleStartPjp = async (isOvernight: boolean = false) => {
    try {
      setIsStartingPjp(true);
      const loc = await getParsedLocation();
      if (!loc) return;

      const existingPjp =
        pjpDocumentName ??
        locationTrackerData?.message?.data?.pjp_records[0]?.name;
      if (!existingPjp) {
        Toast.show({type: 'error', text1: '❌ No PJP found for today'});
        return;
      }

      const payload: LocationPayload = {
        latitude: loc.latitude,
        longitude: loc.longitude,
        data: {
          document_name: existingPjp,
          is_overnight_outstation_journey: isOvernight ? 1 : 0,
        },
      };
      const res = await startPjp(payload).unwrap();
      if (res?.message?.success) {
        Toast.show({
          type: 'success',
          text1: '✅ PJP Started',
          text2: getSafeServerMessage(res.message.message) ?? 'PJP Started',
        });
        refetchLocationTracker();
      } else {
        // e.g. a Sunday / holiday without the manager's approval
        Toast.show({
          type: 'error',
          text1: '❌ Failed to start PJP',
          text2:
            getSafeServerMessage(res?.message?.message) ?? 'Please try again',
        });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: '❌ Failed to start PJP',
        text2: getUserFacingError(err, 'Please try again'),
      });
    } finally {
      setIsStartingPjp(false);
    }
  };

  // ── End an overnight trip left open from an earlier day ─────────────────────
  const handleEndOpenTrip = async () => {
    if (!pjpDocumentName) {
      Toast.show({type: 'error', text1: '❌ No open PJP found'});
      return;
    }
    try {
      setIsEndingPjp(true);
      const loc = await getParsedLocation();
      if (!loc) {
        Toast.show({type: 'error', text1: '❌ Unable to fetch location'});
        return;
      }
      const payload: LocationPayload = {
        latitude: loc.latitude,
        longitude: loc.longitude,
        data: {document_name: pjpDocumentName},
      };
      const res = await endPjp(payload).unwrap();
      const msg = getSafeServerMessage(res?.message?.message);
      if (isServerSuccess(res)) {
        // End PJP closes any open visit or activity on the server: stop the
        // phone's watch too, or it would ask "Still at <store>?" later.
        stopCheckoutWatch('store_visit');
        stopCheckoutWatch('activity');
        Toast.show({type: 'success', text1: '✅ PJP Ended', text2: msg ?? ''});
      } else {
        Toast.show({
          type: 'error',
          text1: '❌ Failed to end PJP',
          text2: msg ?? 'Please try again',
        });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: '❌ Failed to end PJP',
        text2: getUserFacingError(err, 'Please try again'),
      });
    } finally {
      setIsEndingPjp(false);
      refetchPjpWorkflow();
      refetchLocationTracker();
    }
  };

  // ── Activity check-out ───────────────────────────────────────────────────────
  const handleActivityCheckOut = async () => {
    const logId = activityStatusData?.message?.log_id;
    if (!logId) return;
    try {
      const location = await readCheckoutLocation();
      if (!location) return;
      const res = await activityCheckOut({
        log_id: logId,
        ...location,
      }).unwrap();
      if (res.message.success) {
        Toast.show({type: 'success', text1: '✅ Activity Checked Out'});
        stopCheckoutWatch('activity');
        refetchActivityStatus();
      } else {
        // e.g. location_required: the server's own words.
        Toast.show({
          type: 'error',
          text1:
            getSafeServerMessage((res.message as any)?.message) ??
            'Failed to check out',
        });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: getUserFacingError(err, 'Failed to check out'),
      });
    }
  };

  // A check-out reminder was tapped: open the check-out if still checked in
  // (the server may have closed it since); otherwise Home is the answer.
  useCheckoutReminder(
    ['store_visit', 'activity'],
    !!pjpWorkflowData && !isPjpWorkflowLoading && !!activityStatusData,
    ({kind}) => {
      if (kind === 'store_visit' && pjpState === 'STORE_CHECKED_IN') {
        handleCheckOut();
      } else if (kind === 'activity' && isActivityCheckedIn) {
        Alert.alert(
          'Check out of the activity?',
          activityStatusData?.message?.activity_type
            ? `You are still checked in for ${activityStatusData.message.activity_type}.`
            : 'You are still checked in for an activity.',
          [
            {text: 'Not now', style: 'cancel'},
            {text: 'Check out', onPress: () => handleActivityCheckOut()},
          ],
        );
      }
    },
  );

  // ── Effects ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isFocused) pjpInitialize();
  }, [isFocused]);

  useEffect(() => {
    if (activeStoreId) dispatch(setSelectedStore(activeStoreId));
  }, [activeStoreId]);

  useEffect(() => {
    if (selectedStore && pjpInitData?.message?.data?.stores) {
      const match = pjpInitData.message.data.stores.find(
        s => s.store === selectedStore,
      );
      setSelectedStoreValue(match ?? null);
    }
  }, [selectedStore, pjpInitData]);

  useEffect(() => {
    const msg = extractServerMessage(pjpInitData);
    setErrorMessage(msg ?? '');
    if (pjpInitData?.message?.success === false) {
      dispatch(setSelectedStore(''));
      dispatch(resetLocation());
    }
  }, [pjpInitData]);

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[flexCol, {flex: 1, backgroundColor: Colors.lightBg}]}>
      {refreshing ? (
        <LoadingScreen />
      ) : (
        <ScrollView
          nestedScrollEnabled
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }>
          <HeaderSection
            employee={employee}
            selectedStoreValue={selectedStoreValue}
            isActivityCheckedIn={isActivityCheckedIn}
            activityStatusData={activityStatusData}
            isActivityCheckingOut={isActivityCheckingOut}
            handleActivityCheckOut={handleActivityCheckOut}
            locationTrackerData={locationTrackerData}
            isStartingPjp={isStartingPjp}
            handleStartPjp={handleStartPjp}
            handleCheckOut={handleCheckOut}
            checkoutWaitSeconds={checkoutWaitSeconds}
            isLoading={isCheckingOut}
            isDisabled={isDisabled}
            errorMessage={errorMessage}
            navigation={navigation}
            pjpState={pjpState}
            pjpActions={pjpActions}
            dayOffHold={pjpWorkflowData?.message?.data?.day_off_hold}
            lateCheckInInfo={lateCheckInInfo}
            isFetchingNextAction={isPjpWorkflowLoading}
            liveWorkingHours={liveWorkingHours}
            isOvernightOutstationJourney={isOvernightOutstationJourney}
            outstationHint={outstationHint}
            pjpDocumentName={pjpDocumentName}
            canEndOpenTrip={canEndOpenTrip}
            isEndingPjp={isEndingPjp}
            onEndOpenTrip={() => setShowEndTripConfirm(true)}
          />

          <ResultModal
            result={
              showEndTripConfirm
                ? {
                    tone: 'warning',
                    title: 'End PJP?',
                    message: `Your overnight trip from ${moment(
                      openTripDate,
                      'YYYY-MM-DD',
                    ).format('DD MMM YYYY')} is still open. End it now?`,
                    buttonLabel: 'Cancel',
                    action: {label: 'End PJP', onPress: handleEndOpenTrip},
                  }
                : null
            }
            onClose={() => setShowEndTripConfirm(false)}
          />

          {/* Shown right below the header so managers see it on login */}
          {!isSoOrIsr && <LateCheckinApprovalLink navigation={navigation} />}
          {!isSoOrIsr && <PjpReopenApprovalLink navigation={navigation} />}
          {!isSoOrIsr && <HolidayWorkApprovalLink navigation={navigation} />}
          {/* RSM only: hidden when no new store is waiting. */}
          {!isSoOrIsr && <StoreApprovalLink navigation={navigation} />}
          {!isSoOrIsr && <DistributorApprovalLink navigation={navigation} />}

          <StatsOverview prodData={prodData} />

          {showDatePicker && (
            <DateTimePicker
              value={pickingType === 'start' ? startDate : endDate}
              mode="date"
              display="default"
              maximumDate={new Date()}
              onChange={(_, date) => {
                setShowDatePicker(false);
                if (!date) {
                  setChainEndPick(false);
                  return;
                }
                if (pickingType === 'start') {
                  setStartDate(date);
                  if (endDate < date) setEndDate(date);
                  if (chainEndPick) {
                    setPickingType('end');
                    // Open the To picker once the From picker has closed.
                    setTimeout(() => setShowDatePicker(true), 0);
                  }
                } else {
                  setEndDate(date);
                  setChainEndPick(false);
                }
              }}
            />
          )}

          <CheckoutConfirmModal
            visible={checkoutModalVisible}
            checkoutPayload={checkoutPayload}
            onCancel={() => {
              setCheckoutModalVisible(false);
              setCheckoutPayload(null);
            }}
            onConfirm={confirmCheckOut}
          />

          {/* My team for someone with a team; My month for everyone else
              (SO, ISR, an ASE with no one under them). */}
          {attendanceKnown &&
            (hasTeam ? (
              <MyTeamSection
                periodLabel={myTeamLabels.label}
                periodShort={myTeamLabels.short}
                selected={
                  filterMode === 'month'
                    ? {month: selectedMonth, year: selectedYear}
                    : undefined
                }
                includesToday={periodIncludesToday}
                onChoosePeriod={handleChooseTeamPeriod}
                pjpSummary={pjpSummary}
                valueSummary={valueTargetData?.message?.summary}
                attendance={attendanceData?.message}
                apiParams={apiParams}
                today={TODAY}
                navigation={navigation}
              />
            ) : (
              <MyMonthSection
                periodLabel={myTeamLabels.label}
                selected={
                  filterMode === 'month'
                    ? {month: selectedMonth, year: selectedYear}
                    : undefined
                }
                includesToday={periodIncludesToday}
                onChoosePeriod={handleChooseTeamPeriod}
                data={myMonthData?.message}
              />
            ))}

          {/* <ActivityCheckInBlock pjpState={pjpState} navigation={navigation} /> */}

          <NeedHelp navigation={navigation} />

          <QuickLinks navigation={navigation} />

          {!isSoOrIsr && <PromotorShift navigation={navigation} />}

          <ClaimsSection navigation={navigation} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

export default HomeScreen;
