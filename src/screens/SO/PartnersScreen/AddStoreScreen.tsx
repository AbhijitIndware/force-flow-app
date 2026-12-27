/* eslint-disable react-native/no-inline-styles */
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  View,
} from 'react-native';
import {useSecureScreen} from '../../../hooks/useSecureScreen';
import {useEffect, useRef, useState, useCallback, useMemo} from 'react';
import {useFormik} from 'formik';
import Toast from 'react-native-toast-message';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import PageHeader from '../../../components/ui/PageHeader';
import {flexCol} from '../../../utils/styles';
import {Colors} from '../../../utils/colors';
import {storeSchema} from '../../../types/schema';
import {SoAppStackParamList} from '../../../types/Navigation';
import {
  useGetBeatQuery,
  useGetCityQuery,
  useGetDistributorQuery,
  useGetLocationByLatLongQuery,
  useGetStateQuery,
  useGetStoreCategoryQuery,
  useGetStoreTypeQuery,
  useGetZoneQuery,
} from '../../../features/dropdown/dropdown-api';
import {
  useAddStoreMutation,
  useApproveStoreMutation,
  useCreateNewCityMutation,
  useGetStoreByIdQuery,
  useUpdateStoreMutation,
} from '../../../features/base/base-api';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import moment from 'moment';
import {useAppSelector} from '../../../store/hook';
import {Animated} from 'react-native';
import AddStoreForm from '../../../components/SO/Partner/Store/AddStoreForm';
import {getUserFacingError, getSafeServerMessage} from '../../../utils/errorMessage';
import ResultModal, {ResultInfo} from '../../../components/ui/ResultModal';
import {useNewStorePjpNotice} from '../../../hooks/useNewStorePjpNotice';

import {Fonts} from '../../../constants';
import {Size} from '../../../utils/fontSize';
import {uniqueByValue} from '../../../utils/utils';
import {
  Distributor,
  ICity,
  IAddStorePayload,
  IUpdateStorePayload,
  Store,
  StoreDataById,
  StoreForApproval,
} from '../../../types/baseType';

// Fields the RSM may correct before approving (as on Create Store). Only the
// ones changed are sent to approve_store.
const APPROVE_EDITABLE_FIELDS = [
  'store_name',
  'store_owner_name',
  'store_type',
  'store_category',
  'address',
  'city',
  'pin_code',
  'gst_no',
  'pan_no',
  'distributor',
  'start_time',
  'end_time',
  'weekly_off',
] as const;

// Update Store and the RSM's check: a new photo is optional (the current one
// stays). Create Store still needs one.
const noPhotoSchema = storeSchema.omit(['store_image']);

const {width} = Dimensions.get('window');
const transformList = (arr: {name: string}[] = []) => {
  const unique = Array.from(new Map(arr.map(i => [i.name, i])).values());
  return unique.map(i => ({label: i.name, value: i.name}));
};

// "Sharma Agencies · 109848 (Kolkata, West Bengal)": the SAP code (name)
// tells apart distributors with the same name. City / state only when set.
const distributorLabel = (
  i: Pick<Distributor, 'name' | 'distributor_name' | 'city' | 'state'>,
) => {
  const place = [i.city, i.state].filter(v => v && String(v).trim()).join(', ');
  return `${i.distributor_name || i.name} · ${i.name}${place ? ` (${place})` : ''}`;
};

const disTransformList = (arr: Distributor[] = []) => {
  const unique = Array.from(new Map(arr.map(i => [i.name, i])).values());
  return unique.map(i => ({
    label: distributorLabel(i),
    value: i.name,
  }));
};

const initial = {
  store_name: '',
  store_owner_name: '',
  store_type: '',
  store_category: '',
  zone: '',
  state: '',
  city: '',
  map_location: '',
  // start_time: '',
  // end_time: '',
  pan_no: '',
  gst_no: '',
  pin_code: '',
  distributor: '',
  address: '',
  weekly_off: '',
  beat: '',
  created_by_employee: '',
  created_by_employee_name: '',
  created_by_employee_designation: '',
  store_image: null,
};

