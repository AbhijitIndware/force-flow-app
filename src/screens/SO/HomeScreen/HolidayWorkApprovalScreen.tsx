import { SafeAreaView } from 'react-native';
import React from 'react';
import { flexCol } from '../../../utils/styles';
import { Colors } from '../../../utils/colors';
import PageHeader from '../../../components/ui/PageHeader';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SoAppStackParamList } from '../../../types/Navigation';
import HolidayWorkApprovalListComponent from '../../../components/SO/HomeScreen/holiday-work-approval-list-component';

type NavigationProp = NativeStackNavigationProp<
  SoAppStackParamList,
  'HolidayWorkApprovalScreen'
>;

type Props = {
  navigation: NavigationProp;
};

const HolidayWorkApprovalScreen = ({ navigation }: Props) => {
  return (
    <SafeAreaView
      style={[flexCol, { flex: 1, backgroundColor: Colors.lightBg }]}>
      <PageHeader
        title="Sunday / Holiday Work"
        navigation={() => {
          navigation.navigate('Home');
        }}
      />
      <HolidayWorkApprovalListComponent />
    </SafeAreaView>
  );
};

export default HolidayWorkApprovalScreen;
