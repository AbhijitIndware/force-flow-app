/* eslint-disable react-native/no-inline-styles */
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Dimensions,
  View,
} from 'react-native';
import {useSecureScreen} from '../../../hooks/useSecureScreen';
import {useEffect, useRef, useState} from 'react';
import {useFormik} from 'formik';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {SoAppStackParamList} from '../../../types/Navigation';
import PageHeader from '../../../components/ui/PageHeader';
import LoadingScreen from '../../../components/ui/LoadingScreen';
import {flexCol} from '../../../utils/styles';
import {Colors} from '../../../utils/colors';
import {distributorEditSchema, distributorSchema} from '../../../types/schema';
import {
  useGetCityQuery,
  useGetDistributorGroupQuery,
  useGetStateQuery,
  useGetZoneQuery,
} from '../../../features/dropdown/dropdown-api';
import {
  useAddDistributorMutation,
  useGetDistributorDetailsQuery,
  useUpdateDistributorMutation,
} from '../../../features/base/base-api';
import {useAppSelector} from '../../../store/hook';
import Toast from 'react-native-toast-message';
import AddDistributorForm from '../../../components/SO/Partner/Distributor/AddDistributorForm';
import {
  getUserFacingError,
  getSafeServerMessage,
} from '../../../utils/errorMessage';
import {Fonts} from '../../../constants';
import {Size} from '../../../utils/fontSize';
import {uniqueByValue} from '../../../utils/utils';
const {width} = Dimensions.get('window');

type NavigationProp = NativeStackNavigationProp<
  SoAppStackParamList,
  'AddDistributorScreen'
>;

type Props = {
  navigation: NavigationProp;
  route: any;
};

// Sub Stockist only. No group (read-only, set by the server) and no SAP code.
const initial = {
  distributor_name: '',
  contact_person: '',
  mobile: '',
  email: '',
  gst_no: '',
  zone: '',
  state: '',
  city: '',
  pin_code: '',
  address: '',
};

/** The group the app may create, if the groups call fails. */
const DEFAULT_GROUP = 'Sub Stockist';

