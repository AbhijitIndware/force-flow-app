import { ReactNode } from 'react';
import {
  Dimensions,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../constants';
import { boxShadow } from '../../utils/styles';
import Feather from 'react-native-vector-icons/Feather';
import { Size } from '../../utils/fontSize';
import { useNavigation } from '@react-navigation/native';
import { useAppSelector } from '../../store/hook';
import { getInitials } from '../../utils/utils';
import { useGetProfileDataQuery } from '../../features/auth/auth';
import { useGetUnreadNotificationCountQuery } from '../../features/fcm/fccm-api';
const { width } = Dimensions.get('window');
type Props = {
  title: string;
  navigation: () => void;
  type?: string;
  // Optional screen icon shown before the title.
  icon?: ReactNode;
};

const PageHeader = ({ title, navigation, type = 'so', icon }: Props) => {
  const navigations = useNavigation<any>();
  const handleClick = () => {
    if (type === 'so') {
      navigations.navigate('ProfileScreen');
    } else if ((type = 'distributor')) {
      navigations.navigate('DistributorProfileScreen');
    }
  };
  const employee = useAppSelector(
    state => state?.persistedReducer?.authSlice?.employee,
  );
  const employeeId = useAppSelector(
    state => state?.persistedReducer?.authSlice?.empId,
  );

  useGetProfileDataQuery(
    { emp_id: employeeId as string },
    {
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
      skip: !employeeId,
    },
  );

  const { data: unreadData } = useGetUnreadNotificationCountQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });

  const unreadCount = unreadData?.message?.unread_count ?? 0;

  const profileImageSource = employee?.image_base64
    ? { uri: `data:image/jpeg;base64,${employee.image_base64}` }
    : null;

  return (
    <View style={[styles.headerTitleContainer, boxShadow]}>
      <View style={styles.backButtonSection}>
        {/* Back Button */}
        <TouchableOpacity onPress={navigation}>
          <Feather name="arrow-left" size={24} color={Colors.greyDark} />
        </TouchableOpacity>

        {icon}
        <Text style={styles.headerTitle} numberOfLines={2}>
          {title}
        </Text>
      </View>
      <View style={styles.alignment}>
        {/* Home Icon */}
        <TouchableOpacity
          style={[, { marginTop: 5 }]}
          onPress={() => navigations.navigate('Home')}>
          <Feather name="home" size={24} color={Colors.greyDark} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.notification}
          onPress={() => navigations.navigate('NotificationListScreen')}>
          <View style={styles.notificationBatch}>
            <Text style={styles.notificationCount}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
          </View>
          <Feather name="bell" size={20} color={Colors.greyDark} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.userInfo} onPress={() => handleClick()}>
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

export default PageHeader;

const styles = StyleSheet.create({
  headerTitleContainer: {
    backgroundColor: Colors.white,
    paddingHorizontal: 20,
    paddingVertical: 8,
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButtonSection: {
    display: 'flex',
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'flex-start',
    alignItems: 'center',
    width: '60%',
  },
  headerTitle: {
    color: Colors.darkButton,
    fontFamily: Fonts.medium,
    fontSize: Size.xs,
    marginTop: 5,
    flexShrink: 1,
    // width: '60%',
  },
  BackIconContainer: {
    width: 23,
    height: 23,
    borderRadius: 100,
    backgroundColor: Colors.lightGray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alignment: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
  },

  logoImage: {
    width: width * 0.4,
    height: 36,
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

  userInfo: { overflow: 'hidden', borderRadius: '50%' },
  avtarImage: {
    width: 30,
    height: 30,
    objectFit: 'cover',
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
    fontSize: 15,
    color: Colors.white,
    lineHeight: 12,
  },
});
