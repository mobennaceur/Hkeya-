import { View } from 'react-native';

import { useI18n } from '@/i18n';

import { space } from '../tokens';

import { Button } from './Button';
import { Sheet } from './Sheet';
import { Text } from './Text';

interface ConfirmBodyProps {
  text: string;
  /** Le verbe exact de l'action, jamais « OK ». */
  action: string;
  cancel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Contenu d'une confirmation, à poser dans une feuille déjà ouverte. */
export function ConfirmBody({ text, action, cancel, loading, onConfirm, onClose }: ConfirmBodyProps) {
  const { t } = useI18n();
  return (
    <>
      <Text color="textSoft">{text}</Text>
      <View style={{ gap: space.sm, paddingTop: space.sm }}>
        <Button wide kind="danger" title={action} loading={loading} onPress={onConfirm} />
        <Button wide kind="quiet" title={cancel ?? t.actions.cancel} onPress={onClose} />
      </View>
    </>
  );
}

/** Demande un accord avant ce qui ne se rattrape pas. */
export function Confirm({ visible, title, ...body }: ConfirmBodyProps & { visible: boolean; title: string }) {
  return (
    <Sheet visible={visible} title={title} onClose={body.onClose}>
      <ConfirmBody {...body} />
    </Sheet>
  );
}