const AddDistributorScreen = ({navigation, route}: Props) => {
  useSecureScreen();
  const distributorId: string | undefined = route?.params?.distributorId;
  const userZone = useAppSelector(
    s => s.persistedReducer.authSlice.employee?.zone,
  );
  const [loading, setLoading] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;

  const [listConfig, setListConfig] = useState({
    zone: {page: 1, search: ''},
    state: {page: 1, search: ''},
    city: {page: 1, search: ''},
  });

  const [stateListData, setStateListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [zoneListData, setZoneListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [cityListData, setCityListData] = useState<
    {label: string; value: string}[]
  >([]);

  const [loadingMoreState, setLoadingMoreState] = useState(false);
  const [loadingMoreZone, setLoadingMoreZone] = useState(false);
  const [loadingMoreCity, setLoadingMoreCity] = useState(false);

  const [addDistributor] = useAddDistributorMutation();
  const [updateDistributor] = useUpdateDistributorMutation();
  const {data: distributorData} = useGetDistributorDetailsQuery(
    distributorId as string,
    {skip: !distributorId},
  );
  const distributor = distributorData?.message?.data;

  // Create: the one group the app may add (today "Sub Stockist"), read-only.
  // Update: the distributor's own group, read-only.
  const {data: groupData} = useGetDistributorGroupQuery(
    {filters: JSON.stringify({made_in_app: 1}), fields: JSON.stringify(['name'])},
    {skip: !!distributorId},
  );
  const groupLabel = distributorId
    ? distributor?.distributor_group ?? ''
    : (groupData?.message?.data?.[0] as any)?.name || DEFAULT_GROUP;

  const {
    values,
    errors,
    touched,
    handleChange,
    handleBlur,
    handleSubmit,
    setFieldValue,
    setValues,
  } = useFormik({
    initialValues: initial,
    validationSchema: distributorId ? distributorEditSchema : distributorSchema,
    onSubmit: async (formValues, actions) => {
      try {
        setLoading(true);
        // Optional fields go out only when filled; the server sets the group.
        const fields = Object.fromEntries(
          Object.entries(formValues)
            .map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])
            .filter(([, v]) => v !== ''),
        ) as typeof formValues;
        const res = distributorId
          ? await updateDistributor({
              data: {name: distributorId, ...fields},
            }).unwrap()
          : await addDistributor({data: fields}).unwrap();

        if (res?.message?.status === 'success') {
          Toast.show({
            type: 'success',
            text1: getSafeServerMessage(res.message.message) ?? 'Success',
            position: 'top',
          });
          if (distributorId) {
            // The ID never changes on edit: back to its details screen.
            navigation.goBack();
          } else {
            // The reply's distributor_name is the new ID (System Code,
            // e.g. SUB-00024). The Partners list refreshes through the
            // 'Distributor' tag.
            actions.resetForm();
            const newId = res.message.distributor_name;
            if (newId) {
              navigation.replace('DistributorDetailScreen', {
                distributorId: newId,
              });
            } else {
              navigation.navigate('PartnersScreen');
            }
          }
        } else {
          Toast.show({
            type: 'error',
            text1:
              getSafeServerMessage(res.message.message) ??
              'Something went wrong',
            position: 'top',
          });
        }

        setLoading(false);
      } catch (error: any) {
        Toast.show({
          type: 'error',
          text1: getUserFacingError(
            error,
            distributorId
              ? 'Could not update distributor.'
              : 'Internal Server Error',
          ),
          // 403 / 422 (office only, wrong group) are not fixed by trying
          // again later: show the server's message as it comes.
          text2:
            error?.status === 403 || error?.status === 422
              ? undefined
              : 'Please try again later.',
          position: 'top',
        });
        setLoading(false);
      }
    },
  });

  useEffect(() => {
    if (distributor) {
      setValues({
        ...initial,
        distributor_name: distributor.distributor_name ?? '',
        contact_person: distributor.contact_person ?? '',
        mobile: distributor.mobile ?? '',
        email: distributor.email ?? '',
        gst_no: distributor.gst_no ?? '',
        zone: distributor.zone ?? '',
        state: distributor.state ?? '',
        city: distributor.city ?? '',
        pin_code: distributor.pin_code ?? '',
        address: distributor.address ?? '',
      });
    }
  }, [distributor]);

  // Create: start in the user's own zone.
  useEffect(() => {
    if (!distributorId && userZone && !values.zone) {
      setFieldValue('zone', userZone);
    }
  }, [distributorId, userZone]);

  const transformToDropdownList = (arr: {name: string}[] = []) =>
    arr.map(item => ({label: item.name, value: item.name}));

  const {data: cityData, isFetching: cityFetching} = useGetCityQuery({
    state: values.state,
    page_size: '20',
    page: String(listConfig.city.page),
    search: listConfig.city.search,
  });
  const {data: stateData, isFetching: stateFetching} = useGetStateQuery({
    zone: values.zone,
    page_size: '20',
    page: String(listConfig.state.page),
    search: listConfig.state.search,
  });

  const {data: zoneData, isFetching: zoneFetching} = useGetZoneQuery({
    page_size: '20',
    page: String(listConfig.zone.page),
    search: listConfig.zone.search as string,
  });

  // Runs before the effects below: cached data arrives in the same render as
  // the parent field, and must fill the list after it is cleared, not before.
  // 🔄 Clear dependent lists when parent field changes
  useEffect(() => {
    if (values.zone !== '') {
      setStateListData([]);
      setListConfig(prev => ({
        ...prev,
        state: {page: 1, search: ''}, // reset state pagination & search
        city: {page: 1, search: ''}, // also reset city (because state depends on zone)
      }));
    }
  }, [values.zone]);

  useEffect(() => {
    if (values.state !== '') {
      setCityListData([]);
      setListConfig(prev => ({
        ...prev,
        city: {page: 1, search: ''}, // reset city pagination & search
      }));
    }
  }, [values.state]);

  useEffect(() => {
    if (stateData?.message?.data) {
      const newData = transformToDropdownList(stateData.message.data);
      setStateListData(prev => {
        let merged = [];
        if (listConfig.state.search !== '' && listConfig.state.page === 1) {
          merged = newData;
        } else {
          merged = [...prev, ...newData];
        }
        return uniqueByValue(merged);
      });
    }
  }, [stateData]);

  useEffect(() => {
    if (zoneData?.message?.data) {
      const newData = transformToDropdownList(zoneData.message.data);

      setZoneListData(prev => {
        let merged = [];
        if (listConfig.zone.search !== '' && listConfig.zone.page === 1) {
          merged = newData;
        } else {
          merged = [...prev, ...newData];
        }
        return uniqueByValue(merged);
      });
    }
  }, [zoneData]);

  useEffect(() => {
    if (cityData?.message?.data) {
      const newData = transformToDropdownList(cityData?.message?.data);

      setCityListData(prev => {
        let merged = [];
        if (listConfig.city.search !== '' && listConfig.city.page === 1) {
          merged = newData;
        } else {
          merged = [...prev, ...newData];
        }
        return uniqueByValue(merged);
      });
    }
  }, [cityData]);

  const handleLoadMoreCity = () => {
    if (!cityFetching) {
      setLoadingMoreCity(true);
      setListConfig(prev => ({
        ...prev,
        city: {page: prev.city.page + 1, search: prev.city.search},
      }));
      setLoadingMoreCity(false);
    }
  };

  const handleLoadMoreStates = () => {
    if (!stateFetching) {
      const currentPage = stateData?.message?.pagination?.page ?? 1;
      const totalPages = stateData?.message?.pagination?.total_pages ?? 1;

      if (currentPage >= totalPages) return; // 🚫 No more pages

      setLoadingMoreState(true);
      setListConfig(prev => ({
        ...prev,
        state: {page: prev.state.page + 1, search: prev.state.search},
      }));
      setLoadingMoreState(false);
    }
  };

  const handleLoadMoreZones = () => {
    if (!zoneFetching) {
      const currentPage = zoneData?.message?.pagination?.page ?? 1;
      const totalPages = zoneData?.message?.pagination?.total_pages ?? 1;

      if (currentPage >= totalPages) return; // 🚫 No more pages

      setLoadingMoreZone(true);
      setListConfig(prev => ({
        ...prev,
        zone: {page: prev.zone.page + 1, search: prev.zone.search},
      }));
      setLoadingMoreZone(false);
    }
  };

  const handleSearchChange = (
    type: 'zone' | 'state' | 'city',
    text: string,
  ) => {
    // Reset pagination & trigger new search query
    setListConfig(prev => ({
      ...prev,
      [type]: {page: 1, search: text},
    }));
  };

  const prefillPending = !!distributorId && !distributor;

  return (
    <SafeAreaView style={[flexCol, {flex: 1, backgroundColor: Colors.lightBg}]}>
      <PageHeader
        title={distributorId ? 'Update Distributor' : 'Create Distributor'}
        navigation={() => navigation.goBack()}
      />
      {prefillPending ? (
        <LoadingScreen />
      ) : (
        <AddDistributorForm
          {...{
            values,
            errors,
            touched,
            handleChange,
            handleBlur,
            setFieldValue,
          }}
          scrollY={scrollY}
          groupLabel={groupLabel}
          zoneList={zoneListData}
          stateList={stateListData}
          cityList={cityListData}
          // pagination props
          onLoadMoreState={handleLoadMoreStates}
          loadingMoreState={loadingMoreState}
          onLoadMoreZone={handleLoadMoreZones}
          loadingMoreZone={loadingMoreZone}
          onLoadMoreCity={handleLoadMoreCity}
          loadingMoreCity={loadingMoreCity}
          // search props 👇
          zoneSearchText={listConfig.zone.search}
          setZoneSearchText={(text: string) => handleSearchChange('zone', text)}
          stateSearchText={listConfig.state.search}
          setStateSearchText={(text: string) =>
            handleSearchChange('state', text)
          }
          citySearchText={listConfig.city.search}
          setCitySearchText={(text: string) => handleSearchChange('city', text)}
        />
      )}
      <View
        style={{
          paddingHorizontal: 20,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: Colors.bgColor,
          width: '100%',
          height: 80,
          flexShrink: 0,
        }}>
        <TouchableOpacity
          style={[
            styles.submitBtn,
            (loading || prefillPending) && {opacity: 0.7},
          ]}
          onPress={() => handleSubmit()}
          disabled={loading || prefillPending}>
          {loading ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={styles.submitText}>
              {distributorId ? 'Update Distributor' : 'Create Distributor'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

export default AddDistributorScreen;

const styles = StyleSheet.create({
  submitBtn: {
    display: 'flex',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    backgroundColor: Colors.darkButton,
    borderRadius: 15,
    paddingHorizontal: 15,
    paddingVertical: 18,
    gap: 5,
    width: width * 0.9,
  },
  submitText: {
    fontFamily: Fonts.medium,
    fontSize: Size.sm,
    color: Colors.white,
    lineHeight: 22,
  },
});
