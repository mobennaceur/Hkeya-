import type { I18n } from '@/i18n';
import { today } from '@/lib/days';
import type { Outing } from '@/lib/domain';

import { titleOf } from './components/OutingCard';
import { planOf } from './plan';

/** Programme en texte simple, prêt pour WhatsApp : la date, les heures, ce qu'on emporte. Les prénoms et la note n'y sont pas. */
export function messageOf(outing: Outing, i18n: I18n): string {
  const { t, of, region, clock, longDate } = i18n;
  const plan = planOf(outing);
  const { message } = t.outing;
  const left = outing.pack.filter((item) => !item.done).map((item) => item.text);
  return [
    message.hello(titleOf(outing, i18n), longDate(outing.day, today())),
    '',
    message.leave(clock(plan.leaves), region(outing.from)),
    ...plan.stops.map(({ stop, place, arrives }) => message.stop(clock(arrives), place ? of(place).name : stop.label)),
    message.home(clock(plan.returns)),
    ...(left.length ? ['', message.pack(left.join(', '))] : []),
    '',
    message.sent,
  ].join('\n');
}
