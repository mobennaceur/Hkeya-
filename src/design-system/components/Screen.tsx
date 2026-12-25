import { router } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { type ComponentProps, type ReactNode, type Ref, use } from 'react';
import { KeyboardAvoidingView, ScrollView, type ScrollViewInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';

import { makeStyles } from '../theme';
import { MAX_WIDTH, space } from '../tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';

/** Retour, avec l'accueil en secours quand l'écran a été ouvert par un lien. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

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
  /** Élément collé au bord inférieur, sans marge : le lecteur replié. */
  dock?: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
  /** Écran sans marge latérale : le contenu gère ses bords. */
  bleed?: boolean;
  /** `false` quand le contenu défile lui-même : la liste va alors jusqu'au bord et porte sa propre marge de fin. */
  scroll?: boolean;
  refreshControl?: ComponentProps<typeof ScrollView>['refreshControl'];
}

/** Cadre commun à tous les écrans : zones sûres, largeur de lecture, clavier. */
export function Screen({
  header,
  children,
  footer,
  dock,
  scrollRef,
  bleed,
  scroll = true,
  refreshControl,
}: ScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  // Au-dessus des onglets, l'écran ne touche pas le bord du téléphone : c'est la barre qui respecte la zone sûre.
  const onTabs = use(BottomTabBarHeightContext) !== undefined;
  const padBottom = (footer || onTabs ? 0 : insets.bottom) + space.xxl;
  const body = <View style={[styles.column, !bleed && styles.gutter, !scroll && styles.fill]}>{children}</View>;
  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingTop: insets.top }]} behavior="padding">
      {header ? <View style={styles.column}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          contentContainerStyle={{ paddingBottom: padBottom, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={refreshControl}
        >
          {body}
        </ScrollView>
      ) : (
        <View style={styles.fill}>{body}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>{footer}</View> : null}
      {dock}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  gutter: { paddingHorizontal: space.xl },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs },
  headerTitle: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  footer: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: c.line,
    backgroundColor: c.background,
  },
}));
