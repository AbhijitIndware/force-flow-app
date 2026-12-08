import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { apiBaseUrl } from '../apiBaseUrl';
import {
  IDailyStore,
  RActivityPjp,
  RAllMasterForSO,
  RBeat,
  RCity,
  RDailyStore,
  RDistributor,
  REmployee,
  RItems,
  RResponse,
  RState,
  RStore,
} from '../../types/dropdownType';
import { LocationResponse } from '../../types/baseType';
import { baseQueryWithAuthGuard } from '../utility';

//Dropdown api calling ---
export const dropdownApi = createApi({
  reducerPath: 'dropdownApi',
  baseQuery: baseQueryWithAuthGuard,
  tagTypes: [''],
  endpoints: builder => ({
    getState: builder.query<
      RState,
      { zone?: string; page_size?: string; page?: string; search?: string }
    >({
      query: ({ zone, page_size, page, search }) => {
        const params = {
          search,
          page_size,
          page,
          filters: JSON.stringify({ zone }),
        };

        return {
          url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_state',
          method: 'GET',
          params,
        };
      },
    }),
    getZone: builder.query<
      RResponse,
      { page_size?: string; page?: string; search?: string }
    >({
      query: ({ page_size, page, search }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_zone',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
        },
      }),
    }),

    getCity: builder.query<
      RCity,
      { state?: string; page_size?: string; page?: string; search?: string }
    >({
      query: ({ state, page_size, page, search }) => {
        const params = {
          search, // ✅ Text search for city name
          page_size,
          page,
          filters: JSON.stringify(state ? { state } : {}), // ✅ Filter cities by selected state
        };
        return {
          url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_city',
          method: 'GET',
          params,
        };
      },
    }),
    getEmployee: builder.query<
      REmployee,
      { name?: string; page_size?: string; page?: string }
    >({
      query: ({ name, page_size, page }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_employee',
        method: 'GET',
        params: {
          search: name,
          page_size: page_size,
          page: page,
        },
      }),
    }),
    getDesignation: builder.query<
      RResponse,
      { page_size?: string; page?: string; search?: string }
    >({
      query: ({ page_size, page, search }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_designation',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
        },
      }),
    }),
    // filters / fields as JSON strings, e.g. filters='{"made_in_app":1}'
    // gives only the group the app may create (Sub Stockist).
    getDistributorGroup: builder.query<
      RResponse,
      {
        page_size?: string;
        page?: string;
        search?: string;
        filters?: string;
        fields?: string;
      }
    >({
      query: ({ page_size, page, search, filters, fields }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_distributor_group',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
          ...(filters ? { filters } : {}),
          ...(fields ? { fields } : {}),
        },
      }),
    }),
    getDistributor: builder.query<
      RDistributor,
      { page_size?: string; page?: string; search?: string }
    >({
      query: ({ page_size, page, search }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_distributor',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
        },
      }),
    }),
    getStoreType: builder.query<
      RResponse,
      { page_size?: string; page?: string; search?: string }
    >({
      query: ({ page_size, page, search }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_store_type',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
        },
      }),
    }),
    getStoreCategory: builder.query<
      RResponse,
      {
        page_size?: string;
        page?: string;
        search?: string;
        filters?: string;
      }
    >({
      query: ({ page_size, page, search, filters }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_store_category',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
          filters,
        },
      }),
    }),
    getItemGroup: builder.query<RResponse, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.dms_apis.store.create_store',
        method: 'GET',
      }),
    }),
    getItems: builder.query<
      RItems,
      { search?: string; page_size?: string; page?: string }
    >({
      query: ({ search, page_size, page }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_items',
        method: 'GET',
        params: {
          search: search,
          page_size: page_size,
          page: page,
        },
      }),
    }),

    getBeat: builder.query<
      RBeat,
      { page_size?: string; page?: string; search?: string }
    >({
      query: ({ page_size, page, search }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_beat',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
        },
      }),
    }),
    getStore: builder.query<
      RStore,
      { page_size?: string; page?: string; search: string }
    >({
      query: ({ page_size, page, search }) => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_stores_safe',
        method: 'GET',
        params: {
          search, // ✅ Text search for zone name
          page_size,
          page,
        },
      }),
    }),
    getDailyStore: builder.query<RDailyStore, IDailyStore>({
      query: ({ date, user, current_location }) => ({
        url: '/method/salesforce_management.mobile_app_apis.pjp_apis.get_pjp_store.get_pjp_stores',
        method: 'GET',
        params: {
          date,
          user,
          ...(current_location ? { current_location } : {}),
        },
      }),
    }),
    getActivityForPjp: builder.query<RActivityPjp, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.master_data.master_data_pa.get_pjp_activity_types',
        method: 'GET',
      }),
    }),

    //Sales Order
    getAllDropdownForSalesOrder: builder.query<RAllMasterForSO, void>({
      query: () => ({
        url: '/method/salesforce_management.mobile_app_apis.order_apis.sales_order_mobile_api.get_sales_order_master_data',
        method: 'GET',
      }),
    }),

    //Location by lat long
    getLocationByLatLong: builder.query<
      LocationResponse,
      { latitude: string; longitude: string }
    >({
      query: ({ latitude, longitude }) => ({
        url: '/method/salesforce_management.mobile_app_apis.location.location.set_current_location',
        method: 'GET',
        params: {
          latitude: latitude,
          longitude: longitude,
        },
      }),
    }),
  }),
});
export const {
  useGetStateQuery,
  useGetCityQuery,
  useGetDesignationQuery,
  useGetDistributorGroupQuery,
  useGetDistributorQuery,
  useGetEmployeeQuery,
  useGetZoneQuery,
  useGetItemGroupQuery,
  useGetStoreCategoryQuery,
  useGetStoreTypeQuery,
  useGetBeatQuery,
  useGetStoreQuery,
  useGetDailyStoreQuery,
  useLazyGetDailyStoreQuery,
  useGetActivityForPjpQuery,
  useGetItemsQuery,

  //Sales Order
  useGetAllDropdownForSalesOrderQuery,
  useGetLocationByLatLongQuery,
} = dropdownApi;
