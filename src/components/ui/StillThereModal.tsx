import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {
  StillThereQuestion,
  answerStillThere,
  onStillThereQuestion,
  openStillThereQuestions,
} from '../../utils/checkoutWatch';

/**
 * The "Still at <place>?" popup (app 7.5.0), shown while the app is open when
 * the phone's auto check-out thinks the user has left the store or activity
 * place. The same question is also a notification with the same two buttons;
 * whichever is answered first wins, and walking back inside takes it away.
 */
export const StillThereModal: React.FC = () => {
  const [question, setQuestion] = useState<StillThereQuestion | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const open = await openStillThereQuestions();
    setQuestion(open[0] ?? null);
  }, []);

  useEffect(() => {
    refresh();
    const unsubscribe = onStillThereQuestion(q => {
      if (q.open) {
        setQuestion(q);
      } else {
        setQuestion(cur =>
          cur && cur.kind === q.kind && cur.id === q.id ? null : cur,
        );
        // Another one may still be waiting.
        refresh();
      }
    });
    const appState = AppState.addEventListener('change', s => {
      if (s === 'active') {
        refresh();
      }
    });
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, [refresh]);

  if (!question) {
    return null;
  }

  const place =
    question.label ||
    (question.kind === 'activity' ? 'the activity place' : 'the store');

  const answer = async (stillHere: boolean) => {
    setBusy(true);
    const result = await answerStillThere(question, stillHere);
    setBusy(false);
    if (result === 'failed') {
      // Never closed without a word: the question stays for another try.
      Toast.show({
        type: 'error',
        text1: 'Your answer was not saved. Please tap it again.',
      });
      return;
    }
    setQuestion(null);
    Toast.show(
      result === 'gone'
        ? {type: 'info', text1: 'This question is already closed.'}
        : stillHere
        ? {type: 'success', text1: 'You stay checked in.'}
        : {type: 'success', text1: `Checking you out from ${place}.`},
    );
    refresh();
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => {}}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="location" size={26} color="#B45309" />
          </View>
          <Text style={styles.title}>Still at {place}?</Text>
          <Text style={styles.text}>
            You seem to have left. If you don't answer in{' '}
            {question.answerMinutes} minutes, you will be checked out.
          </Text>
          {busy ? (
            <ActivityIndicator style={styles.busy} color="#4f46e5" />
          ) : (
            <View style={styles.buttons}>
              <TouchableOpacity
                style={[styles.button, styles.stay]}
                onPress={() => answer(true)}
                activeOpacity={0.85}>
                <Text style={styles.stayText}>I'm still here</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.leave]}
                onPress={() => answer(false)}
                activeOpacity={0.85}>
                <Text style={styles.leaveText}>Check out now</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  text: {
    fontSize: 14,
    color: '#4b5563',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  busy: {marginTop: 20},
  buttons: {flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch'},
  button: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  stay: {backgroundColor: '#4f46e5'},
  stayText: {color: '#fff', fontWeight: '700', fontSize: 14},
  leave: {borderWidth: 1.5, borderColor: '#ef4444'},
  leaveText: {color: '#ef4444', fontWeight: '700', fontSize: 14},
});
