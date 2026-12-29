import {DistributorApprovalStatus} from '../types/baseType';

// A new Sub Stockist added by a field login waits for the RSM of its zone
// (7.5.0, as for stores). Without approval_status (server setting off, or a
// distributor from before) it is Approved. Edited: an approved one changed by
// a field login; it stays usable while the RSM checks the change.

export const getDistributorApprovalStatus = (d?: {
  approval_status?: string | null;
} | null): DistributorApprovalStatus => {
  const s = d?.approval_status;
  return s === 'Pending' || s === 'Rejected' || s === 'Edited' ? s : 'Approved';
};

/** Labels from the 28 Dec 2026 note: orange while waiting, red when rejected. */
export const DISTRIBUTOR_BADGE: Record<
  Exclude<DistributorApprovalStatus, 'Approved'>,
  {label: string; fg: string; bg: string; border: string}
> = {
  Pending: {
    label: 'Waiting for RSM approval',
    fg: '#B45309',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  Edited: {
    label: 'RSM is checking your change',
    fg: '#B45309',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  Rejected: {
    label: 'Rejected',
    fg: '#B91C1C',
    bg: '#FEF2F2',
    border: '#FECACA',
  },
};

/** "Rejected: <reason>", or the plain label. */
export const distributorBadgeText = (d?: {
  approval_status?: string | null;
  rejection_reason?: string | null;
} | null) => {
  const status = getDistributorApprovalStatus(d);
  if (status === 'Approved') {
    return '';
  }
  const reason = d?.rejection_reason?.trim();
  return status === 'Rejected' && reason
    ? `Rejected: ${reason}`
    : DISTRIBUTOR_BADGE[status].label;
};
