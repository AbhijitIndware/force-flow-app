import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import HomeScreen from '../HomeScreen/HomeScreen';
import Home from '../HomeScreen/Home';
import {SoAppStackParamList} from '../../../types/Navigation';
import AttendanceScreen from '../Attendance/AttendanceScreen';
import SalesScreen from '../Sales/Sales';
import ActivityScreen from '../ActivityScreen/ActivityScreen';
import AddDistributorScreen from '../PartnersScreen/AddDistributorScreen';
import OrdersScreen from '../OrdersScreen/OrdersScreen';
import PartnersScreen from '../PartnersScreen/PartnersScreen';
import ProfileScreen from '../ProfileScreen/ProfileScreen';
import AddStoreScreen from '../PartnersScreen/AddStoreScreen';
import AddPjpScreen from '../ActivityScreen/AddPjpScreen';
import AddMarketVisitScreen from '../ActivityScreen/AddMarketVisitScreen';
import CheckInForm from '../HomeScreen/CheckInForm';
import MarkActivityScreen from '../HomeScreen/MarkActivityScreen';
import AddSaleScreen from '../OrdersScreen/AddSaleScreen';
import SaleDetailScreen from '../OrdersScreen/SaleDetailScreen';
import DeliveryNoteDetailScreen from '../OrdersScreen/DeliveryNoteDetailScreen';
import PurchaseDetailScreen from '../OrdersScreen/PurchaseDetailScreen';
import PjpDetailScreen from '../ActivityScreen/PjpDetailScreen';
import StockReport from '../ActivityScreen/StockReport';
// import AddExpenseItemScreen from '../ExpenseScreen/AddExpenseItemScreen';
import AddExpenseScreen from '../ExpenseScreen/AddExpenseScreen';
import ExpenseScreen from '../ExpenseScreen/ExpenseScreen';
import VisibilityScreen from '../VisibilityScreen/VisibilityScreen';
import AddVisibilityScreen from '../VisibilityScreen/AddVisibilityClaim';
// import VisibilityApprovalScreen from '../VisibilityScreen/VisibilityApprovalScreen';
import VisibilityApprovalDetailScreen from '../VisibilityScreen/VisibilityApprovalDetailScreen';
import TeamsSalesReport from '../Sales/TeamSalesReport';
import StoreDetailScreen from '../PartnersScreen/StoreDetailScreen';
import DistributorDetailScreen from '../PartnersScreen/DistributorDetailScreen';
import AsmDashboard from '../Sales/AsmDashboardScreen';
import TeamDetailScreen from '../Sales/TeamDetailScreen';
import DetailByStoreScreen from '../Sales/DetailByStoreScreen';
import DetailByUserScreen from '../Sales/DetailByUserScreen';
import {OrderDetailScreen} from '../Sales/OrderDetailScreen';
import {AllOrdersScreen} from '../Sales/AllOrderScreen';
import TeamAttendanceListScreen from '../HomeScreen/TeamAttendanceListScreen';
import TeamPerformanceListScreen from '../HomeScreen/TeamPerformanceListScreen';
import StockManagementScreen from '../StockScreen/StockManagementScreen';
import StockManagementFormScreen from '../StockScreen/StockManagementFormScreen';
import AddActivityLocationScreen from '../HomeScreen/AddActivityLocationScreen';
import ActivityLocationScreen from '../HomeScreen/ActivityLocationScreen';
import ActivityCheckInScreen from '../HomeScreen/ActivityCheckInScreen';
import ExpenseApprovalScreen from '../ExpenseScreen/ExpenseApprovalScreen';
import ExpenseApprovalDetailScreen from '../ExpenseScreen/ExpenseApprovalDetailScreen';
import WeeklyOffScreen from '../WeeklyOffScreen/WeeklyOffScreen';
import LateCheckinApprovalScreen from '../HomeScreen/LateCheckinApprovalScreen';
import LateCheckinRequestScreen from '../HomeScreen/LateCheckinRequestScreen';
import PjpReopenApprovalScreen from '../HomeScreen/PjpReopenApprovalScreen';
import HolidayWorkApprovalScreen from '../HomeScreen/HolidayWorkApprovalScreen';
import StoresToApproveScreen from '../HomeScreen/StoresToApproveScreen';
import StoreApprovalDetailScreen from '../HomeScreen/StoreApprovalDetailScreen';
import DistributorsToApproveScreen from '../HomeScreen/DistributorsToApproveScreen';
import DistributorApprovalDetailScreen from '../HomeScreen/DistributorApprovalDetailScreen';
import HolidayWorkScreen from '../Leave/HolidayWorkScreen';
import LeaveScreen from '../Leave/LeaveScreen';
import DirectCheckInScreen from '../HomeScreen/DirectCheckInScreen';
import ApplyLeaveScreen from '../Leave/ApplyLeaveScreen';
import LeaveApprovalScreen from '../Leave/LeaveApprovalScreen';
import NotificationListScreen from '../../NotificationListScreen';
import CreatePromoterShiftScreen from '../HomeScreen/CreatePromoterShiftScreen';
import PromoterShiftsScreen from '../HomeScreen/PromoterShiftsScreen';
import PromoterDayDetailScreen from '../HomeScreen/PromoterDayDetailScreen';
import TeamPromotersScreen from '../Team/TeamPromotersScreen';
import TeamTargetsScreen from '../Team/TeamTargetsScreen';
import TeamAttendanceScreen from '../Team/TeamAttendanceScreen';
import TeamReportsScreen from '../Team/TeamReportsScreen';
import UserManualScreen from '../../UserManualScreen/UserManualScreen';
import UserManualVideoScreen from '../../UserManualScreen/UserManualVideoScreen';

