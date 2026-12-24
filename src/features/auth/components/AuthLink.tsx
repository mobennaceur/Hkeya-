import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { Button, ErrorState, Header, ListSkeleton, Screen, toast } from '@/design-system/components';
import { resumeHeld } from '@/features/auth/gate';
import { useLeaveAuth } from '@/features/auth/useLeaveAuth';
import { useI18n } from '@/i18n';
import { backend } from '@/services';

/** Arrivée depuis un lien reçu par e-mail : confirmation d'adresse ou nouveau mot de passe. */
export function AuthLink({ path }: { path: 'auth/callback' | 'auth/recovery' }) {
  const { t } = useI18n();
  const params = useLocalSearchParams<Record<string, string>>();
  const link = Linking.createURL(path, { queryParams: params });
  // Un code ne sert qu'une fois : ni nouvel essai, ni relecture au retour sur l'écran.
  const result = useQuery({
    queryKey: ['auth', 'link', link],
    queryFn: () => backend.auth.acceptLink(link),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
  });

  // Adresse confirmée : retour à la page d'où l'on était parti, et l'action demandée se fait toute seule.
  const leave = useLeaveAuth();
  const confirmed = result.data === 'confirmed';
  const arrive = useEffectEvent(() => {
    leave();
    if (!resumeHeld()) toast(t.inbox.welcome, 'check');
  });
  useEffect(() => {
    if (confirmed) arrive();
  }, [confirmed]);

  if (result.data === 'recovery') return <Redirect href="/auth/new-password" />;
  if (result.isPending || confirmed) {
    return (
      <Screen header={<Header close onBack={() => router.replace('/')} />}>
        <ListSkeleton rows={2} />
      </Screen>
    );
  }
  return (
    <Screen header={<Header close onBack={() => router.replace('/')} />}>
      <ErrorState error={result.error} />
      <Button wide kind="secondary" title={t.auth.resetTitle} onPress={() => router.replace('/auth/forgot')} />
    </Screen>
  );
}
