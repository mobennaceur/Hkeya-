import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Header, Screen, Text } from '@/design-system/components';
import { BlankDoor } from '@/design-system/door/Door';
import { space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import { backend } from '@/services';

interface AuthFrameProps {
  title: string;
  /** Pourquoi on arrive ici, quand c'est une action qui a demandé un compte. */
  why?: string;
  text?: string;
  /** Ce que la démonstration fait autrement sur cet écran. */
  demoNote?: string;
  children: ReactNode;
}

export function AuthFrame({ title, why, text, demoNote, children }: AuthFrameProps) {
  const { t } = useI18n();
  return (
    <Screen header={<Header close />}>
      <View style={styles.body}>
        <View style={styles.head}>
          <BlankDoor size={84} />
          <View style={styles.titles}>
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
            {why ? <Text color="textSoft">{why}</Text> : null}
          </View>
        </View>
        {text ? <Text color="textSoft">{text}</Text> : null}
        {children}
        {backend.kind === 'demo' ? <Banner>{demoNote ?? t.auth.demoNote}</Banner> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.xl, paddingTop: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  titles: { flex: 1, gap: space.xs },
});
