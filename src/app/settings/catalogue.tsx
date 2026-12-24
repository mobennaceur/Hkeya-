import { type ReactNode, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Chip, Confirm, EmptyState, Header, IconButton, ListSkeleton, Options, Plate, Row, Screen, Scrubber, Section, SelectField, SwitchRow, Text, TextField, toast } from '@/design-system/components'; // prettier-ignore
import { Mark, Wordmark } from '@/design-system/brand/Logo';
import { BlankDoor, Door } from '@/design-system/door/Door';
import { Icon } from '@/design-system/icons/Icon';
import { type IconName, icons } from '@/design-system/icons/paths';
import { palette } from '@/design-system/palette';
import { makeStyles, useColors } from '@/design-system/theme';
import { PaintingTile, Tile } from '@/design-system/tile/Tile';
import { radius, space, type, type TypeName } from '@/design-system/tokens';
import { LOCALES, useI18n } from '@/i18n';
import { LANGS, THEMES } from '@/lib/domain';

const CHARTER = ['blue', 'deep', 'offWhite', 'sand', 'terracotta', 'olive', 'ink'] as const;

/** Catalogue vivant : ce que l'on voit ici est le code de l'application, pas une image. Les noms techniques sont ceux des jetons. */
export default function Catalogue() {
  const { t } = useI18n();
  const styles = useStyles();
  const colors = useColors();
  const [value, setValue] = useState('');
  const [on, setOn] = useState(true);
  const [picked, setPicked] = useState<string>('tn');
  const [progress, setProgress] = useState(40);
  const [asking, setAsking] = useState(false);

  return (
    <Screen header={<Header title={t.settings.designSystem} />}>
      <View style={styles.page}>
        <Group title="brand">
          <View style={styles.wrap}>
            <Mark size={72} />
            <Wordmark height={44} />
          </View>
        </Group>

        <Group title="palette">
          <View style={styles.wrap}>
            {CHARTER.map((name) => (
              <View key={name} style={styles.swatch}>
                <View style={[styles.color, { backgroundColor: palette[name] }]} />
                <Text variant="tab" align="center">
                  {name}
                </Text>
                <Text variant="tab" color="textFaint" align="center">
                  {palette[name]}
                </Text>
              </View>
            ))}
          </View>
        </Group>

        <Group title="type">
          {(Object.keys(type) as TypeName[]).map((name) => (
            <View key={name}>
              <Text variant="tab" color="textFaint">
                {name}
              </Text>
              <Text variant={name}>{t.brand.tagline}</Text>
            </View>
          ))}
        </Group>

        <Group title="Tile, PaintingTile">
          <View style={styles.wrap}>
            {THEMES.map((theme) =>
              [0, 1, 2].map((glaze) => (
                <Tile key={`${theme}${glaze}`} motif={theme} seed={glaze + glaze * 3} size={72} />
              )),
            )}
          </View>
          <View style={styles.wrap}>
            <PaintingTile motif="khrafa" seed={0} size={148} progress={progress / 100} />
          </View>
          <Scrubber
            value={progress}
            max={100}
            step={10}
            label={t.player.position}
            valueText={String(Math.round(progress))}
            onSeek={setProgress}
          />
        </Group>

        <Group title="Door, BlankDoor">
          <View style={styles.wrap}>
            {Array.from({ length: 11 }, (_, i) => (
              <Door key={i} seed={i * 9} size={64} />
            ))}
            <BlankDoor size={64} />
          </View>
        </Group>

        <Group title="Plate">
          <View style={styles.wrap}>
            <Plate>{t.regions.sousse}</Plate>
            <Plate second={LOCALES.fr.messages.regions.tunis}>{LOCALES.ar.messages.regions.tunis}</Plate>
          </View>
        </Group>

        <Group title="Button">
          <View style={styles.wrap}>
            <Button title={t.story.play} icon="play" onPress={() => toast(t.story.play, 'play')} />
            <Button kind="secondary" title={t.story.readText} icon="text" onPress={() => toast(t.story.readText)} />
            <Button kind="warm" title={t.home.answer} icon="mic" onPress={() => toast(t.home.answer, 'mic')} />
            <Button kind="quiet" title={t.actions.seeMore} onPress={() => toast(t.actions.seeMore)} />
            <Button kind="danger" title={t.story.deleteConfirm} onPress={() => setAsking(true)} />
            <WaitingButton />
            {/* Éteint tant que le champ de cette page est vide, comme dans un formulaire. */}
            <Button
              compact
              disabled={!value.trim()}
              title={t.actions.save}
              onPress={() => toast(value.trim(), 'check')}
            />
          </View>
        </Group>

        <Group title="Icon, IconButton">
          <View style={styles.wrap}>
            {(Object.keys(icons) as IconName[]).map((name) => (
              <Icon key={name} name={name} color={colors.text} />
            ))}
          </View>
          <View style={styles.wrap}>
            <IconButton filled dot icon="bell" label={t.inbox.open} onPress={() => toast(t.inbox.title, 'bell')} />
            <IconButton filled icon="share" label={t.story.share} onPress={() => toast(t.story.share, 'share')} />
          </View>
        </Group>

        <Group title="Chip, SelectField, Options">
          <View style={styles.wrap}>
            <Chip title={t.explore.theme} icon="down" onPress={() => setOn(!on)} />
            <Chip title={t.langs.tn} selected={on} onPress={() => setOn(!on)} />
          </View>
          <SelectField
            label={t.publish.langLabel}
            selected={picked}
            onSelect={setPicked}
            options={LANGS.map((code) => ({ value: code, title: t.langs[code] }))}
          />
          <Options
            label={t.publish.langLabel}
            selected={picked}
            onSelect={setPicked}
            options={LANGS.map((code) => ({ value: code, title: t.langs[code] }))}
          />
        </Group>

        <Group title="TextField">
          <TextField label={t.publish.titleLabel} hint={t.publish.titleHint} value={value} onChangeText={setValue} />
          <TextField label={t.auth.email} value="nom@" error={t.fields.email} editable={false} />
        </Group>

        <Group title="Row, SwitchRow">
          <Row title={t.settings.language} value={t.langs.fr} />
          <SwitchRow title={t.player.autoNext} value={on} onChange={setOn} />
        </Group>

        <Group title="Banner, EmptyState, ListSkeleton, Confirm">
          <Banner icon="offline">{t.errors.offlineBanner}</Banner>
          <EmptyState
            title={t.wall.emptyTitle}
            text={t.wall.emptyText}
            picture={<Tile motif="houma" seed={1} size={96} progress={0} />}
          />
          <ListSkeleton rows={2} />
        </Group>
      </View>
      <Confirm
        visible={asking}
        title={t.story.deleteTitle}
        text={t.story.deleteText}
        action={t.story.deleteConfirm}
        onClose={() => setAsking(false)}
        onConfirm={() => setAsking(false)}
      />
    </Screen>
  );
}

/** L'état « occupé » se montre en appuyant : deux secondes, puis la commande revient. */
function WaitingButton() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setBusy(false), 2000);
    return () => clearTimeout(timer);
  }, [busy]);
  return (
    <Button compact loading={busy} title={busy ? t.publish.sending : t.actions.retry} onPress={() => setBusy(true)} />
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <Section title={title}>
      <View style={styles.group}>{children}</View>
    </Section>
  );
}

const useStyles = makeStyles((c) => ({
  page: { gap: space.huge, paddingTop: space.md },
  group: { gap: space.lg, paddingTop: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, alignItems: 'center' },
  swatch: { width: 72, gap: space.xxs },
  color: { height: 56, borderRadius: radius.tile, borderWidth: 1, borderColor: c.line },
}));
