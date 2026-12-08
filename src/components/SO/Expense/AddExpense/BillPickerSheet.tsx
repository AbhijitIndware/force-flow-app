import React from 'react';
import {Modal, Pressable, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {pick} from '@react-native-documents/picker';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import {launchCamera} from '../../../../utils/launchCamera';
import {validateFile} from '../../../../utils/uploadValidation';
import {Colors} from '../../../../utils/colors';

/** A bill picked on the phone, not uploaded yet. */
export type BillFile = {uri: string; name: string; type: string};

type Props = {
  visible: boolean;
  onClose: () => void;
  /** How many more bills may be added; extra picks are dropped with a toast. */
  maxFiles: number;
  /** Max bills per row, for the toast text. */
  limit: number;
  onPicked: (files: BillFile[]) => void;
};

/**
 * Bottom sheet to add bills: pick images / PDFs (several at once) or take a
 * photo. Every file is validated; rejected ones are skipped with a toast.
 */
export const BillPickerSheet: React.FC<Props> = ({
  visible,
  onClose,
  maxFiles,
  limit,
  onPicked,
}) => {
  const deliver = (files: BillFile[]) => {
    if (!files.length) {
      return;
    }
    const accepted = files.slice(0, Math.max(maxFiles, 0));
    if (accepted.length < files.length) {
      Toast.show({
        type: 'info',
        text1: `You can attach up to ${limit} bills per expense.`,
        position: 'top',
      });
    }
    if (accepted.length) {
      onPicked(accepted);
    }
  };

  const handlePickDocument = async () => {
    onClose();
    try {
      const docs = await pick({allowMultiSelection: true});
      if (!docs?.length) {
        return;
      }
      const valid: BillFile[] = [];
      for (const doc of docs) {
        const validation = validateFile(
          {name: doc.name, type: doc.type, size: doc.size},
          {allowPdf: true},
        );
        if (!validation.valid) {
          Toast.show({
            type: 'error',
            text1: `${doc.name || 'Bill'} rejected: ${validation.reason}`,
            position: 'top',
          });
          continue;
        }
        valid.push({
          uri: doc.uri,
          name: doc.name || `file_${moment().format('YYYYMMDD_HHmmss')}`,
          type: doc.type || 'application/octet-stream',
        });
      }
      deliver(valid);
    } catch (err) {
      console.warn('Document picker error:', err);
    }
  };

  const handleOpenCamera = async () => {
    onClose();
    let result;
    try {
      result = await launchCamera({
        mediaType: 'photo',
        cameraType: 'back',
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.6,
        includeBase64: false,
        saveToPhotos: false,
      });
    } catch (error) {
      console.warn('Expense camera error:', error);
      Toast.show({type: 'error', text1: 'Unable to open camera'});
      return;
    }

    if (result.didCancel || result.errorCode || !result.assets?.[0]) {
      if (result.errorCode) {
        Toast.show({
          type: 'error',
          text1: result.errorMessage || 'Unable to capture photo',
        });
      }
      return;
    }

    const asset = result.assets[0];
    const validation = validateFile({
      name: asset.fileName,
      type: asset.type,
      size: asset.fileSize,
    });
    if (!validation.valid) {
      Toast.show({
        type: 'error',
        text1: `Bill rejected: ${validation.reason}`,
        position: 'top',
      });
      return;
    }
    deliver([
      {
        uri: asset.uri as string,
        name: `photo_${moment().format('YYYY-MM-DD_HHmmss')}.jpg`,
        type: asset.type || 'image/jpeg',
      },
    ]);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose} />
      <View style={styles.bottomSheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Add bill</Text>
          <TouchableOpacity onPress={onClose}>
            <Text style={{color: Colors.primary, fontWeight: '600'}}>Done</Text>
          </TouchableOpacity>
        </View>
        <Pressable style={styles.optionBtn} onPress={handlePickDocument}>
          <View style={styles.optionIcon}>
            <Text style={{fontSize: 20}}>📁</Text>
          </View>
          <Text style={styles.optionText}>Select from Drive</Text>
        </Pressable>

        <Pressable style={styles.optionBtn} onPress={handleOpenCamera}>
          <View style={[styles.optionIcon, {backgroundColor: '#E3F2FD'}]}>
            <Text style={{fontSize: 20}}>📷</Text>
          </View>
          <Text style={styles.optionText}>Click Photo</Text>
        </Pressable>

        <Pressable style={[styles.optionBtn, {marginTop: 10}]} onPress={onClose}>
          <Text style={[styles.optionText, styles.cancelText]}>Cancel</Text>
        </Pressable>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  bottomSheet: {
    backgroundColor: '#fff',
    paddingBottom: 30,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#334155',
    marginLeft: 15,
  },
  cancelText: {
    color: 'red',
    marginLeft: 0,
    width: '100%',
    textAlign: 'center',
  },
});
