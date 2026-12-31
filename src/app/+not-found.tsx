import { router } from 'expo-router';

import { Button, EmptyState, Header, Screen } from '@/design-system/components';
import { useI18n } from '@/i18n';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Screen header={<Header close onBack={() => router.replace('/')} />}>
      <EmptyState title={t.errors.notFoundTitle} text={t.errors.notFoundPage}>
        <Button title={t.errors.goHome} onPress={() => router.replace('/')} />
      </EmptyState>
    </Screen>
  );
}
