import React, {useState} from 'react';
import {Modal, View, Text, StyleSheet, TouchableOpacity, Image} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import {Fonts} from '../../../../constants';
import {StoreDataById} from '../../../../types/baseType';
import {Colors} from '../../../../utils/colors';
import {imageBaseUrl} from '../../../../features/apiBaseUrl';
import {StoreApprovalBadge, StoreApprovalNotice} from './StoreApprovalBadge';

type Props = {
  store: StoreDataById;
  navigation: any;
};

/* ---------- Info Row ---------- */

// lines: how many lines the value may take (0 = no limit). Default 2.
export const InfoRow = ({
  label,
  value,
  lines = 2,
}: {
  label: string;
  value?: any;
  lines?: number;
}) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value} numberOfLines={lines}>
      {value ?? '—'}
    </Text>
  </View>
);

/* ---------- Section Card ---------- */

export const Section = ({title, icon, children}: any) => (
  <View style={styles.section}>
    <View style={styles.sectionHeader}>
      <Icon name={icon} size={18} color={Colors.primary} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
    {children}
  </View>
);

/* ---------- Component ---------- */

const StoreDetailComponent = ({store, navigation}: Props) => {
  const [showPreview, setShowPreview] = useState(false);

  return (
    <View style={styles.container}>
      {/* ---------- Store Image ---------- */}
      {store.store_image && (
        <TouchableOpacity onPress={() => setShowPreview(true)} activeOpacity={0.85}>
          <Image
            source={{ uri: imageBaseUrl + store.store_image }}
            style={styles.storeHero}
            resizeMode="cover"
          />
        </TouchableOpacity>
      )}

      {/* ---------- Image Preview Modal ---------- */}
      <Modal visible={showPreview} transparent animationType="fade" onRequestClose={() => setShowPreview(false)}>
        <View style={styles.previewOverlay}>
          <TouchableOpacity style={styles.previewCloseBtn} onPress={() => setShowPreview(false)}>
            <Icon name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {store.store_image && (
            <Image
              source={{ uri: imageBaseUrl + store.store_image }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>

      {/* ---------- Header Card ---------- */}
      <View style={styles.headerCard}>
        <View style={{flex: 1}}>
          <Text style={styles.storeName}>{store.store_name}</Text>

          <View style={styles.badgeRow}>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>{store.status}</Text>
            </View>
            <StoreApprovalBadge store={store} />
          </View>
        </View>

        <TouchableOpacity
          style={styles.editBtn}
          onPress={() =>
            navigation.navigate('AddStoreScreen', {
              storeId: store?.name,
            })
          }>
          <Icon name="edit" size={20} color={Colors.white} />
        </TouchableOpacity>
      </View>

      {/* Waiting for the RSM, or rejected with the reason and Edit. */}
      <StoreApprovalNotice
        store={store}
        onEdit={() =>
          navigation.navigate('AddStoreScreen', {storeId: store?.name})
        }
      />

      <Section title="Basic Info" icon="store">
        <InfoRow label="Owner Name" value={store.store_owner_name} />
        <InfoRow label="Type" value={store.store_type} />
        <InfoRow label="Category" value={store.store_category} />
        {/* <InfoRow label="Beat" value={store.beat} /> */}
      </Section>

      {/* -------- Location -------- */}
      <Section title="Location" icon="location-on">
        <InfoRow label="Zone" value={store.zone} />
        <InfoRow label="State" value={store.state} />
        <InfoRow label="City" value={store.city} />
        <InfoRow label="Address" value={store.address} />
        <InfoRow label="Map" value={store.map_location} />
      </Section>

      {/* -------- Compliance -------- */}
      <Section title="Compliance" icon="verified">
        <InfoRow label="PAN" value={store.pan_no} />
        <InfoRow label="GST" value={store.gst_no} />
        <InfoRow
          label="Distributor"
          value={
            store.distributor
              ? [store.distributor_name, store.distributor]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
        />
      </Section>

      {/* -------- NP Scheme -------- */}
      {/* <Section title="NP Scheme" icon="trending-up">
        <InfoRow label="Scheme No" value={store.np_scheme_number} />
        <InfoRow label="PO Start" value={store.np_po_value_start} />
        <InfoRow label="PO End" value={store.np_po_value_end} />
        <InfoRow label="Monthly Target" value={store.np_po_monthly_target} />
      </Section> */}

      {/* -------- OP Scheme -------- */}
      {/* <Section title="OP Scheme" icon="assessment">
        <InfoRow label="Scheme No" value={store.op_scheme_number} />
        <InfoRow label="PO Start" value={store.op_po_value_start} />
        <InfoRow label="PO End" value={store.op_po_value_end} />
        <InfoRow label="Monthly Target" value={store.op_po_monthly_target} />
      </Section> */}

      {/* -------- Employee -------- */}
      <Section title="Created By" icon="person">
        <InfoRow label="Employee" value={store.created_by_employee_name} />
        <InfoRow
          label="Designation"
          value={store.created_by_employee_designation}
        />
        <InfoRow label="Reports To" value={store.reports_to_name} />
      </Section>
    </View>
  );
};

export default StoreDetailComponent;

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  container: {
    padding: 16,
  },

  storeHero: {
    width: '100%',
    height: 180,
    borderRadius: 8,
    marginBottom: 12,
  },

  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    elevation: 2,
  },

  storeName: {
    fontSize: 18,
    fontFamily: Fonts.medium,
    marginBottom: 6,
    width: '95%',
  },

  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },

  statusBadge: {
    backgroundColor: '#E8F5E9',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  statusText: {
    fontSize: 12,
    color: '#2E7D32',
    fontFamily: Fonts.medium,
  },

  editBtn: {
    backgroundColor: Colors.primary,
    padding: 10,
    borderRadius: 8,
  },

  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewCloseBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  previewImage: {
    width: '100%',
    height: '75%',
  },

  section: {
    backgroundColor: Colors.white,
    padding: 14,
    borderRadius: 12,
    marginBottom: 14,
    elevation: 1,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 6,
  },

  sectionTitle: {
    fontSize: 15,
    fontFamily: Fonts.medium,
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  label: {
    fontSize: 12,
    color: '#777',
    flex: 1,
  },

  value: {
    fontSize: 14,
    fontFamily: Fonts.regular,
    flex: 1,
    textAlign: 'right',
  },
});
