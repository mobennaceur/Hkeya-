/** Ce que les deux versions web ont en commun : la forme de téléphone sur un grand écran, et la lecture d'un dossier. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

export const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );

/** Au-delà, la page se dessine dans un téléphone au lieu de s'étirer. */
const WIDE = '(min-width: 700px) and (min-height: 560px)';

export const PHONE_CSS = `/* La barre grise d'un ordinateur n'a pas sa place dans un téléphone. */
* { scrollbar-width: thin; scrollbar-color: rgb(143 130 99 / .55) transparent; }
@media ${WIDE} {
  html { display: grid; place-items: center; overflow: hidden; background: #E8D9C3; }
  /* « transform » fait du corps le repère des éléments fixes : feuilles et messages restent dans le téléphone. */
  body { width: 402px; height: min(874px, 100vh - 56px); border-radius: 40px; transform: translate(0);
    box-shadow: 0 0 0 10px #252525, 0 24px 48px -16px rgb(37 37 37 / .45); }
}`;

/** Le corps de la page prend la taille d'un téléphone : l'application doit lire cette taille, pas celle de la fenêtre. */
export const PHONE_JS = `(function () {
  var real = self.visualViewport;
  var wide = matchMedia('${WIDE}');
  Object.defineProperty(self, 'visualViewport', {
    get: function () {
      if (!wide.matches) return real;
      return {
        width: document.body.clientWidth, height: document.body.clientHeight, scale: 1,
        addEventListener: function (type, f) { addEventListener(type, f); },
        removeEventListener: function (type, f) { removeEventListener(type, f); },
      };
    },
  });
})();`;
