import { StyleSheet, View } from 'react-native';

import { Text, toast, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import type { IconName } from '@/design-system/icons/paths';
import { useColors } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { withAccount } from '@/features/auth/gate';
import { useSavedIds, useSetSaved, useSetThanked, useThankedIds } from '@/features/library/progress';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

import { shareStory } from '../share';

/** Garder, remercier, partager. On ne se remercie pas soi-même, et une histoire privée ne se partage pas. */
export function StoryActions({ story, mine }: { story: Story; mine: boolean }) {
  const i18n = useI18n();
  const { t } = i18n;
  const saved = useSavedIds().includes(story.id);
  const thanked = useThankedIds().includes(story.id);
  const setSaved = useSetSaved();
  const setThanked = useSetThanked();
  return (
    <View style={styles.row}>
      <Action
        icon={saved ? 'saveActive' : 'save'}
        title={saved ? t.story.saved : t.story.save}
        on={saved}
        onPress={() =>
          withAccount('save', (resumed) =>
            setSaved.mutate(
              { id: story.id, on: !saved },
              { onSuccess: () => resumed && toast(t.story.saved, 'saveActive') },
            ),
          )
        }
      />
      {mine ? null : (
        <Action
          icon={thanked ? 'thanksActive' : 'thanks'}
          title={thanked ? t.story.thanked : t.story.thank}
          on={thanked}
          onPress={() =>
            withAccount('thank', (resumed) =>
              setThanked.mutate(
                { id: story.id, on: !thanked },
                { onSuccess: () => resumed && toast(t.story.thanked, 'thanksActive') },
              ),
            )
          }
        />
      )}
      {story.visibility === 'public' ? (
        <Action icon="share" title={t.story.share} onPress={() => void shareStory(story, i18n)} />
      ) : null}
    </View>
  );
}

function Action({ icon, title, on, onPress }: { icon: IconName; title: string; on?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Touchable
      label={title}
      accessibilityState={on === undefined ? undefined : { selected: on }}
      feedback="press"
      onPress={onPress}
      style={styles.action}
    >
      <Icon name={icon} color={on ? colors.warmText : colors.text} />
      <Text variant="small" color={on ? 'warmText' : 'textSoft'} align="center">
        {title}
      </Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xxl },
  action: { minWidth: 64, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: space.xs },
});
