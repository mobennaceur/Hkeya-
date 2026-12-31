import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BrandPanel } from '@/design-system/brand/Panel';
import { Banner, Header, Screen, Text } from '@/design-system/components';
import { space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import { backend } from '@/services';

interface AuthFrameProps {
  title: string;
  text?: string;
  /** Ce que la démonstration fait autrement sur cet écran. */
  demoNote?: string;
  children: ReactNode;
}

/** Cadre des écrans de compte : la marque, un titre, le formulaire. */
export function AuthFrame({ title, text, demoNote, children }: AuthFrameProps) {
  const { t } = useI18n();
  return (
    <Screen header={<Header close />}>
      <View style={styles.body}>
        <BrandPanel />
        <View style={styles.head}>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          {text ? <Text color="textSoft">{text}</Text> : null}
        </View>
        {children}
        {backend.kind === 'demo' ? <Banner icon="alert">{demoNote ?? t.auth.demoNote}</Banner> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.xl, paddingTop: space.xs },
  head: { gap: space.xs },
});
