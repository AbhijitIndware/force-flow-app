import {useCallback, useRef} from 'react';
import {useFocusEffect} from '@react-navigation/native';

/**
 * Reloads a query each time the screen comes back into view (not on the
 * first view: the query has just loaded then). RTK's refetchOnFocus only
 * follows the app coming to the front, not moving between screens.
 */
export function useRefetchOnScreenFocus(refetch: () => unknown) {
  const seen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seen.current) {
        try {
          refetch();
        } catch {
          // Not started yet: nothing to reload.
        }
      }
      seen.current = true;
    }, [refetch]),
  );
}