const Stack = createNativeStackNavigator<SoAppStackParamList>();

const SoNavigation = () => {
  return (
    <Stack.Navigator initialRouteName="Home">
      <Stack.Screen
        name="Home"
        component={Home}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="HomeScreen"
        component={HomeScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AttendanceScreen"
        component={AttendanceScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="SalesScreen"
        component={SalesScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ActivityScreen"
        component={ActivityScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="OrdersScreen"
        component={OrdersScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="PartnersScreen"
        component={PartnersScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ProfileScreen"
        component={ProfileScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddDistributorScreen"
        component={AddDistributorScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddStoreScreen"
        component={AddStoreScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="StoreDetailScreen"
        component={StoreDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DistributorDetailScreen"
        component={DistributorDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddMarketVisitScreen"
        component={AddMarketVisitScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddPjpScreen"
        component={AddPjpScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="PjpDetailScreen"
        component={PjpDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="CheckInForm"
        component={CheckInForm}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="MarkActivityScreen"
        component={MarkActivityScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddSaleScreen"
        component={AddSaleScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="SaleDetailScreen"
        component={SaleDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="PurchaseDetailScreen"
        component={PurchaseDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="StockReport"
        component={StockReport}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ExpenseScreen"
        component={ExpenseScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddExpenseScreen"
        component={AddExpenseScreen}
        options={{headerShown: false}}
      />
      {/* <Stack.Screen
        name="AddExpenseItemScreen"
        component={AddExpenseItemScreen}
        options={{ headerShown: false }}
      /> */}
      {/* <Stack.Screen
        name="ExpenseClaimScreen"
        component={ExpenseClaimScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ExpenseListScreen"
        component={ExpenseListScreen}
        options={{ headerShown: false }}
      /> */}
      <Stack.Screen
        name="VisibilityScreen"
        component={VisibilityScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddVisibilityScreen"
        component={AddVisibilityScreen}
        options={{headerShown: false}}
      />
      {/* <Stack.Screen
        name="VisibilityApprovalScreen"
        component={VisibilityApprovalScreen}
        options={{ headerShown: false }}
      /> */}
      <Stack.Screen
        name="VisibilityApprovalDetailScreen"
        component={VisibilityApprovalDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamsSalesReport"
        component={TeamsSalesReport}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AsmDashboard"
        component={AsmDashboard}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamDetailScreen"
        component={TeamDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DetailByStoreScreen"
        component={DetailByStoreScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DetailByUserScreen"
        component={DetailByUserScreen}
        options={{headerShown: false}}
      />

      <Stack.Screen
        name="OrderDetailScreen"
        component={OrderDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DeliveryNoteDetailScreen"
        component={DeliveryNoteDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AllOrdersScreen"
        component={AllOrdersScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamAttendanceListScreen"
        component={TeamAttendanceListScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamPerformanceListScreen"
        component={TeamPerformanceListScreen}
        options={{headerShown: false}}
      />

      <Stack.Screen
        name="StockManagementScreen"
        component={StockManagementScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="StockManagementFormScreen"
        component={StockManagementFormScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddActivityLocationScreen"
        component={AddActivityLocationScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ActivityCheckInScreen"
        component={ActivityCheckInScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ActivityLocationScreen"
        component={ActivityLocationScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ExpenseApprovalScreen"
        component={ExpenseApprovalScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ExpenseApprovalDetailScreen"
        component={ExpenseApprovalDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="WeeklyOffScreen"
        component={WeeklyOffScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="LateCheckinApprovalScreen"
        component={LateCheckinApprovalScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="LateCheckinRequestScreen"
        component={LateCheckinRequestScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="PjpReopenApprovalScreen"
        component={PjpReopenApprovalScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="HolidayWorkApprovalScreen"
        component={HolidayWorkApprovalScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="StoresToApproveScreen"
        component={StoresToApproveScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="StoreApprovalDetailScreen"
        component={StoreApprovalDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DistributorsToApproveScreen"
        component={DistributorsToApproveScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DistributorApprovalDetailScreen"
        component={DistributorApprovalDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="HolidayWorkScreen"
        component={HolidayWorkScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="LeaveScreen"
        component={LeaveScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ApplyLeaveScreen"
        component={ApplyLeaveScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="DirectCheckInScreen"
        component={DirectCheckInScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="LeaveApprovalScreen"
        component={LeaveApprovalScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="NotificationListScreen"
        component={NotificationListScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="CreatePromoterShiftScreen"
        component={CreatePromoterShiftScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="PromoterShiftsScreen"
        component={PromoterShiftsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="PromoterDayDetailScreen"
        component={PromoterDayDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamPromotersScreen"
        component={TeamPromotersScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamTargetsScreen"
        component={TeamTargetsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamAttendanceScreen"
        component={TeamAttendanceScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="TeamReportsScreen"
        component={TeamReportsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="UserManualScreen"
        component={UserManualScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="UserManualVideoScreen"
        component={UserManualVideoScreen}
        options={{headerShown: false}}
      />
    </Stack.Navigator>
  );
};

export default SoNavigation;
