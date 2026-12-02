/* eslint-disable react/no-unstable-nested-components */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-native/no-inline-styles */
import {
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
} from 'react-native';
import {
  BottomTabHeaderProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import HomeScreen, {SHOW_PRODUCT_FEEDBACK} from './HomeScreen';
import {Colors} from '../../../utils/colors';
import {Fonts} from '../../../constants';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/Feather';
import {PromoterAppStackParamList} from '../../../types/Navigation';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Handshake, House, ShoppingCart, UserCircle2} from 'lucide-react-native';
import {STOCK_SCREENS} from '../../../components/Promoter/Stock/stockScreens';
import MySalesScreen from '../Sales/MySalesScreen';
import DailySalesScreen from '../Stock/DailySalesScreen';
import IncentiveScreen from '../Incentive/Incentive';
import {useState} from 'react';
import MoreOptionsModal from '../../../components/home/MoreOption';
import {useAppSelector} from '../../../store/hook';
import {getInitials} from '../../../utils/utils';
import {useGetUnreadNotificationCountQuery} from '../../../features/fcm/fccm-api';
import ProfileScreen from '../ProfileScreen/ProfileScreen';
import StockReceivedScreen from '../Stock/StockReceivedScreen';
import PartnersScreen from '../../SO/PartnersScreen/PartnersScreen';
import OrdersScreen from '../../SO/OrdersScreen/OrdersScreen';
import {useIsTeamLeader} from '../../../utils/roles';

const {width} = Dimensions.get('window');
type NavigationProp = NativeStackNavigationProp<
  PromoterAppStackParamList,
  'Home'
>;

type Props = {
  navigation: NavigationProp;
  route: any;
};

const Tab = createBottomTabNavigator();

