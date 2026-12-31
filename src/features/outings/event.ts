import { addDays, dateOf, toMinutes } from '@/lib/days';
import type { Outing } from '@/lib/domain';

import { planOf } from './plan';

/** Une sortie telle qu'un calendrier la comprend. */
export interface CalendarEvent {
  readonly id: string;
  readonly title: string;
  readonly start: Date;
  readonly end: Date;
  readonly place: string;
  readonly notes: string;
  /** Rappels, en minutes avant le départ : la veille à 18 h, puis une heure avant. */
  readonly alarms: readonly number[];
}

const at = (day: string, minutes: number) => {
  const date = dateOf(addDays(day, Math.floor(minutes / 1440)));
  date.setHours(0, minutes % 1440, 0, 0);
  return date;
};

export function eventOf(outing: Outing, place: string, notes: string): CalendarEvent {
  const plan = planOf(outing);
  const leaves = toMinutes(outing.startsAt);
  return {
    id: outing.id,
    title: outing.title,
    start: at(outing.day, leaves),
    end: at(outing.day, Math.max(plan.returns, leaves + 30)),
    place,
    notes,
    alarms: [leaves + 6 * 60, 60],
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Heure locale, sans fuseau : « 9 h » reste « 9 h » sur le téléphone de chacun. */
export const stamp = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

const escape = (text: string) =>
  text
    .replace(/\\/g, '\\\\')
    .replace(/([,;])/g, '\\$1')
    .replace(/\r?\n/g, '\\n');
/** La norme coupe les lignes à 75 octets. Une coupure au milieu d'une lettre arabe la rendrait illisible : on compte par lettre. */
function fold(line: string): string {
  const out: string[] = [];
  let part = '';
  let bytes = 0;
  for (const letter of line) {
    const size = new TextEncoder().encode(letter).length;
    if (bytes + size > 73) {
      out.push(part);
      part = ' ';
      bytes = 1;
    }
    part += letter;
    bytes += size;
  }
  return [...out, part].join('\r\n');
}

/** Fichier iCalendar (RFC 5545). */
export function icsOf(event: CalendarEvent, now = new Date()): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HKEYA//Sorties//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.id}@hkeya.app`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${stamp(event.start)}`,
    `DTEND:${stamp(event.end)}`,
    `SUMMARY:${escape(event.title)}`,
    `LOCATION:${escape(event.place)}`,
    `DESCRIPTION:${escape(event.notes)}`,
    ...event.alarms.flatMap((minutes) => [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escape(event.title)}`,
      `TRIGGER:-PT${minutes}M`,
      'END:VALARM',
    ]),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}

export const googleOf = (event: CalendarEvent): string =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${stamp(event.start)}/${stamp(event.end)}`,
    details: event.notes,
    location: event.place,
  })}`;