const weekOffList = [
  {label: 'Monday', value: 'Monday'},
  {label: 'Tuesday', value: 'Tuesday'},
  {label: 'Wednesday', value: 'Wednesday'},
  {label: 'Thursday', value: 'Thursday'},
  {label: 'Friday', value: 'Friday'},
  {label: 'Saturday', value: 'Saturday'},
  {label: 'Sunday', value: 'Sunday'},
];
type NavigationProp = NativeStackNavigationProp<
  SoAppStackParamList,
  'AddStoreScreen'
>;

type Props = {
  navigation: NavigationProp;
  route: any;
};

// helper: transform API data (Store) -> Formik's IAddStorePayload["data"]
const mapStoreDetailToForm = (detail: StoreDataById): any => {
  return {
    store_name: detail.store_name ?? '',
    store_owner_name: detail.store_owner_name ?? '',
    store_type: detail.store_type ?? '',
    store_category: detail.store_category ?? '',
    zone: detail.zone ?? '',
    state: detail.state ?? '',
    city: detail.city ?? '',
    map_location: detail.map_location ?? '',
    pan_no: detail.pan_no ?? '',
    gst_no: detail.gst_no ?? '',
    pin_code: detail.pin_code ?? '',
    distributor: detail.distributor ?? '',
    address: detail.address ?? '',
    weekly_off: detail.weekly_off ?? '',
    // null, not '', when unset: '' would look like a change to the server.
    start_time: detail.start_time || null,
    end_time: detail.end_time || null,
    beat: detail.beat ?? '',
    created_by_employee: detail.created_by_employee ?? '',
    created_by_employee_name: detail.created_by_employee_name ?? '',
    created_by_employee_designation:
      detail.created_by_employee_designation ?? '',
  };
};

