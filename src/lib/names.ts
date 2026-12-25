import { normalize } from './search.ts';

/** Ces mots ne se disent pas seuls : « Abd », « عم » ou « Dar » appellent la suite. Écrits comme `normalize` les rend. */
const LEANS = new Set(
  (
    'abd abdel abdul ben bin bent bint bou abou abu om oum omm oumm ommi oummi el al si sidi lella lalla ' +
    'haj hadj hajj haja hadja hajja cheikh sheikh am ammi ammti khali khalti baba dar m mr mme mlle dr ' +
    'عبد بن ابن بنت بو ابو ام امي سي سيدي للا لالا لاله الحاج حاج الحاجه حاجه الشيخ شيخ عم عمي عمتي خالي خالتي خاله بابا دار'
  ).split(' '),
);
/** Et ceux-ci tiennent au mot d'avant : « نور الدين », « Nour Eddine ». */
const TAILS = new Set('eddine eddin edine dine allah الدين الله'.split(' '));

/** Le nom dont on se sert pour saluer : « Leila » pour « Leila Ben Ammar », mais « عم صالح » reste « عم صالح ». */
export function callName(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const plain = words.map(normalize);
  let end = plain.findIndex((w) => !LEANS.has(w)) + 1;
  if (!end) return words.join(' ');
  if (TAILS.has(plain[end] ?? '')) end += 1;
  else if (/^(el|al|ed)$/.test(plain[end] ?? '') && TAILS.has(plain[end + 1] ?? '')) end += 2;
  return words.slice(0, end).join(' ');
}
