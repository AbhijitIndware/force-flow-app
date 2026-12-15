import React, { useEffect, useState } from 'react';
import {
  Animated,
  Text,
  TouchableOpacity,
  View,
  Image,
  StyleSheet,
} from 'react-native';
import { Colors } from '../../../utils/colors';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';
import { Camera, Store } from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import InAppCamera from '../../ui-lib/in-app-camera';

interface FormValues {
  store: string;
  image: {
    mime: string;
    data: string;
  };
  current_location: string;
  store_image: {
    mime: string;
    data: string;
  };
}

interface Props {
  values: FormValues;
  errors: Partial<Record<keyof FormValues, any>>;
  touched: Partial<Record<keyof FormValues, any>>;
  handleBlur: any;
  handleChange: any;
  setFieldValue: (field: string, value: any) => void;
  scrollY: Animated.Value;
  storeList: { label: string; value: string }[];
  needsStoreImage?: boolean;
  /** Bumped to open the selfie camera again (server said the photo is blank). */
  retakeSelfie?: number;
}

const AddCheckInForm: React.FC<Props> = ({
  values,
  errors,
  touched,
  setFieldValue,
  scrollY,
  needsStoreImage,
  retakeSelfie,
}) => {
  const [cameraTarget, setCameraTarget] = useState<{
    fieldName: 'image' | 'store_image';
    cameraType: 'front' | 'back';
  } | null>(null);

  useEffect(() => {
    if (retakeSelfie) {
      setCameraTarget({ fieldName: 'image', cameraType: 'front' });
    }
  }, [retakeSelfie]);

  const handleOpenCamera = (fieldName: 'image' | 'store_image', cameraType: 'front' | 'back') => () => {
    setCameraTarget({ fieldName, cameraType });
  };

  return (
    <Animated.ScrollView
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: false,
      })}
      scrollEventThrottle={16}
      contentContainerStyle={styles.scrollContent}>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Required Selfie</Text>
        <Text style={styles.sectionSubtitle}>Please take a photo at the store location</Text>

        <TouchableOpacity style={styles.cameraBtn} onPress={handleOpenCamera('image', 'front')}>
          {values.image?.data ? (
            <Image
              source={{ uri: `data:${values.image.mime};base64,${values.image.data}` }}
              style={styles.previewImage}
            />
          ) : (
            <View style={styles.cameraPlaceholder}>
              <Camera size={40} color={Colors.gray} />
              <Text style={styles.cameraText}>Tap to open camera</Text>
            </View>
          )}
        </TouchableOpacity>

        {touched?.image && errors?.image && (
          <Text style={styles.errorText}>{errors.image as string}</Text>
        )}
      </View>

      {needsStoreImage && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Store Image  <Text style={styles.optional}>(Required)</Text></Text>
          <Text style={styles.sectionSubtitle}>Please capture a photo of the store</Text>

          <TouchableOpacity style={styles.cameraBtn} onPress={handleOpenCamera('store_image', 'back')}>
            {values.store_image?.data ? (
              <Image
                source={{ uri: `data:${values.store_image.mime};base64,${values.store_image.data}` }}
                style={styles.previewImage}
              />
            ) : (
              <View style={styles.cameraPlaceholder}>
                <Store size={40} color={Colors.gray} />
                <Text style={styles.cameraText}>Tap to capture store</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      )}

      <InAppCamera
        visible={!!cameraTarget}
        cameraType={cameraTarget?.cameraType ?? 'front'}
        onClose={() => setCameraTarget(null)}
        onCapture={image => cameraTarget && setFieldValue(cameraTarget.fieldName, image)}
        onError={message => Toast.show({ type: 'error', text1: message })}
      />
    </Animated.ScrollView>
  );
};

export default AddCheckInForm;

const styles = StyleSheet.create({
  scrollContent: {
    // padding: 20,
    paddingBottom: 10, // Space for the absolute positioned submit button
  },
  section: {
    alignItems: 'center',
    paddingVertical: 10,
    // marginTop: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.md,
    color: Colors.darkButton,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: Size.xs,
    color: Colors.gray,
    marginTop: 4,
    marginBottom: 24,
    textAlign: 'center',
  },
  cameraBtn: {
    width: 250,
    height: 150,
    borderRadius: 20,
    backgroundColor: '#F8F9FB',
    borderWidth: 2,
    borderColor: '#E2E4E9',
    borderStyle: 'dashed',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraPlaceholder: {
    alignItems: 'center',
    gap: 12,
  },
  cameraText: {
    fontFamily: Fonts.medium,
    fontSize: Size.xs,
    color: Colors.gray,
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  errorText: {
    color: 'red',
    fontSize: 12,
    marginTop: 8,
    fontFamily: Fonts.regular,
  },
  optional: {
    fontSize: 11,
    fontFamily: Fonts.regular,
    color: Colors.error,
  },
});
