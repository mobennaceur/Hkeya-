import { router } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { type ComponentProps, type ReactNode, use } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';

import { makeStyles } from '../theme';
import { MAX_WIDTH, space, TAB_BAR } from '../tokens';

import { IconButton } from './IconButton';
import { dismissOnDrag, useFieldInView } from './keyboard';
import { Text } from './Text';

/** Retour, avec l'accueil en secours quand l'écran a été ouvert par un lien. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Air laissé sous la barre flottante : celui du téléphone, un peu réduit, ou le nôtre. */
export const barBottom = (inset: number) => Math.max(inset - space.md, TAB_BAR.bottom);

/** Hauteur que la barre flottante occupe en bas d'un écran à onglets. Zéro ailleurs. */
export function useTabSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return use(BottomTabBarHeightContext) === undefined ? 0 : TAB_BAR.height + barBottom(bottom);
}

interface HeaderProps {
  title?: string;
  /** Croix pour un écran posé par-dessus, chevron pour un écran suivant. */
  close?: boolean;
  onBack?: () => void;
  actions?: ReactNode;
}

export function Header({ title, close, onBack = goBack, actions }: HeaderProps) {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={styles.header}>
      <IconButton icon={close ? 'close' : 'back'} label={close ? t.actions.close : t.actions.back} onPress={onBack} />
      <View style={styles.headerTitle}>
        {title ? (
          <Text variant="item" accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
        ) : null}
      </View>
      <View style={styles.headerActions}>{actions}</View>
    </View>
  );
}

interface ScreenProps {
  header?: ReactNode;
  children: ReactNode;
  /** Barre d'action posée en bas, toujours visible. */
  footer?: ReactNode;
  /** Écran sans marge latérale : le contenu gère ses bords. */
  bleed?: boolean;
  /** Une image monte jusqu'en haut du téléphone, sous l'heure et la batterie. */
  under?: boolean;
  /** `false` quand le contenu défile lui-même : la liste va alors jusqu'au bord et porte sa propre marge de fin. */
  scroll?: boolean;
  refreshControl?: ComponentProps<typeof ScrollView>['refreshControl'];
}

/** Cadre commun à tous les écrans : zones sûres, largeur de lecture, clavier. */
export function Screen({ header, children, footer, bleed, under, scroll = true, refreshControl }: ScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const tabs = useTabSpace();
  const { page, onContentSizeChange } = useFieldInView();
  const padBottom = (footer ? 0 : tabs || insets.bottom) + space.xxl;
  const body = <View style={[styles.column, !bleed && styles.gutter, !scroll && styles.fill]}>{children}</View>;
  return (
    <KeyboardAvoidingView style={[styles.screen, !under && { paddingTop: insets.top }]} behavior="padding">
      {header ? <View style={styles.column}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          ref={page}
          onContentSizeChange={onContentSizeChange}
          style={styles.fill}
          contentContainerStyle={{ paddingBottom: padBottom, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={dismissOnDrag}
          refreshControl={refreshControl}
        >
          {body}
        </ScrollView>
      ) : (
        <View style={styles.fill}>{body}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  gutter: { paddingHorizontal: space.xl },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs + 2 },
  headerTitle: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  footer: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    backgroundColor: c.background,
  },
}));