function MyTabBar({state, descriptors, navigation}: any) {
  return (
    <View
      style={{
        flexDirection: 'row',
      }}>
      {state.routes.map((route: any, index: any) => {
        const {options} = descriptors[route.key];
        const label =
          options.tabBarLabel !== undefined
            ? options.tabBarLabel
            : options.title !== undefined
            ? options.title
            : route.name;

        const isFocused = state.index === index;

        const openMap = () => {
          const scheme = Platform.select({
            ios: 'maps://0,0?q=',
            android: 'geo:0,0?q=',
          });
          const latLng = `${38.7875851},${-9.3906089}`;
          const url = Platform.select({
            ios: `${scheme}${label}@${latLng}`,
            android: `${scheme}${latLng}(${label})`,
          });

          Linking.openURL(url as string);
        };

        const onPress = () => {
          if (label === 'Navigation') {
            openMap();
          } else {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
            });
            navigation.navigate(route.name);
          }
        };

        return (
          <Pressable
            key={index}
            accessibilityRole="button"
            accessibilityState={isFocused ? {selected: true} : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={options.tabBarTestID}
            onPress={onPress}
            style={{
              flex: 1,
              height: 80,
              backgroundColor: Colors.midBlack,
              margin: 0,
              padding: 2,
              display: 'flex',
              alignItems: 'center',
              // Top-aligned so a two-line label doesn't push its icon up.
              justifyContent: 'flex-start',
              paddingTop: 14,
              gap: 2,
            }}>
            <View style={[styles.tabButton]}>
              {options.tabBarIcon &&
                options.tabBarIcon({
                  color: isFocused ? Colors.orange : Colors.white,
                  size: 25,
                  focused: isFocused,
                })}
            </View>
            <Text
              style={{
                color: isFocused ? Colors.orange : Colors.white,
                fontSize: 10,
                fontFamily: Fonts.regular,
                textAlign: 'center',
                lineHeight: 12,
                // Room for two lines on every tab, so all labels line up.
                minHeight: 24,
              }}
              numberOfLines={2}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const CustomHeader = (props: BottomTabHeaderProps) => {
  const employee = useAppSelector(
    state => state?.persistedReducer?.authSlice?.employee,
  );

  const {data: unreadData} = useGetUnreadNotificationCountQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const unreadCount = unreadData?.message?.unread_count ?? 0;

  const profileImageSource = employee?.image_base64
    ? {uri: `data:image/jpeg;base64,${employee.image_base64}`}
    : null;

  return (
    <View style={styles.headerTitleContainer}>
      <View>
        <Image
          source={require('../../../assets/images/softsence-logo-dashboard.png')}
          resizeMode="cover"
          style={styles.logoImage}
        />
      </View>
      <View style={styles.alignment}>
        <TouchableOpacity
          style={styles.notification}
          onPress={() => props.navigation.navigate('NotificationListScreen')}>
          <View style={styles.notificationBatch}>
            <Text style={styles.notificationCount}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </Text>
          </View>
          <Feather name="bell" size={24} color={Colors.greyDark} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.userInfo}
          onPress={() => props.navigation.navigate('ProfileScreen')}>
          {profileImageSource ? (
            <Image
              source={profileImageSource}
              resizeMode="cover"
              style={styles.avtarImage}
            />
          ) : (
            <View style={styles.initialsCircle}>
              <Text style={styles.initialsText}>
                {getInitials(employee?.full_name)}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const Home = ({navigation, route}: Props) => {
  const [isModalVisible, setModalVisible] = useState(false);
  // A Team Leader's bar: Home, Daily Sales, Receive Stock, Orders, Partners.
  // My Sales stays in Home's Quick links, Profile on the header avatar.
  const isTL = useIsTeamLeader();

  const handleMorePress = () => {
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    setModalVisible(false);
  };

  const menuItems = [
    ...(SHOW_PRODUCT_FEEDBACK
      ? [
          {
            id: '1',
            title: 'Product feedback',
            onPress: () => navigation.navigate('ProductFeedbackScreen'),
          },
        ]
      : []),
    {
      id: '2',
      title: 'Downloads',
      onPress: () => navigation.navigate('DownloadScreen'),
    },
    {id: '3', title: 'Schemes', onPress: () => {}},
    {
      id: '4',
      title: 'Profile',
      onPress: () => navigation.navigate('ProfileScreen'),
    },
  ];
  return (
    <>
      <Tab.Navigator
        initialRouteName={
          route?.params ? route?.params?.routeName : 'HomeScreen'
        }
        screenOptions={{
          tabBarHideOnKeyboard: true,
          headerShown: true,
          header: props => <CustomHeader {...props} />,
          tabBarShowLabel: false,
          tabBarItemStyle: {
            height: '100%',
            backgroundColor: Colors.lightBg,
          },
        }}
        tabBar={props => {
          let index = props.state.index;
          return index === 0 ? <MyTabBar {...props} /> : null;
        }}>
        <Tab.Screen
          name="HomeScreen"
          component={HomeScreen}
          options={{
            tabBarLabel: 'Home',
            tabBarIcon: ({color, size, focused}) => {
              return (
                <House
                  strokeWidth={2}
                  color={focused ? Colors.white : Colors.white}
                  size={25}
                />
              );
            },
          }}
        />

        <Tab.Screen
          name="DailySalesScreen"
          component={DailySalesScreen}
          options={{
            tabBarLabel: STOCK_SCREENS.dailySales.title,
            headerShown: false,
            tabBarIcon: () => (
              <STOCK_SCREENS.dailySales.Icon
                strokeWidth={2}
                color={Colors.white}
                size={25}
              />
            ),
          }}
        />

        <Tab.Screen
          name="StockReceivedScreen"
          component={StockReceivedScreen}
          options={{
            // Too long for one line in the bar.
            tabBarLabel: 'Receive Stock\nfrom Distributor',
            headerShown: false,
            tabBarIcon: () => (
              <STOCK_SCREENS.receive.Icon
                strokeWidth={2}
                color={Colors.white}
                size={25}
              />
            ),
          }}
        />
        {/* <Tab.Screen
          name="Incentives"
          component={IncentiveScreen}
          options={{
            tabBarLabel: 'Incentives',
            headerShown: false,
            tabBarIcon: ({color, size, focused}) => {
              return (
                <Ionicons
                  name="server-outline"
                  color={focused ? Colors.white : Colors.white}
                  size={25}
                />
              );
            },
          }}
        /> */}

        {isTL ? (
          // Team Leader: Orders and Partners in place of My Sales and
          // Profile. Profile stays on the header avatar.
          <>
            <Tab.Screen
              name="Orders"
              component={OrdersScreen}
              options={{
                tabBarLabel: 'Orders',
                headerShown: false,
                tabBarIcon: () => (
                  <ShoppingCart strokeWidth={2} color={Colors.white} size={25} />
                ),
              }}
            />
            <Tab.Screen
              name="Partners"
              component={PartnersScreen}
              options={{
                tabBarLabel: 'Partners',
                headerShown: false,
                tabBarIcon: () => (
                  <Handshake strokeWidth={2} color={Colors.white} size={25} />
                ),
              }}
            />
          </>
        ) : (
          <>
            <Tab.Screen
              name="Sales"
              component={MySalesScreen}
              options={{
                tabBarLabel: 'My Sales',
                headerShown: false,
                tabBarIcon: ({color, size, focused}) => {
                  return (
                    <Ionicons
                      name="stats-chart-outline"
                      color={focused ? Colors.white : Colors.white}
                      size={25}
                    />
                  );
                },
              }}
            />
            <Tab.Screen
              name="More"
              component={ProfileScreen}
              // listeners={{
              //   tabPress: e => {
              //     // e.preventDefault(); // Prevent default navigation
              //     handleMorePress(); // Open modal
              //   },
              // }}
              options={{
                tabBarLabel: 'Profile',
                headerShown: false,
                tabBarIcon: ({focused}) => (
                  <UserCircle2 strokeWidth={2} color={Colors.white} size={24} />
                ),
              }}
            />
          </>
        )}
      </Tab.Navigator>
      <MoreOptionsModal
        visible={isModalVisible}
        onClose={handleCloseModal}
        menuItems={menuItems}
      />
    </>
  );
};

export default Home;

const styles = StyleSheet.create({
  headerTitleContainer: {
    backgroundColor: Colors.white,
    paddingHorizontal: 20,
    paddingVertical: 5,
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  alignment: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
  },

  logoImage: {
    width: width * 0.2,
    height: 50,
  },

  // Room above the bell so the count badge is never cut off.
  notification: {position: 'relative', paddingTop: 6, overflow: 'visible'},
  notificationBatch: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    zIndex: 1,
    right: -6,
    top: -4,
  },
  notificationCount: {color: Colors.white, fontSize: 10, lineHeight: 12},

  userInfo: {overflow: 'hidden', borderRadius: '50%'},
  avtarImage: {
    width: 30,
    height: 30,
    objectFit: 'cover',
  },
  tabButton: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: Colors.black,
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    lineHeight: 15,
  },
  BackIconContainer: {
    width: 23,
    height: 23,
  },
  profileIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsCircle: {
    height: 30,
    width: 30,
    borderRadius: 20,
    backgroundColor: Colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontFamily: Fonts.medium,
    fontSize: 18,
    color: Colors.white,
    lineHeight: 12,
  },
});
