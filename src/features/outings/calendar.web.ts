import { type CalendarEvent, icsOf } from './event';

/** Un navigateur ne sait pas quel calendrier la personne utilise : on le lui demande. */
export const asksWhich = true;

const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Fichier de calendrier. L'iPhone ouvre lui-même la fiche de l'événement ; ailleurs, le fichier se télécharge. */
export async function openCalendar(event: CalendarEvent): Promise<boolean> {
  const text = icsOf(event);
  const link = document.createElement('a');
  if (isApple()) link.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(text)}`;
  else {
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    link.download = 'sortie-hkeya.ics';
  }
  document.body.append(link);
  link.click();
  link.remove();
  if (link.download) setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return true;
}
