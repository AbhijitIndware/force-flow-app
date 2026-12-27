// AddDistributorForm.tsx
import React, { useEffect, useRef, useState, memo } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import moment from 'moment';
import ReusableDropdown from '../../../ui-lib/resusable-dropdown';
import ReusableInput from '../../../ui-lib/reuseable-input';
import { Colors } from '../../../../utils/colors';
import MapReusableInput from '../../../ui-lib/map-input';
import { Size } from '../../../../utils/fontSize';
import { Fonts } from '../../../../constants';
import { useCheckStoreNameQuery } from '../../../../features/base/base-api';
import StoreNameField from './StoreNameField';
import StoreImagePicker from './StoreImagePicker';

interface Props {
  values: Record<string, any>;
  errors: any;
  touched: any;
  handleBlur: {
    (e: React.FocusEvent<any, Element>): void;
    <T = any>(fieldOrEvent: T): T extends string ? (e: any) => void : void;
  };
  handleChange: {
    (e: React.ChangeEvent<any>): void;
    <T_1 = string | React.ChangeEvent<any>>(
      field: T_1,
    ): T_1 extends React.ChangeEvent<any>
      ? void
      : (e: string | React.ChangeEvent<any>) => void;
  };
  useCityDropdown: boolean;
  setFieldValue: (field: string, value: any) => void;
  scrollY: Animated.Value;
  storeTypeList: { label: string; value: string }[];
  storeCategoryList: { label: string; value: string }[];
  zoneList: { label: string; value: string }[];
  stateList: { label: string; value: string }[];
  cityList: { label: string; value: string }[];
  beatList: { label: string; value: string }[];
  distributorList: { label: string; value: string }[];
  weekOffList: { label: string; value: string }[];
  onTimeSelect: (field: 'start_time' | 'end_time') => void;

  onLoadMoreState?: () => void;
  loadingMoreState?: boolean;
  onLoadMoreCity?: () => void;
  loadingMoreCity?: boolean;
  onLoadMoreZone?: () => void;
  loadingMoreZone?: boolean;

  onLoadMoreType?: () => void;
  loadingMoreType?: boolean;
  onLoadMoreCategory?: () => void;
  loadingMoreCategory?: boolean;
  onLoadMoreDistributor?: () => void;
  loadingMoreDistributor?: boolean;
  onLoadMoreBeat?: () => void;
  loadingMoreBeat?: boolean;

  // 🔍 Search support
  zoneSearchText?: string;
  setZoneSearchText?: (text: string) => void;
  stateSearchText?: string;
  setStateSearchText?: (text: string) => void;
  citySearchText?: string;
  setCitySearchText?: (text: string) => void;

  distributorSearchText?: string;
  setDistributorSearchText?: (text: string) => void;
  typeSearchText?: string;
  setTypeSearchText?: (text: string) => void;
  categorySearchText?: string;
  setCategorySearchText?: (text: string) => void;
  beatSearchText?: string;
  setBeatSearchText?: (text: string) => void;
  isNewCity?: boolean;
  isEdit?: boolean;
  /** Edit Store: get_store_details said can_change_distributor false. */
  distributorLocked?: boolean;
  /** How to show the locked distributor, e.g. "Sharma Agencies · 109848". */
  distributorLabel?: string;
  /**
   * RSM checking a new store before approving: the location stays the
   * creator's (it is where the store was photographed) and no new photo is
   * asked for.
   */
  approveMode?: boolean;
  /**
   * Distributor shown as selected when it isn't on the loaded page (the list
   * loads in full, not searched by the current value).
   */
  distributorSelectedLabel?: string;
  navigation: any
}

