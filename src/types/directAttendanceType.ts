import type {CheckoutPhoneFields} from './baseType';
// Direct attendance (attendence.direct_attendance): a check-in / check-out of
// its own, with location, selfie and remarks. The server decides who gets it
// (`allowed`, RSM for now); the app does not check the designation.

import moment from 'moment';

export interface DirectAttendanceLog {
  name: string;
  status?: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  remarks?: string | null;
  checkin_selfie?: string | null;
  attendance?: string | null;
  auto_checked_out?: 0 | 1;
  duplicate?: boolean;
}

export interface DirectAttendanceStatus {
  allowed?: boolean;
  date?: string;
  can_check_in?: boolean;
  can_check_out?: boolean;
  already_marked?: boolean;
  message?: string;
  attendance_status?: string;
  log?: DirectAttendanceLog | null;
}

export interface RGetDirectAttendanceStatus {
  message: {
    success?: boolean;
    message?: string;
    data?: DirectAttendanceStatus;
  };
}

export interface DirectAttendanceImage {
  mime: string;
  data: string;
}

export interface IDirectCheckIn {
  current_location: string;
  image: DirectAttendanceImage;
  remarks: string;
}

export type IDirectCheckOut = CheckoutPhoneFields & {
  image?: DirectAttendanceImage;
  remarks?: string;
};

export interface RDirectAttendanceAction {
  message: {
    success?: boolean;
    message?: string;
    data?: DirectAttendanceLog;
  };
}

/** "2026-12-02 10:05:12.000000" → "10:05 AM". */
export const formatAttendanceTime = (value?: string | null) =>
  value ? moment(value, 'YYYY-MM-DD HH:mm:ss').format('hh:mm A') : '';
