// screens/AllOrdersScreen.tsx
import moment from 'moment';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { SafeAreaView, TouchableOpacity, View, Text, ScrollView, FlatList, ActivityIndicator } from 'react-native';
import { ChevronLeft, Clock, Package, ShoppingCart, Users } from 'lucide-react-native';
import { useGetAsmOrderStatusQuery } from '../../../features/base/base-api';
import { SoAppStackParamList } from '../../../types/Navigation';
import { StyleSheet } from 'react-native';
import { AsmOrderStatus } from './AsmDashboardScreen';
import { formatINR } from '../../../utils/utils';
import { asmPeriodLabel, readAsmPeriod, shortDate } from '../../../utils/asmPeriod';
import EmptyState from '../../../components/ui/EmptyState';

type Props = NativeStackScreenProps<SoAppStackParamList, 'AllOrdersScreen'>;

const FILTERS = ['All', 'Pending', 'Approved'] as const;
type Filter = (typeof FILTERS)[number];

export const AllOrdersScreen: React.FC<Props> = ({ route, navigation }) => {
    const { employee } = route.params;
    // Same dates and store type as the dashboard.
    const period = readAsmPeriod(route.params);
    const { date, from_date, to_date, store_type, isRange } = period;
    const [filter, setFilter] = useState<Filter>('All');

    const { data, isLoading, isError } = useGetAsmOrderStatusQuery({
        employee,
        date,
        from_date,
        to_date,
        store_type,
    });
    const orders = data?.message?.data ?? [];
    const filtered =
        filter === 'All' ? orders : orders.filter(o => o.workflow_state === filter);

    const pageTitle = isRange
        ? `Orders · ${asmPeriodLabel(period)}`
        : date === moment().format('YYYY-MM-DD')
            ? "Today's Orders"
            : `Orders · ${date}`;

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.pageHeader}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <ChevronLeft size={16} color={C.text} />
                </TouchableOpacity>
                <View>
                    <Text style={styles.pageTitle}>{pageTitle}</Text>
                    {/* Count of the chip chosen */}
                    <Text style={styles.pageSubtitle}>
                        {' '}
                        {filtered.length} {filtered.length === 1 ? 'order' : 'orders'}
                    </Text>
                </View>
            </View>

            {/* Filter chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                {FILTERS.map(f => (
                    <TouchableOpacity
                        key={f}
                        style={[styles.filterChip, filter === f && styles.filterChipActive]}
                        onPress={() => setFilter(f)}>
                        <Text style={[styles.filterChipText, filter === f && styles.filterChipTextActive]}>
                            {f}
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>

            {/* List */}
            {isLoading ? (
                <ActivityIndicator style={{ marginTop: 32 }} />
            ) : isError ? (
                <Text style={styles.emptyText}>Failed to load orders</Text>
            ) : (
                <FlatList
                    data={filtered}
                    keyExtractor={item => item.order_id}
                    renderItem={({ item, index }) => (
                        <TouchableOpacity
                            onPress={() => navigation.navigate('OrderDetailScreen', { order_id: item.order_id })}>
                            <OrderCard order={item} index={index} navigation={navigation} showDate={isRange} />
                        </TouchableOpacity>
                    )}
                    ListEmptyComponent={<EmptyState message="No orders found" />}
                    contentContainerStyle={{ padding: 16 }}
                />
            )}
        </SafeAreaView>
    );
};

// ─── Orders ───────────────────────────────────────────────────────────────────
interface OrderCardProps {
    order: AsmOrderStatus & { date?: string };
    index: number;
    navigation: any;
    /** The dates differ: show each order's date next to its time. */
    showDate?: boolean;
}

const OrderCard: React.FC<OrderCardProps> = ({ order, index, navigation, showDate }) => {
    const isPending = order.workflow_state === 'Pending';
    const stripeColor = isPending ? C.amber : C.green;

    return (
        <TouchableOpacity
            onPress={() => navigation.navigate('OrderDetailScreen', { order_id: order.order_id })}
            style={[styles.orderCard, index > 0 && { marginTop: 10 }]}>

            {/* Status stripe */}
            <View style={[styles.orderStripe, { backgroundColor: stripeColor }]} />

            <View style={{ flex: 1 }}>
                {/* Top row: order ID + status badge */}
                <View style={styles.orderTop}>
                    <View style={styles.orderIdRow}>
                        <Package size={12} color={C.accent} strokeWidth={2} />
                        <Text style={styles.orderId}>{order.order_id}</Text>
                    </View>
                    <View style={[
                        styles.statusTag,
                        {
                            backgroundColor: isPending ? C.amberSoft : C.greenSoft,
                            borderColor: isPending ? `${C.amber}40` : `${C.green}40`,
                        },
                    ]}>
                        <Text style={[
                            styles.statusTagText,
                            { color: isPending ? C.amber : C.green },
                        ]}>
                            {order.workflow_state}
                        </Text>
                    </View>
                </View>

                {/* Store name */}
                <Text style={styles.orderStore}>{order.store}</Text>

                {/* Meta row */}
                <View style={styles.orderMeta}>
                    <View style={styles.orderMetaItem}>
                        <Clock size={11} color={C.textMuted} strokeWidth={2} />
                        <Text style={styles.orderMetaText}>
                            {showDate && order.date ? `${shortDate(order.date)}, ` : ''}
                            {order.time}
                        </Text>
                    </View>
                    <View style={styles.orderMetaItem}>
                        <Users size={11} color={C.textMuted} strokeWidth={2} />
                        <Text style={styles.orderMetaText}>{order.salesperson}</Text>
                    </View>
                    <View style={styles.orderMetaItem}>
                        <ShoppingCart size={11} color={C.textMuted} strokeWidth={2} />
                        <Text style={styles.orderMetaText}>{order.items} items</Text>
                    </View>
                </View>

                {/* Footer: value + payment badge */}
                <View style={styles.orderFooter}>
                    <Text style={styles.orderValue}>{formatINR(order.order_value)}</Text>
                    {/* {order.payment ? (
                        <View style={styles.creditTag}>
                            <Text style={styles.creditTagText}>{order.payment}</Text>
                        </View>
                    ) : null} */}
                </View>
            </View>
        </TouchableOpacity>
    );
};


