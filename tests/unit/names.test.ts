import { callName } from '@/lib/names';

describe('nom pour saluer', () => {
  it.each([
    ['Leila Ben Ammar', 'Leila'],
    ['  Leila   Ben Ammar ', 'Leila'],
    ['Selma', 'Selma'],
    ['Mohamed-Ali Trabelsi', 'Mohamed-Ali'],
    ['ليلى بن عمار', 'ليلى'],
  ])('« %s » devient « %s »', (name, called) => {
    expect(callName(name)).toBe(called);
  });

  it.each([
    ['Abd el Karim Jlassi', 'Abd el Karim'],
    ['عبد الله الجلاصي', 'عبد الله'],
    ['عم صالح', 'عم صالح'],
    ['خالتي منجية', 'خالتي منجية'],
    ['أمّي سيسي', 'أمّي سيسي'],
    ['Nour Eddine Ayadi', 'Nour Eddine'],
    ['Nour el Dine Ayadi', 'Nour el Dine'],
    ['نور الدين العيادي', 'نور الدين'],
    ['Dar HKEYA', 'Dar HKEYA'],
    ['Hajja', 'Hajja'],
  ])('« %s » ne se coupe pas au milieu : « %s »', (name, called) => {
    expect(callName(name)).toBe(called);
  });
});
