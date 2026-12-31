import { createEventInCalendarAsync } from 'expo-calendar/legacy';

import type { CalendarEvent } from './event';

/** Dans l'application du téléphone, la fiche du calendrier s'ouvre toute remplie : la personne n'a qu'à valider. */
export const asksWhich = false;

export async function openCalendar(event: CalendarEvent): Promise<boolean> {
  try {
    await createEventInCalendarAsync({
      title: event.title,
      startDate: event.start,
      endDate: event.end,
      location: event.place,
      notes: event.notes,
      alarms: event.alarms.map((minutes) => ({ relativeOffset: -minutes })),
    });
    return true;
  } catch {
    return false;
  }
}
