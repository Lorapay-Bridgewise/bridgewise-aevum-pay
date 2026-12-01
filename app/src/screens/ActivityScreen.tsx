import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEngine } from '../app/engine';
import type { RootStack } from '../app/navigation';
import { fetchHistory } from '../payments/engine';
import { useApp } from '../state/store';
import { makeFeed } from '../ui/feed';
import { Icon } from '../ui/icons';
import { Button, Notice, Screen, TopBar } from '../ui/kit';
import { colors, type } from '../ui/theme';
import { IncomingRow, PaymentRow } from './HomeScreen';

type Props = NativeStackScreenProps<RootStack, 'Activity'>;

/**
 * Every payment, in and out. Opening it fetches the newest page, and "Show older payments"
 * pages back. Without signal both go through nearby phones, as signed pages from the agent.
 */
export function ActivityScreen({ navigation }: Props) {
  const engine = useEngine();
  const { payments, incoming, online, historyMore, historyVia } = useApp();
  const hidden = useApp(s => !!s.settings.hideAmounts);
  const feed = makeFeed(payments, incoming);
  const [loading, setLoading] = useState<'first' | 'older' | null>('first');
  const [failed, setFailed] = useState(false);

  async function load(older: boolean) {
    setLoading(older ? 'older' : 'first');
    setFailed(false);
    const r = await fetchHistory(engine.deps, { older }).catch(() => null);
    setFailed(r === null);
    setLoading(null);
  }

  useEffect(() => {
    void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen
      gap={8}
      onRefresh={async () => {
        await engine.refresh();
        await load(false);
      }}
      header={
        <TopBar
          title="All payments"
          onBack={() => navigation.goBack()}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'}
              onPress={() => useApp.getState().setSettings({ hideAmounts: !hidden })}
              hitSlop={8}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={hidden ? 'eye' : 'eyeOff'} size={20} />
            </Pressable>
          }
        />
      }>
      {loading === 'first' ? (
        <Text style={type.small}>{online ? 'Getting your payments' : 'Getting your payments through nearby phones'}</Text>
      ) : !online && historyVia === 'mesh' && !failed ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="noSignal" size={16} color={colors.muted} />
          <Text style={type.small}>No signal. Fetched through a nearby phone.</Text>
        </View>
      ) : null}
      {failed && loading === null ? (
        <Notice text={online ? 'Could not get your payments. Pull down to try again.' : 'No nearby phone could fetch your payments yet. Showing what this phone knows.'} />
      ) : null}

      {feed.length === 0 && loading === null ? <Text style={type.small}>No payments yet.</Text> : null}
      {feed.map(f =>
        f.out ? (
          <PaymentRow key={f.key} p={f.out} onPress={() => navigation.navigate('Payment', { id: f.out!.id })} />
        ) : (
          <IncomingRow key={f.key} i={f.in!} name={f.in!.fromName} explorer={engine.deps.cfg.explorerUrl} />
        ),
      )}

      {historyMore ? (
        <Button label="Show older payments" kind="secondary" busy={loading === 'older'} onPress={() => load(true)} testID="older" />
      ) : null}
    </Screen>
  );
}
