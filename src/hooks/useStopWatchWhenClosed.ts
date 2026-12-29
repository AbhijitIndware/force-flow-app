import {useEffect} from 'react';
import {CheckoutKind, stopWatchIfClosed} from '../utils/checkoutWatch';

type StatusQuery = {
  data?: unknown;
  isError?: boolean;
  isFetching?: boolean;
  fulfilledTimeStamp?: number;
};

/**
 * Stops the phone's watch of `kind` when this screen's status query has
 * really loaded and says the person is not checked in (7.5.0 code check,
 * point 9). Never on a failed, empty or in-flight load (no network): then the
 * watch stays.
 */
export function useStopWatchWhenClosed(
  kind: CheckoutKind,
  query: StatusQuery,
  checkedIn: boolean,
) {
  const {data, isError, isFetching, fulfilledTimeStamp} = query;
  const loaded = !!data && !isError && !isFetching;
  useEffect(() => {
    if (loaded) {
      stopWatchIfClosed(kind, checkedIn, fulfilledTimeStamp);
    }
  }, [kind, loaded, checkedIn, fulfilledTimeStamp]);
}
