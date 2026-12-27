/* eslint-disable react-native/no-inline-styles */
// Create / Update Distributor form. Sub Stockist only: the group is shown
// read-only and there is no SAP code (the server gives the System Code).
import React from 'react';
import {Animated, View} from 'react-native';
import ReusableDropdown from '../../../ui-lib/resusable-dropdown';
import ReusableInput from '../../../ui-lib/reuseable-input';

type Option = {label: string; value: string};

interface Props {
  values: Record<string, string>;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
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
  setFieldValue: (field: string, value: any) => void;
  scrollY: Animated.Value;
  /** Shown read-only: "Sub Stockist" on create, the distributor's group on update. */
  groupLabel: string;
  zoneList: Option[];
  stateList: Option[];
  cityList: Option[];

  onLoadMoreState?: () => void;
  loadingMoreState?: boolean;
  onLoadMoreZone?: () => void;
  loadingMoreZone?: boolean;
  onLoadMoreCity?: () => void;
  loadingMoreCity?: boolean;
  zoneSearchText?: string;
  setZoneSearchText?: (text: string) => void;
  stateSearchText?: string;
  setStateSearchText?: (text: string) => void;
  citySearchText?: string;
  setCitySearchText?: (text: string) => void;
}

const AddDistributorForm: React.FC<Props> = ({
  values,
  errors,
  touched,
  handleChange,
  handleBlur,
  setFieldValue,
  scrollY,
  groupLabel,
  zoneList,
  stateList,
  cityList,
  onLoadMoreState,
  loadingMoreState,
  onLoadMoreZone,
  loadingMoreZone,
  onLoadMoreCity,
  loadingMoreCity,
  zoneSearchText,
  setZoneSearchText,
  stateSearchText,
  setStateSearchText,
  citySearchText,
  setCitySearchText,
}) => {
  const onSelect = (field: string, val: string) => {
    setFieldValue(field, val);
    if (field === 'zone') {
      setFieldValue('state', '');
      setFieldValue('city', '');
    } else if (field === 'state') {
      setFieldValue('city', '');
    }
  };

  // Lists are paged, so a prefilled value may not be loaded yet: show it as is.
  const labelFor = (list: Option[], value: string) =>
    list.find(item => item.value === value)?.label || value;

  const err = (f: string) => touched[f] && errors[f];

  return (
    <Animated.ScrollView
      onScroll={Animated.event([{nativeEvent: {contentOffset: {y: scrollY}}}], {
        useNativeDriver: false,
      })}
      scrollEventThrottle={16}
      style={{flex: 1}}
      contentContainerStyle={{padding: 16, paddingHorizontal: 21}}
      keyboardShouldPersistTaps="handled">
      <ReusableInput
        label="Distributor Name"
        value={values.distributor_name}
        onChangeText={handleChange('distributor_name')}
        onBlur={() => handleBlur('distributor_name')}
        error={err('distributor_name')}
      />

      {/* Read-only: the app creates and updates Sub Stockists only. */}
      <ReusableInput
        label="Group"
        value={groupLabel}
        onChangeText={() => {}}
        onBlur={() => {}}
        disabled
        readOnlyLook
      />

      <ReusableInput
        label="Contact Person (optional)"
        value={values.contact_person}
        // Digits only, at most 10.
        onChangeText={t =>
          setFieldValue('contact_person', t.replace(/\D/g, '').slice(0, 10))
        }
        onBlur={() => handleBlur('contact_person')}
        error={err('contact_person')}
        keyboardType="number-pad"
        maxLength={10}
      />

      {/* Mobile and Email (2 columns) */}
      <View style={{flexDirection: 'row', gap: 12}}>
        <View style={{flex: 1}}>
          <ReusableInput
            label="Mobile"
            value={values.mobile}
            onChangeText={t => setFieldValue('mobile', t.replace(/\D/g, ''))}
            onBlur={() => handleBlur('mobile')}
            error={err('mobile')}
            keyboardType="number-pad"
            maxLength={10}
            privateField
          />
        </View>
        <View style={{flex: 1}}>
          <ReusableInput
            label="Email"
            value={values.email}
            onChangeText={handleChange('email')}
            onBlur={() => handleBlur('email')}
            error={err('email')}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
      </View>

      <ReusableInput
        label="GST No. (optional)"
        placeholder="15 characters"
        value={values.gst_no}
        onChangeText={t =>
          setFieldValue('gst_no', t.toUpperCase().replace(/[^0-9A-Z]/g, ''))
        }
        onBlur={() => handleBlur('gst_no')}
        error={err('gst_no')}
        autoCapitalize="characters"
        maxLength={15}
        privateField
      />

      <ReusableDropdown
        label="Zone"
        field="zone"
        value={values.zone}
        selectedLabel={labelFor(zoneList, values.zone)}
        data={zoneList}
        error={err('zone')}
        onChange={(val: string) => onSelect('zone', val)}
        onLoadMore={onLoadMoreZone}
        loadingMore={loadingMoreZone}
        searchText={zoneSearchText}
        setSearchText={setZoneSearchText}
      />

      <ReusableDropdown
        label="State"
        field="state"
        value={values.state}
        selectedLabel={labelFor(stateList, values.state)}
        data={stateList}
        error={err('state')}
        onChange={(val: string) => onSelect('state', val)}
        onLoadMore={onLoadMoreState}
        loadingMore={loadingMoreState}
        searchText={stateSearchText}
        setSearchText={setStateSearchText}
      />

      <ReusableDropdown
        label="City (optional)"
        field="city"
        value={values.city}
        selectedLabel={labelFor(cityList, values.city)}
        data={cityList}
        error={err('city')}
        onChange={(val: string) => onSelect('city', val)}
        onLoadMore={onLoadMoreCity}
        loadingMore={loadingMoreCity}
        searchText={citySearchText}
        setSearchText={setCitySearchText}
      />

      <ReusableInput
        label="Pin Code (optional)"
        value={values.pin_code}
        onChangeText={t => setFieldValue('pin_code', t.replace(/\D/g, ''))}
        onBlur={() => handleBlur('pin_code')}
        error={err('pin_code')}
        keyboardType="number-pad"
        maxLength={6}
      />

      <ReusableInput
        label="Address (optional)"
        value={values.address}
        onChangeText={handleChange('address')}
        onBlur={() => handleBlur('address')}
        error={err('address')}
        multiline
      />
    </Animated.ScrollView>
  );
};

export default AddDistributorForm;
