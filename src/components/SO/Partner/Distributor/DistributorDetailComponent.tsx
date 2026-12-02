import React from 'react';
import {View, Text, StyleSheet} from 'react-native';

import {Fonts} from '../../../../constants';
import {DistributorDetails} from '../../../../types/baseType';
import {Colors} from '../../../../utils/colors';
import {InfoRow, Section} from '../Store/StoreDetailComponent';

type Props = {
  distributor: DistributorDetails;
  navigation: any;
};

const isEmpty = (v: unknown) =>
  v === undefined || v === null || String(v).trim() === '';

/** A row only when it has a value. */
const Row = ({
  label,
  value,
  lines,
}: {
  label: string;
  value?: any;
  lines?: number;
}) =>
  isEmpty(value) ? null : <InfoRow label={label} value={value} lines={lines} />;

// Distributors are view-only in the app: the office adds and changes them.
const DistributorDetailComponent = ({distributor: d}: Props) => {
  const hasCreatedBy = [d.employee_name, d.reports_to_name, d.designation].some(
    v => !isEmpty(v),
  );

  return (
    <View style={styles.container}>
      {/* ---------- Header Card ---------- */}
      <View style={styles.headerCard}>
        <Text style={styles.distributorName}>{d.distributor_name}</Text>
      </View>

      <Section title="Basic Info" icon="business">
        <Row label="Name" value={d.distributor_name} />
        <Row label="SAP Code" value={d.distributor_sap_code} />
        <Row label="System Code" value={d.distributor_code} />
        <Row label="Status" value={d.status} />
        <Row label="Group" value={d.distributor_group} />
        <Row label="Contact Person" value={d.contact_person} />
        <Row label="Mobile" value={d.mobile} />
        <Row label="Email" value={d.email} />
        <Row label="GST No." value={d.gst_no} />
      </Section>

      {/* -------- Location -------- */}
      <Section title="Location" icon="location-on">
        <Row label="Zone" value={d.zone} />
        <Row label="State" value={d.state} />
        <Row label="City" value={d.city} />
        <Row label="Pin Code" value={d.pin_code} />
        {/* Full address: it wraps in the same right-hand column. */}
        <Row label="Address" value={d.address} lines={0} />
      </Section>

      {/* -------- Created By (empty for most old distributors) -------- */}
      {hasCreatedBy && (
        <Section title="Created By" icon="person">
          <Row label="Name" value={d.employee_name} />
          <Row label="Manager" value={d.reports_to_name} />
          <Row label="Manager's Designation" value={d.designation} />
        </Section>
      )}

      {/* -------- Stores -------- */}
      <Section title="Stores" icon="store">
        <InfoRow label="Stores" value={d.store_count ?? 0} />
      </Section>
    </View>
  );
};

export default DistributorDetailComponent;

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  container: {
    padding: 16,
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

  distributorName: {
    flex: 1,
    fontSize: 18,
    fontFamily: Fonts.medium,
  },
});
