import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Confirm, IconButton, Spinner, Text, toast, Touchable } from '@/design-system/components';
import { Tile } from '@/design-system/tile/Tile';
import { useColors } from '@/design-system/theme';
import { space, TOUCH } from '@/design-system/tokens';
import { useI18n } from '@/i18n';

import { type Draft, useDrafts, useMyDrafts } from '../drafts';
import { useSending } from '../usePublish';

/** Prises gardées sur l'appareil, en attente d'un titre ou de réseau. Rien ne s'affiche s'il n'y en a pas. */
export function DraftList() {
  const { t } = useI18n();
  const drafts = useMyDrafts();
  const drop = useDrafts((s) => s.drop);
  const [doomed, setDoomed] = useState<string | null>(null);
  if (!drafts.length) return null;
  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header">
        {t.record.drafts}
      </Text>
      {drafts.map((draft) => (
        <DraftRow key={draft.id} draft={draft} onDelete={() => setDoomed(draft.id)} />
      ))}
      <Confirm
        visible={doomed !== null}
        title={t.record.draftDeleteTitle}
        text={t.record.draftDeleteText}
        action={t.record.draftDelete}
        onClose={() => setDoomed(null)}
        onConfirm={() => {
          if (doomed) void drop(doomed);
          setDoomed(null);
          toast(t.record.draftDeleted, 'trash');
        }}
      />
    </View>
  );
}

function DraftRow({ draft, onDelete }: { draft: Draft; onDelete: () => void }) {
  const { t, clock, date, spoken, join } = useI18n();
  const colors = useColors();
  const title = draft.form.title.trim() || t.record.draftOf(date(draft.createdAt));
  // En route vers le serveur : ni reprise, ni suppression, qui laisseraient paraître une histoire que l'on croit effacée.
  const sending = useSending(draft.id);
  const state = sending ? t.publish.sending : t.record.draftResume;
  return (
    <View style={styles.row}>
      <Touchable
        label={join(state, title, spoken(draft.durationMs))}
        content={title}
        disabled={sending}
        style={styles.main}
        onPress={() => router.navigate({ pathname: '/publish/[id]', params: { id: draft.id } })}
      >
        <Tile motif={draft.form.theme ?? 'houma'} seed={0} size={60} progress={0} />
        <View style={styles.words}>
          <Text variant="label" content numberOfLines={2}>
            {title}
          </Text>
          <Text variant="small" color={sending ? 'textSoft' : 'accentText'}>
            {state}
          </Text>
          <Text variant="small" color="textFaint">
            {clock(draft.durationMs)}
          </Text>
        </View>
      </Touchable>
      {sending ? (
        <View style={styles.wait}>
          <Spinner color={colors.warm} />
        </View>
      ) : (
        <IconButton
          icon="trash"
          size={20}
          color="textFaint"
          label={join(t.record.draftDelete, title)}
          content={title}
          onPress={onDelete}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: space.xxxl, gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  words: { flex: 1 },
  wait: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