const C = {
    // use your existing color constants — adjust to match your theme
    text: '#1A1A2E',
    textMuted: '#6B7280',
    accent: '#534AB7',
    background: '#F5F5F7',
    card: '#FFFFFF',
    border: '#E5E7EB',
    accentSoft: 'rgba(83,74,183,0.08)',
    accentBorder: 'rgba(83,74,183,0.25)',
    bg: '#F0F2F6',
    surface: '#FFFFFF',
    cardAlt: '#FFFAE4',
    green: '#0AB72A',
    greenSoft: '#E7F8EA',
    amber: '#FF7B00',
    amberSoft: '#FFE9D4',
    red: '#D31010',
    redSoft: '#FBE8E8',
    purple: '#367CFF',
    purpleSoft: '#E3ECFF',
    yellow: '#FFB302',
    yellowSoft: '#FFFAE4',
    textSub: '#4F4F4F',
    shadow: 'rgba(0,0,0,0.06)',
};


const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: C.background,
    },

    // ─── Header ───────────────────────────────────────────────────────────────
    pageHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 14,
        backgroundColor: C.card,
        borderBottomWidth: 0.5,
        borderBottomColor: C.border,
    },
    backBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        borderWidth: 0.5,
        borderColor: C.border,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: C.card,
    },
    pageTitle: {
        fontSize: 15,
        fontWeight: '500',
        color: C.text,
    },
    pageSubtitle: {
        fontSize: 12,
        color: C.textMuted,
        marginTop: 1,
    },

    // ─── Filter row ───────────────────────────────────────────────────────────
    filterRow: {
        flexGrow: 0,
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: C.card,
        borderBottomWidth: 0.5,
        borderBottomColor: C.border,
    },
    filterChip: {
        paddingHorizontal: 14,
        paddingVertical: 5,
        borderRadius: 20,
        borderWidth: 0.5,
        borderColor: C.border,
        marginRight: 8,

        height: 28,
        backgroundColor: 'transparent',
    },
    filterChipActive: {
        backgroundColor: C.accentSoft,
        borderColor: C.accentBorder,
    },
    filterChipText: {
        fontSize: 12,
        color: C.textMuted,
    },
    filterChipTextActive: {
        color: C.accent,
        fontWeight: '500',
    },

    // ─── Empty / error states ─────────────────────────────────────────────────
    emptyText: {
        textAlign: 'center',
        marginTop: 48,
        fontSize: 14,
        color: C.textMuted,
    },

    // Orders
    orderCard: {
        backgroundColor: C.card,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: C.border,
        flexDirection: 'row',
        overflow: 'hidden',
        paddingRight: 14,
        paddingVertical: 14,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
    },
    orderStripe: {
        width: 4,
        backgroundColor: C.accent,
        borderRadius: 2,
        marginRight: 12,
    },
    orderTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 5,
    },
    orderIdRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    orderId: {
        color: C.amber,
        fontSize: 10,
        fontWeight: '600',
        letterSpacing: 0.3,
    },
    statusTag: {
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderWidth: 1,
    },
    statusTagText: { fontSize: 9, fontWeight: '700' },
    orderStore: { color: C.text, fontSize: 13, fontWeight: '700', marginBottom: 8 },
    orderMeta: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 10,
        flexWrap: 'wrap',
    },
    orderMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    orderMetaText: { color: C.textMuted, fontSize: 10 },
    orderFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: C.border,
        paddingTop: 10,
    },
    orderValue: { color: C.text, fontSize: 16, fontWeight: '800' },
    creditTag: {
        backgroundColor: C.purpleSoft,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderWidth: 1,
        borderColor: `${C.purple}30`,
    },
    creditTagText: { color: C.purple, fontSize: 10, fontWeight: '700' },
});