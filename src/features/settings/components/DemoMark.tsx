import { Text } from '@/design-system/components';
import { useI18n } from '@/i18n';
import { isDemo } from '@/services';

/** Mention discrète, absente dès que l'application parle à un serveur. */
export function DemoMark() {
  const { t } = useI18n();
  if (!isDemo) return null;
  return (
    <Text variant="small" color="textFaint" numberOfLines={1}>
      {t.demo.badge}
    </Text>
  );
}
