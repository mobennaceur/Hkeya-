import { useState } from 'react';

import { Button, Options, Text, TextField, toast } from '@/design-system/components';
import { useReport } from '@/features/safety/queries';
import { useI18n } from '@/i18n';
import { REPORT_REASONS, type ReportReason } from '@/lib/domain';
import { isDemo } from '@/services';

const DETAILS_MAX = 500;

interface ReportFormProps {
  storyId?: string;
  tellerId?: string;
  onSent: () => void;
}

/** Signalement d'une histoire ou d'une personne, à poser dans une feuille. */
export function ReportForm({ storyId, tellerId, onSent }: ReportFormProps) {
  const { t } = useI18n();
  // Aucun motif coché d'avance : une accusation ne se devine pas.
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const report = useReport(() => {
    toast(isDemo ? t.demo.report : storyId ? t.safety.sent : t.safety.sentTeller, 'check');
    onSent();
  });
  const send = () => reason && report.mutate({ storyId, tellerId, reason, details });
  return (
    <>
      <Options
        label={t.safety.reportTitle}
        options={REPORT_REASONS.map((value) => ({ value, title: t.safety.reasons[value] }))}
        selected={reason}
        onSelect={setReason}
      />
      <TextField label={t.safety.details} value={details} onChangeText={setDetails} multiline maxLength={DETAILS_MAX} />
      {isDemo ? (
        <Text variant="small" color="textSoft">
          {t.demo.report}
        </Text>
      ) : null}
      <Button wide title={t.safety.send} disabled={!reason} loading={report.isPending} onPress={send} />
    </>
  );
}