const AddStoreForm: React.FC<Props> = memo(({
  isEdit,
  distributorLocked,
  distributorLabel,
  approveMode,
  distributorSelectedLabel,
  values,
  errors,
  touched,
  handleChange,
  handleBlur,
  setFieldValue,
  scrollY,
  storeTypeList,
  storeCategoryList,
  zoneList,
  stateList,
  beatList,
  cityList,
  distributorList,
  weekOffList,
  onTimeSelect,
  useCityDropdown,
  onLoadMoreState,
  loadingMoreState,
  onLoadMoreCity,
  loadingMoreCity,
  onLoadMoreZone,
  loadingMoreZone,

  zoneSearchText,
  setZoneSearchText,
  stateSearchText,
  setStateSearchText,
  citySearchText,
  setCitySearchText,

  distributorSearchText,
  setDistributorSearchText,
  typeSearchText,
  setTypeSearchText,
  categorySearchText,
  setCategorySearchText,
  beatSearchText,
  setBeatSearchText,

  // newly added
  onLoadMoreType,
  loadingMoreType,
  onLoadMoreCategory,
  loadingMoreCategory,
  onLoadMoreDistributor,
  loadingMoreDistributor,
  onLoadMoreBeat,
  loadingMoreBeat,
  isNewCity,
}) => {
  const scrollViewRef = useRef<any>(null);

  // ── Store name duplicate check ──────────────────────────────
  const [debouncedStoreName, setDebouncedStoreName] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    setIsTyping(true);
    const timer = setTimeout(() => {
      setDebouncedStoreName(values.store_name);
      setIsTyping(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [values.store_name]);

  const { data: nameCheckData, isFetching: isCheckingName } =
    useCheckStoreNameQuery(debouncedStoreName, {
      skip: debouncedStoreName.trim().length < 3,
    });
  const storeNameTaken = nameCheckData?.message?.exists === true;
  // ────────────────────────────────────────────────────────────

  const onSelect = (field: string, val: string) => {
    // ❗ do nothing if same value selected
    if (values[field] === val) return;

    setFieldValue(field, val);

    if (field === 'zone') {
      setFieldValue('state', '');
      setFieldValue('city', '');
    } else if (field === 'state') {
      setFieldValue('city', '');
    }
  };

  const scrollUpOnFocus = (yOffset: number = 250) => {
    requestAnimationFrame(() => {
      scrollViewRef.current?.getNode?.()?.scrollTo?.({
        y: yOffset,
        animated: true,
      });
    });
  };



  return (
    <Animated.ScrollView
      ref={scrollViewRef}
      keyboardShouldPersistTaps="handled"
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: false,
      })}
      scrollEventThrottle={16}
      contentContainerStyle={{ padding: 16, paddingHorizontal: 21 }}>
      {/* <ReusableInput
        label="Store Name"
        value={values.store_name}
        onChangeText={handleChange('store_name')}
        onBlur={() => handleBlur('store_name')}
        error={touched.store_name && errors.store_name}
      /> */}
      {/* ── Store Name with live duplicate check ── */}

      <MapReusableInput
        label="Map Location"
        value={values.map_location}
        onChangeText={handleChange('map_location')}
        onBlur={() => handleBlur('map_location')}
        error={touched.map_location && errors.map_location}
        disabled={approveMode}
        marginBottom={5}
      />
      <StoreNameField
        mapLocation={values.map_location}
        value={values.store_name}
        isEdit={isEdit}
        isTyping={isTyping}
        isCheckingName={isCheckingName}
        storeNameTaken={storeNameTaken}
        nameCheckData={nameCheckData}
        touched={touched}
        errors={errors}
        onChangeText={handleChange('store_name')}
        onBlur={() => handleBlur('store_name')}
        setFieldValue={setFieldValue}
        marginBottom={5}
      />
      <ReusableInput
        label="Store Owner Name"
        value={values.store_owner_name}
        onChangeText={handleChange('store_owner_name')}
        onBlur={() => handleBlur('store_owner_name')}
        error={touched.store_owner_name && errors.store_owner_name}
        marginBottom={5}
      />
      {/* <ReusableInput
        label="Store Name"
        value={values.store_name}
        onChangeText={handleChange('store_name')}
        onBlur={() => handleBlur('store_name')}
        error={
          (touched.store_name && errors.store_name) ||
          (!isEdit && values.store_name.trim().length >= 3
            ? isTyping || isCheckingName
              ? 'Checking availability...'
              : storeNameTaken
                ? nameCheckData?.message?.message ??
                'This store name is already taken.'
                : undefined
            : undefined)
        }
      /> */}
      <View style={styles.row}>
        <View style={styles.flex1}>
          <ReusableDropdown
            label="Store Type"
            field="store_type"
            value={values.store_type}
            selectedLabel={values.store_type || undefined}
            data={storeTypeList}
            error={touched.store_type && errors.store_type}
            onChange={(val: string) => {
              onSelect('store_type', val);
              onSelect('store_category', '');
            }}
            onLoadMore={onLoadMoreType}
            loadingMore={loadingMoreType}
            searchText={typeSearchText}
            setSearchText={setTypeSearchText}
            marginBottom={0}
          />
        </View>
        <View style={styles.flex1}>
          <ReusableDropdown
            label="Store Category"
            field="store_category"
            value={values.store_category}
            selectedLabel={values.store_category || undefined}
            data={storeCategoryList}
            error={touched.store_category && errors.store_category}
            onChange={(val: string) => onSelect('store_category', val)}
            onLoadMore={onLoadMoreCategory}
            loadingMore={loadingMoreCategory}
            searchText={categorySearchText}
            setSearchText={setCategorySearchText}
            marginBottom={0}
          />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.flex1}>
          <ReusableInput
            label="Zone"
            value={values.zone}
            disabled={true}
            onChangeText={handleChange('zone')}
            onBlur={() => handleBlur('zone')}
            error={touched.zone && errors.zone}
            marginBottom={0}
          />
        </View>
        <View style={styles.flex1}>
          <ReusableInput
            label="State"
            value={values.state}
            disabled={true}
            onChangeText={handleChange('state')}
            onBlur={() => handleBlur('state')}
            error={touched.state && errors.state}
            marginBottom={0}
          />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.flex1}>
          <ReusableInput
            label="City"
            value={values.city}
            onChangeText={handleChange('city')}
            onBlur={() => handleBlur('city')}
            error={touched.city && errors.city}
            marginBottom={0}
          />
        </View>
        <View style={styles.flex1}>
          <ReusableInput
            label="PIN Code"
            value={values.pin_code}
            onChangeText={handleChange('pin_code')}
            onBlur={() => handleBlur('pin_code')}
            error={touched.pin_code && errors.pin_code}
            keyboardType="numeric"
            marginBottom={0}
          />
        </View>
      </View>


      {/* <ReusableDropdown
        label="Beat"
        field="beat"
        value={values.beat}
        data={beatList}
        error={touched.beat && errors.beat}
        onChange={(val: string) => onSelect('beat', val)}
      /> */}
      {/* Update Store / RSM check only: timings and weekly off (Create
          Store doesn't ask for them). */}
      {isEdit ? (
        <>
          <View style={styles.row}>
            <View style={styles.flex1}>
              <Text style={styles.label}>Start Time</Text>
              <TouchableOpacity
                style={styles.timeInput}
                onPress={() => onTimeSelect('start_time')}>
                <Text style={styles.timeText}>
                  {values.start_time
                    ? moment(values.start_time, 'HH:mm:ss').format('hh:mm A')
                    : 'Select'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.flex1}>
              <Text style={styles.label}>End Time</Text>
              <TouchableOpacity
                style={styles.timeInput}
                onPress={() => onTimeSelect('end_time')}>
                <Text style={styles.timeText}>
                  {values.end_time
                    ? moment(values.end_time, 'HH:mm:ss').format('hh:mm A')
                    : 'Select'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <ReusableDropdown
            label="Weekly Off"
            field="weekly_off"
            value={values.weekly_off}
            data={weekOffList}
            error={touched.weekly_off && errors.weekly_off}
            onChange={(val: string) => onSelect('weekly_off', val)}
            marginBottom={5}
          />
        </>
      ) : null}
      {/* Edit Store with can_change_distributor false: shown, not changeable.
          Distributors are added by the office only, so no "Add New". */}
      {isEdit && distributorLocked ? (
        <View style={styles.lockedWrap}>
          <Text style={styles.lockedLabel}>Distributor</Text>
          <View style={styles.lockedBox}>
            <Text style={styles.lockedText}>
              {distributorLabel || values.distributor || '—'}
            </Text>
          </View>
          <Text style={styles.lockedHint}>
            The distributor of this store can’t be changed.
          </Text>
        </View>
      ) : (
        <ReusableDropdown
          label="Distributor"
          field="distributor"
          value={values.distributor}
          data={distributorList}
          selectedLabel={distributorSelectedLabel}
          error={touched.distributor && errors.distributor}
          onChange={(val: string) => onSelect('distributor', val)}
          onLoadMore={onLoadMoreDistributor}
          loadingMore={loadingMoreDistributor}
          searchText={distributorSearchText}
          setSearchText={setDistributorSearchText}
          onOpen={() => scrollUpOnFocus(400)}
          marginBottom={5}
          emptyText="Distributor not found. Please ask your manager."
        />
      )}

      {approveMode ? null : (
        <StoreImagePicker
          value={values.store_image}
          onChange={(val) => setFieldValue('store_image', val)}
          error={touched.store_image && errors.store_image}
          // Update Store: a new photo only if it changed.
          required={!isEdit}
        />
      )}

      {/* <View style={styles.inputWrapper}>
        <Text style={styles.label}>Start Time</Text>
        <TouchableOpacity
          style={styles.timeInput}
          onPress={() => onTimeSelect('start_time')}>
          <Text style={styles.timeText}>
            {values.start_time
              ? moment(values.start_time, 'HH:mm:ss').format('hh:mm A')
              : 'Select Start Time'}
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.inputWrapper}>
        <Text style={styles.label}>End Time</Text>
        <TouchableOpacity
          style={styles.timeInput}
          onPress={() => onTimeSelect('end_time')}>
          <Text style={styles.timeText}>
            {values.end_time
              ? moment(values.end_time, 'HH:mm:ss').format('hh:mm A')
              : 'Select End Time'}
          </Text>
        </TouchableOpacity>
      </View> */}
      <View style={styles.row}>
        <View style={styles.flex1}>
          <ReusableInput
            label="PAN No"
            placeholder="ABCDE1234F"
            value={values.pan_no}
            onChangeText={t =>
              setFieldValue('pan_no', t.toUpperCase().replace(/[^0-9A-Z]/g, ''))
            }
            onBlur={() => handleBlur('pan_no')}
            error={touched.pan_no && errors.pan_no}
            autoCapitalize="characters"
            maxLength={10}
            privateField
            marginBottom={0}
          />
        </View>
        <View style={styles.flex1}>
          <ReusableInput
            label="GST No"
            placeholder="27ABCDE1234F1Z5"
            value={values.gst_no}
            onChangeText={t =>
              setFieldValue('gst_no', t.toUpperCase().replace(/[^0-9A-Z]/g, ''))
            }
            onBlur={() => handleBlur('gst_no')}
            error={touched.gst_no && errors.gst_no}
            autoCapitalize="characters"
            maxLength={15}
            privateField
            marginBottom={0}
          />
        </View>
      </View>
      <ReusableInput
        label="Address"
        value={values.address}
        onChangeText={handleChange('address')}
        onBlur={() => handleBlur('address')}
        error={touched.address && errors.address}
        marginBottom={5}
      />
    </Animated.ScrollView>
  );
});

export default AddStoreForm;

const styles = StyleSheet.create({
  lockedWrap: { marginBottom: 12 },
  lockedLabel: {
    fontSize: Size.xs,
    color: Colors.black,
    fontFamily: Fonts.regular,
  },
  lockedBox: {
    minHeight: 45,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
    marginTop: 4,
  },
  lockedText: {
    fontSize: Size.xs,
    color: Colors.darkButton,
    fontFamily: Fonts.medium,
  },
  lockedHint: {
    fontSize: 11,
    color: '#64748B',
    fontFamily: Fonts.regular,
    marginTop: 4,
  },
  inputWrapper: {
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: Size.xs,
    marginBottom: 4,
    color: Colors.black,
    fontFamily: Fonts.regular,
  },
  timeInput: {
    backgroundColor: Colors.white,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#ecececff',
    height: 50,
  },
  timeText: {
    color: Colors.black,
    fontFamily: Fonts.regular,
    fontSize: Size.sm,
  },
});