const AddStoreScreen = ({navigation, route}: Props) => {
  useSecureScreen();
  const {storeId, approveStore} = (route?.params ?? {}) as {
    storeId?: string;
    approveStore?: StoreForApproval;
  };
  // RSM checking a new store (from Stores to approve): Save = Approve.
  const isApprove = !!approveStore;
  const {data: storeData, isFetching} = useGetStoreByIdQuery(storeId as string, {
    skip: storeId === null || storeId === undefined,
  });
  const [approveStoreCall] = useApproveStoreMutation();
  const [initialValues, setInitialValues] = useState<any>(initial);
  const [loading, setLoading] = useState(false);
  const [isTimePickerVisible, setTimePickerVisible] = useState(false);
  const [activeField, setActiveField] = useState<
    'start_time' | 'end_time' | null
  >(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const user = useAppSelector(
    state => state?.persistedReducer?.authSlice?.user,
  );
  const employee = useAppSelector(
    state => state?.persistedReducer?.authSlice?.employee,
  );
  const getNewStorePjpNotice = useNewStorePjpNotice();
  const [result, setResult] = useState<ResultInfo | null>(null);
  const openedPjp = useRef(false);

  const [listConfig, setListConfig] = useState({
    zone: {page: 1, search: ''},
    state: {page: 1, search: ''},
    city: {page: 1, search: ''},
    distributor: {page: 1, search: ''},
    type: {page: 1, search: ''},
    category: {page: 1, search: ''},
    beat: {page: 1, search: ''},
  });
  const [useCityDropdown, setUseCityDropdown] = useState(true);
  const [isNewCity, setIsNewCity] = useState(false);

  const [zoneListData, setZoneListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [stateListData, setStateListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [cityListData, setCityListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [distributorListData, setDistributorListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [storeTypeListData, setStoreTypeListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [storeCategoryListData, setStoreCategoryListData] = useState<
    {label: string; value: string}[]
  >([]);
  const [beatListData, setBeatListData] = useState<
    {label: string; value: string}[]
  >([]);

  const [loadingMoreState, setLoadingMoreState] = useState(false);
  const [loadingMoreCity, setLoadingMoreCity] = useState(false);
  const [loadingMoreZone, setLoadingMoreZone] = useState(false);

  // 🆕 Add these missing states
  const [loadingMoreType, setLoadingMoreType] = useState(false);
  const [loadingMoreCategory, setLoadingMoreCategory] = useState(false);
  const [loadingMoreDistributor, setLoadingMoreDistributor] = useState(false);
  const [loadingMoreBeat, setLoadingMoreBeat] = useState(false);

  const [createNewCity] = useCreateNewCityMutation();
  const [updateStore] = useUpdateStoreMutation();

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
    initialValues: initialValues,
    validationSchema: isApprove || storeId ? noPhotoSchema : storeSchema,
    enableReinitialize: true, // 👈 important
    onSubmit: async (formValues, actions) => {
      if (isApprove && approveStore) {
        await submitApproval(formValues);
        return;
      }
      try {
        setLoading(true);
        // 🔥 STEP 1: Create city if it's a new one
        if (isNewCity) {
          const cityPayload: ICity = {
            data: {
              city_name: formValues.city,
              state: formValues.state, // ✅ from form values
            },
          };

          const cityRes = await createNewCity(cityPayload).unwrap();

          // if (cityRes?.message?.status !== 'success') {
          //   throw new Error('Failed to create city');
          // }
        }

        if (!storeId && !formValues.store_image) return;

        let value = {
          ...formValues,
          created_by_employee: employee?.id as string, // Replace with actual user ID
          created_by_employee_name: user?.full_name, // Replace with actual user name
          created_by_employee_designation: employee?.designation as string, // Replace with actual designation
        };

        const payload = {data: value as IAddStorePayload['data']};
        let res;

        if (storeId) {
          // No new photo: leave it out, so the current one stays.
          const {store_image, ...rest} = formValues;
          res = await updateStore({
            data: {
              ...rest,
              ...(store_image ? {store_image} : {}),
              name: storeId,
            } as IUpdateStorePayload['data'],
          }).unwrap();
        } else {
          res = await addStore(payload).unwrap();
        }

        if (res?.message?.status === 'success') {
          Toast.show({
            type: 'success',
            text1: getSafeServerMessage(res.message.message) ?? 'Success',
            position: 'top',
          });
          // A new store is not on today's PJP; say so instead of leaving
          // the person to assume it was added. Not while it waits for the
          // RSM: the PJP refuses it until it is approved.
          const pending = res?.message?.approval_status === 'Pending';
          const notice =
            storeId || pending
              ? null
              : await getNewStorePjpNotice(formValues.store_name);
          actions.resetForm();
          if (notice) {
            setResult({
              tone: 'warning',
              title: 'Not on your PJP yet',
              message: notice.message,
              buttonLabel: 'Later',
              action: {
                label: 'Edit PJP',
                // Back to Add/Edit PJP if it opened this screen, else open it.
                onPress: () => {
                  openedPjp.current = true;
                  navigation.popTo('AddPjpScreen', {id: notice.pjpId});
                },
              },
            });
          } else {
            navigation.goBack();
          }
        } else {
          // Shown in full: e.g. a store named like a home or office is
          // refused with a few lines on what to do instead.
          setResult({
            tone: 'error',
            title: storeId ? 'Store not updated' : 'Store not added',
            message:
              getSafeServerMessage(res?.message?.message) ??
              'Something went wrong',
          });
        }
        // setLoading(false);
      } catch (error: any) {
        // Shown in full, as it is: e.g. a store named like a home or office,
        // or the office setting that blocks a change.
        setResult({
          tone: 'error',
          title: storeId ? 'Store not updated' : 'Store not added',
          message: getUserFacingError(error, 'Internal Server Error'),
        });
        // setLoading(false);
      } finally {
        setIsNewCity(false);
        setLoading(false);
      }
    },
  });

  // RSM: approve, sending only the fields changed here (none: no `data`).
  async function submitApproval(formValues: any) {
    if (!approveStore) return;
    const changes: Record<string, string> = {};
    APPROVE_EDITABLE_FIELDS.forEach(field => {
      const before = String((approveStore as any)[field] ?? '').trim();
      const after = String(formValues[field] ?? '').trim();
      if (after !== before) changes[field] = after;
    });
    try {
      setLoading(true);
      const res = await approveStoreCall({
        store: approveStore.name,
        ...(Object.keys(changes).length
          ? {data: JSON.stringify(changes)}
          : {}),
      }).unwrap();
      if (res?.message?.status === 'success') {
        Toast.show({
          type: 'success',
          text1:
            getSafeServerMessage(res.message.message) ??
            `${approveStore.store_name} is approved.`,
          position: 'top',
        });
        // Back past the store's detail page to the list.
        navigation.popTo('StoresToApproveScreen' as any);
      } else {
        setResult({
          tone: 'error',
          title: 'Store not approved',
          message:
            getSafeServerMessage(res?.message?.message) ??
            'Something went wrong',
        });
      }
    } catch (error: any) {
      setResult({
        tone: 'error',
        title: 'Store not approved',
        message: getUserFacingError(error, 'Something went wrong'),
      });
    } finally {
      setLoading(false);
    }
  }

  // RSM: start from the store as it was sent for approval.
  useEffect(() => {
    if (!approveStore) return;
    setInitialValues({
      ...initial,
      ...mapStoreDetailToForm(approveStore as unknown as StoreDataById),
    });
  }, [approveStore]);

  const [addStore] = useAddStoreMutation();
  // 🔄 Optimized Queries
  const {data: zoneData, isFetching: zoneFetching} = useGetZoneQuery({
    page_size: '20',
    page: String(listConfig.zone.page),
    search: listConfig.zone.search as string,
  });

  const {data: stateData, isFetching: stateFetching} = useGetStateQuery(
    {
      zone: values.zone,
      page_size: '20',
      page: String(listConfig.state.page),
      search: listConfig.state.search,
    },
    {skip: !values.zone},
  );

  const {data: cityData, isFetching: cityFetching} = useGetCityQuery(
    {
      state: values.state,
      page_size: '20',
      page: String(listConfig.city.page),
      search: listConfig.city.search,
    },
    {skip: !values.state || useCityDropdown === false},
  );

  const {data: distributorData, isFetching: distributorFetching} =
    useGetDistributorQuery({
      page_size: '20',
      page: String(listConfig.distributor.page),
      search: listConfig.distributor.search,
    });

  const {data: typeData, isFetching: typeFetching} = useGetStoreTypeQuery({
    page_size: '20',
    page: String(listConfig.type.page),
    search: listConfig.type.search,
  });

  const {data: categoryData, isFetching: categoryFetching} =
    useGetStoreCategoryQuery(
      {
        page_size: '20',
        page: String(listConfig.category.page),
        search: listConfig.category.search,
        filters: JSON.stringify({store_type: values.store_type}),
      },
      {skip: !values.store_type},
    );

  const {data: beatData, isFetching: beatFetching} = useGetBeatQuery({
    page_size: '20',
    page: String(listConfig.beat.page),
    search: listConfig.beat.search,
  });

  // Assuming values.map_location is a string like "22.5643,88.3693"
  const [latitude, longitude] = values?.map_location?.split(',') || [
    null,
    null,
  ];

  const {data: locationData} = useGetLocationByLatLongQuery(
    {
      latitude: latitude as string,
      longitude: longitude as string,
    },
    // Not when the RSM checks a store: the address etc. would be replaced
    // by the geocoded ones and look like the RSM's changes.
    // On Update Store, only after a new location is fetched: run on opening,
    // it rewrites address / PIN and the store would look edited.
    {
      skip:
        isApprove ||
        !values.map_location ||
        (!!storeId && values.map_location === initialValues.map_location),
    },
  );

  // Moved transform functions outside component

  // const distributorList = disTransformList(distributorData?.message?.data);
  // const storeTypeList = transformList(typeData?.message?.data);
  // const storeCategoryList = transformList(categoryData?.message?.data);
  // const beatList = transformList(beatData?.message?.data);

  // useEffect(() => {
  //   if (values.store_type === '') return;
  //   setFieldValue('store_category', '');
  //   setStoreCategoryListData([]);
  // }, [values.store_type]);

  useEffect(() => {
    if (locationData?.message?.raw) {
      const cities = locationData?.message?.cities ?? [];
      const singleCity = locationData?.message?.city ?? null;
      let cityVal = '';
      let isNewCityVal = false;
      let useCityDropdownVal = false;

      if (cities.length > 1) {
        const cityOptions = cities.map(city => ({label: city, value: city}));
        setCityListData(cityOptions);
        useCityDropdownVal = true;
      } else if (cities.length === 1 || singleCity) {
        cityVal = cities[0] || singleCity || '';
        setCityListData([]);
      } else {
        isNewCityVal = true;
        setCityListData([]);
      }

      setValues({
        ...values,
        address: locationData?.message?.raw?.display_name || '',
        pin_code: locationData?.message?.raw?.address?.postcode || '',
        zone: locationData?.message?.zone || '',
        state: locationData?.message?.state || '',
        city: cityVal,
      });

      setIsNewCity(isNewCityVal);
      setUseCityDropdown(useCityDropdownVal);

      setListConfig(prev => ({
        ...prev,
        state: {page: 1, search: locationData?.message?.state},
        zone: {page: 1, search: locationData?.message?.zone},
      }));
    }
  }, [locationData]);

  useEffect(() => {
    if (stateData?.message?.data) {
      const newData = transformList(stateData.message.data);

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

  // useEffect(() => {
  //   if (cityData?.message?.data) {
  //     const newData = transformList(cityData.message.data);
  //     setCityListData(prev => {
  //       let merged = [];
  //       if (listConfig.city.search !== '' && listConfig.city.page === 1) {
  //         merged = newData;
  //       } else {
  //         merged = [...prev, ...newData];
  //       }
  //       return uniqueByValue(merged);
  //     });
  //   }
  // }, [cityData]);

  useEffect(() => {
    if (zoneData?.message?.data) {
      const newData = transformList(zoneData.message.data);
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

  // 🔄 Clear dependent lists when parent field changes
  useEffect(() => {
    if (values.zone !== '') {
      // setStateListData([]);
      setListConfig(prev => ({
        ...prev,
        state: {page: 1, search: ''}, // reset state pagination & search
        city: {page: 1, search: ''}, // also reset city (because state depends on zone)
      }));
    }
  }, [values.zone]);

  useEffect(() => {
    if (values.state !== '') {
      // setCityListData([]);
      setListConfig(prev => ({
        ...prev,
        city: {page: 1, search: ''}, // reset city pagination & search
      }));
    }
  }, [values.state]);

  useEffect(() => {
    if (distributorData?.message?.data) {
      const newData = disTransformList(distributorData?.message?.data as any);
      setDistributorListData(prev => {
        let merged = [];
        if (
          listConfig.distributor.search !== '' &&
          listConfig.distributor.page === 1
        ) {
          merged = newData;
        } else {
          merged = [...prev, ...newData];
        }
        return uniqueByValue(merged);
      });
    }
  }, [distributorData]);

  useEffect(() => {
    if (typeData?.message?.data) {
      const newData = transformList(typeData.message.data);
      setStoreTypeListData(prev => {
        let merged = [];
        if (listConfig.type.search !== '' && listConfig.type.page === 1) {
          merged = newData;
        } else {
          merged = [...prev, ...newData];
        }
        return uniqueByValue(merged);
      });
    }
  }, [typeData]);

  // Categories belong to a store type: another type starts a fresh list.
  const categoryListType = useRef('');
  useEffect(() => {
    if (categoryData?.message?.data) {
      const newData = transformList(categoryData.message.data);
      const newType = categoryListType.current !== values.store_type;
      categoryListType.current = values.store_type;

      setStoreCategoryListData(prev => {
        let merged = [];
        if (
          newType ||
          (listConfig.category.search !== '' &&
            listConfig.category.page === 1)
        ) {
          merged = newData;
        } else {
          merged = [...prev, ...newData];
        }
        return uniqueByValue(merged);
      });
    }
  }, [categoryData]);

  useEffect(() => {
    if (beatData?.message?.data) {
      const newData = transformList(beatData.message.data);
      setBeatListData(prev => {
        let merged = [];
        if (listConfig.beat.search !== '' && listConfig.beat.page === 1) {
          merged = newData;
        } else {
          merged = [...prev, ...newData];
        }
        return uniqueByValue(merged);
      });
    }
  }, [beatData]);

  // 🔄 Memoized Handlers
  const handleLoadMoreZones = useCallback(() => {
    if (!zoneFetching) {
      const currentPage = zoneData?.message?.pagination?.page ?? 1;
      const totalPages = zoneData?.message?.pagination?.total_pages ?? 1;
      if (currentPage >= totalPages) return;
      setLoadingMoreZone(true);
      setListConfig(prev => ({
        ...prev,
        zone: {page: prev.zone.page + 1, search: prev.zone.search},
      }));
      setLoadingMoreZone(false);
    }
  }, [zoneFetching, zoneData]);

  const handleLoadMoreStates = useCallback(() => {
    if (!stateFetching) {
      const currentPage = stateData?.message?.pagination?.page ?? 1;
      const totalPages = stateData?.message?.pagination?.total_pages ?? 1;
      if (currentPage >= totalPages) return;
      setLoadingMoreState(true);
      setListConfig(prev => ({
        ...prev,
        state: {page: prev.state.page + 1, search: prev.state.search},
      }));
      setLoadingMoreState(false);
    }
  }, [stateFetching, stateData]);

  const handleLoadMoreCity = useCallback(() => {
    if (!cityFetching) {
      const currentPage = cityData?.message?.pagination?.page ?? 1;
      const totalPages = cityData?.message?.pagination?.total_pages ?? 1;
      if (currentPage >= totalPages) return;
      setLoadingMoreCity(true);
      setListConfig(prev => ({
        ...prev,
        city: {page: prev.city.page + 1, search: prev.city.search},
      }));
      setLoadingMoreCity(false);
    }
  }, [cityFetching, cityData]);

  const handleLoadMoreDistributor = useCallback(() => {
    if (!distributorFetching) {
      const currentPage = distributorData?.message?.pagination?.page ?? 1;
      const totalPages = distributorData?.message?.pagination?.total_pages ?? 1;
      if (currentPage >= totalPages) return;
      setLoadingMoreDistributor(true);
      setListConfig(prev => ({
        ...prev,
        distributor: {
          ...prev.distributor,
          page: prev.distributor.page + 1,
        },
      }));
      setLoadingMoreDistributor(false);
    }
  }, [distributorFetching, distributorData]);

  const handleLoadMoreType = useCallback(() => {
    if (!typeFetching) {
      const currentPage = typeData?.message?.pagination?.page ?? 1;
      const totalPages = typeData?.message?.pagination?.total_pages ?? 1;
      if (currentPage >= totalPages) return;
      setLoadingMoreType(true);
      setListConfig(prev => ({
        ...prev,
        type: {...prev.type, page: prev.type.page + 1},
      }));
      setLoadingMoreType(false);
    }
  }, [typeFetching, typeData]);

  const handleLoadMoreCategory = useCallback(() => {
    if (!categoryFetching) {
      const currentPage = categoryData?.message?.pagination?.page ?? 1;
      const totalPages = categoryData?.message?.pagination?.total_pages ?? 1;
      if (currentPage >= totalPages) return;
      setLoadingMoreCategory(true);
      setListConfig(prev => ({
        ...prev,
        category: {...prev.category, page: prev.category.page + 1},
      }));
      setLoadingMoreCategory(false);
    }
  }, [categoryFetching, categoryData]);

  const handleLoadMoreBeat = useCallback(() => {
    if (!beatFetching) {
      const currentPage = beatData?.message?.pagination?.page ?? 1;
      const totalPages = beatData?.message?.pagination?.total_pages ?? 1;
      if (currentPage >= totalPages) return;
      setLoadingMoreBeat(true);
      setListConfig(prev => ({
        ...prev,
        beat: {...prev.beat, page: prev.beat.page + 1},
      }));
      setLoadingMoreBeat(false);
    }
  }, [beatFetching, beatData]);

  const handleSearchChange = useCallback(
    (type: keyof typeof listConfig, text: string) => {
      setListConfig(prev => ({
        ...prev,
        [type]: {page: 1, search: text},
      }));
    },
    [],
  );

  useEffect(() => {
    if (storeData?.message?.data && storeId) {
      const store = storeData.message.data;

      const _initial_value = mapStoreDetailToForm(store);
      // 👉 set dropdown search values (optional but useful for prefilled dropdowns)
      setListConfig(prev => ({
        ...prev,
        zone: {...prev.zone, search: store.zone || ''},
        state: {...prev.state, search: store.state || ''},
        city: {...prev.city, search: store.city || ''},
        // Not distributor / type / category: searched by the current value,
        // their lists showed only that one. They load in full, as on Create.
        beat: {...prev.beat, search: store.beat || ''},
      }));

      // 👉 set form values
      setInitialValues({
        ..._initial_value,
        date: _initial_value?.date,
      });
    }
    // Not on the category list: each page loaded reset the form.
  }, [storeData, storeId]);

  // The store's distributor, shown as selected even before its page loads.
  const savedStore: {distributor?: string; distributor_name?: string} | undefined =
    approveStore ?? storeData?.message?.data;
  const distributorSelectedLabel = useMemo(() => {
    if (!values.distributor) return undefined;
    const listed = distributorListData.find(o => o.value === values.distributor);
    if (listed) return listed.label;
    if (savedStore && savedStore.distributor === values.distributor) {
      return [savedStore.distributor_name, savedStore.distributor]
        .filter(Boolean)
        .join(' · ');
    }
    return undefined;
  }, [values.distributor, distributorListData, savedStore]);

  return (
    <SafeAreaView style={[flexCol, {flex: 1, backgroundColor: Colors.lightBg}]}>
      <PageHeader
        title={
          isApprove ? 'Check & Approve Store' : storeId ? 'Update Store' : 'Create Store'
        }
        navigation={() => navigation.goBack()}
      />

      {isFetching ? (
        <ActivityIndicator size="large" />
      ) : (
        <>
          <DateTimePickerModal
            isVisible={isTimePickerVisible}
            mode="time"
            onConfirm={(date: Date) => {
              if (activeField) {
                const formatted = moment(date).format('HH:mm:ss');
                setFieldValue(activeField, formatted);
              }
              setTimePickerVisible(false);
            }}
            onCancel={() => setTimePickerVisible(false)}
          />
          <AddStoreForm
            isEdit={!!storeId || isApprove}
            approveMode={isApprove}
            // Missing or true: can be changed, as before.
            distributorLocked={
              !!storeId &&
              (storeData?.message?.data?.can_change_distributor === false ||
                storeData?.message?.data?.can_change_distributor === 0)
            }
            distributorLabel={
              storeData?.message?.data?.distributor
                ? [
                    storeData.message.data.distributor_name,
                    storeData.message.data.distributor,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : undefined
            }
            values={values}
            errors={errors}
            touched={touched}
            handleChange={handleChange}
            handleBlur={handleBlur}
            setFieldValue={setFieldValue}
            scrollY={scrollY}
            storeTypeList={storeTypeListData}
            storeCategoryList={storeCategoryListData}
            zoneList={zoneListData}
            stateList={stateListData}
            cityList={cityListData}
            distributorList={distributorListData}
            distributorSelectedLabel={distributorSelectedLabel}
            beatList={beatListData}
            weekOffList={weekOffList}
            onTimeSelect={field => {
              setActiveField(field);
              setTimePickerVisible(true);
            }}
            isNewCity={isNewCity}
            useCityDropdown={useCityDropdown}
            // pagination props
            onLoadMoreState={handleLoadMoreStates}
            loadingMoreState={loadingMoreState}
            onLoadMoreCity={handleLoadMoreCity}
            loadingMoreCity={loadingMoreCity}
            onLoadMoreZone={handleLoadMoreZones}
            loadingMoreZone={loadingMoreZone}
            // 🆕 add these
            onLoadMoreType={handleLoadMoreType}
            loadingMoreType={loadingMoreType}
            onLoadMoreCategory={handleLoadMoreCategory}
            loadingMoreCategory={loadingMoreCategory}
            onLoadMoreDistributor={handleLoadMoreDistributor}
            loadingMoreDistributor={loadingMoreDistributor}
            onLoadMoreBeat={handleLoadMoreBeat}
            loadingMoreBeat={loadingMoreBeat}
            // search props 👇
            zoneSearchText={listConfig.zone.search}
            setZoneSearchText={(text: string) =>
              handleSearchChange('zone', text)
            }
            stateSearchText={listConfig.state.search}
            setStateSearchText={(text: string) =>
              handleSearchChange('state', text)
            }
            citySearchText={listConfig.city.search}
            setCitySearchText={(text: string) =>
              handleSearchChange('city', text)
            }
            // search props
            distributorSearchText={listConfig.distributor.search}
            setDistributorSearchText={(text: string) =>
              handleSearchChange('distributor', text)
            }
            typeSearchText={listConfig.type.search}
            setTypeSearchText={(text: string) =>
              handleSearchChange('type', text)
            }
            categorySearchText={listConfig.category.search}
            setCategorySearchText={(text: string) =>
              handleSearchChange('category', text)
            }
            beatSearchText={listConfig.beat.search}
            setBeatSearchText={(text: string) =>
              handleSearchChange('beat', text)
            }
            navigation={navigation}
          />
          <View
            style={{
              paddingHorizontal: 20,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: Colors.bgColor,
              width: '100%',
              height: 80,
            }}>
            <TouchableOpacity
              style={[styles.submitBtn, loading && {opacity: 0.7}]}
              onPress={() => handleSubmit()}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Text style={styles.submitText}>
                  {isApprove
                    ? 'Approve Store'
                    : storeId
                    ? 'Update Store'
                    : 'Create Store'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
      <ResultModal
        result={result}
        onClose={() => {
          // "Later" (or back) leaves the screen; "Edit PJP" has already
          // navigated to the PJP. A refusal stays, so the name can be fixed.
          const refused = result?.tone === 'error';
          setResult(null);
          if (!refused && !openedPjp.current) navigation.goBack();
          openedPjp.current = false;
        }}
      />
    </SafeAreaView>
  );
};

export default AddStoreScreen;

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
    position: 'absolute',
    bottom: 15,
    gap: 5,
    zIndex: 1,
    width: width * 0.9,
  },
  submitText: {
    fontFamily: Fonts.medium,
    fontSize: Size.sm,
    color: Colors.white,
    lineHeight: 22,
  },
});
