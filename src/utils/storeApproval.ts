import {StoreApprovalStatus} from '../types/baseType';

// New stores wait for the RSM of their zone. A store without approval_status
// (server setting off, or a store from before) is treated as Approved.
// Edited: an approved store changed by a field login; it stays usable while
// the RSM checks the change.

export const getApprovalStatus = (store?: {
  approval_status?: string | null;
} | null): StoreApprovalStatus => {
  const s = store?.approval_status;
  return s === 'Pending' || s === 'Rejected' || s === 'Edited' ? s : 'Approved';
};

/** False while a new store waits for the RSM, or after a reject. */
export const isStoreUsable = (store?: {approval_status?: string | null} | null) => {
  const status = getApprovalStatus(store);
  return status === 'Approved' || status === 'Edited';
};

export const APPROVAL_BADGE: Record<
  Exclude<StoreApprovalStatus, 'Approved'>,
  {label: string; fg: string; bg: string; border: string}
> = {
  Pending: {
    label: 'Waiting for RSM approval',
    fg: '#B45309',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  Edited: {
    label: 'Edited - RSM to check',
    fg: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#BFDBFE',
  },
  Rejected: {
    label: 'Rejected by RSM',
    fg: '#B91C1C',
    bg: '#FEF2F2',
    border: '#FECACA',
  },
};

/** Why a store can't be picked, for a dropdown's sub-label or a toast. */
export const notUsableReason = (store?: {approval_status?: string | null} | null) => {
  if (isStoreUsable(store)) return undefined;
  return APPROVAL_BADGE[getApprovalStatus(store) as 'Pending' | 'Rejected'].label;
};
