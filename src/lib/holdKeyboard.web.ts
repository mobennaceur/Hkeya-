/**
 * Safari n'ouvre le clavier que pendant le geste de la personne. Quand le geste mène d'abord à un autre écran, un champ
 * invisible prend le focus tout de suite et garde le clavier ouvert, le temps que le vrai champ arrive.
 */
export function holdKeyboard(): void {
  const field = document.createElement('input');
  field.tabIndex = -1;
  // Seize points au moins : en dessous, Safari agrandit la page.
  field.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px';
  document.body.append(field);
  field.focus({ preventScroll: true });
  setTimeout(() => field.remove(), 1000);
}
