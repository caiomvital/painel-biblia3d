/**
 * "Migalhinhas": surpresas pequenas e divertidas do painel do aluno. Só diversão: nada aqui mexe em pontos,
 * fichas ou banco de dados. Funções puras (testáveis sem tela); a parte visual fica em components/student/easter/Migalhas.tsx.
 */
import { createTapCounter, daviJoke } from './easter-eggs';

export { createTapCounter };

export const MIGALHA_EVENT = 'b3d:migalha';
export type MigalhaKind = 'erros' | 'perfeito';

/** Outros componentes avisam a camada de surpresas por aqui (sem depender dela). */
export function migalha(kind: MigalhaKind): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(MIGALHA_EVENT, { detail: { kind } }));
}

const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Curiosidades curtas sobre nomes da Bíblia (sem números nem versículos, para nunca citar errado). */
const BIBLE_FACTS: Record<string, string> = {
  davi: 'Davi era pastor de ovelhas e tocava harpa. Um músico e tanto!',
  noe: 'Noé construiu uma arca enorme para salvar a família e os animais!',
  josue: 'Josué levou o povo pelo rio Jordão e viu os muros de Jericó caírem!',
  daniel: 'Daniel foi protegido por Deus na cova dos leões!',
  jonas: 'Jonas passou três dias dentro de um grande peixe!',
  moises: 'Moisés liderou o povo para fora do Egito!',
  jose: 'José ganhou do pai uma túnica toda colorida!',
  ester: 'Ester foi uma rainha corajosa que ajudou o seu povo!',
  rute: 'Rute foi uma moça fiel que ficou ao lado da sogra!',
  sansao: 'Sansão era conhecido pela sua força enorme!',
  salomao: 'Salomão pediu sabedoria a Deus e ficou famoso por ser sábio!',
  pedro: 'Pedro era pescador antes de seguir Jesus!',
  paulo: 'Paulo escreveu várias cartas que estão na Bíblia!',
  samuel: 'Samuel ouviu a voz de Deus quando ainda era menino!',
  gabriel: 'Gabriel é o anjo que levou uma boa notícia a Maria!',
  abraao: 'Abraão confiou em Deus e saiu da sua terra para um lugar novo!',
  maria: 'Maria foi a mãe de Jesus!',
  miriam: 'Miriã cantou e tocou pandeiro para comemorar com o povo!',
};

/** Curiosidade para quem tem nome da Bíblia (pelo primeiro nome), ou null. */
export function bibleFact(firstName: string | null | undefined): string | null {
  if (!firstName) return null;
  return BIBLE_FACTS[plain(firstName).split(/\s+/)[0]] ?? null;
}

/** "01001000" (8 bits) vira a letra correspondente, só se for letra A–Z ou a–z. */
export function binaryLetter(text: string): string | null {
  const bits = text.trim();
  if (!/^[01]{8}$/.test(bits)) return null;
  const code = parseInt(bits, 2);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) ? String.fromCharCode(code) : null;
}

/** Palavras mágicas digitadas em um campo de texto (nunca em senha): "amém" e "lofi". */
export function hasMagicWord(text: string): boolean {
  const t = plain(text);
  return t.includes('amem') || t.includes('lofi');
}

/** Data local no formato AAAA-MM-DD. */
export function localDay(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function isBirthday(birthDate: string | null | undefined, now: Date): boolean {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(birthDate ?? '');
  return !!m && Number(m[1]) === now.getMonth() + 1 && Number(m[2]) === now.getDate();
}

export function isLessonToday(lessonDay: string | null | undefined, now: Date): boolean {
  return !!lessonDay && lessonDay.slice(0, 10) === localDay(now);
}

const PERIODS = (h: number) => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

/** Boas-vindas do primeiro acesso do dia: cumprimento + uma piada que muda a cada dia. */
export function dailyGreeting(firstName: string, now: Date): string {
  const day = Math.floor(now.getTime() / 86_400_000);
  return `${PERIODS(now.getHours())}, ${firstName}! ${daviJoke(day)}`;
}

/** Sequência de teclas: devolve true quando a pessoa completa a sequência inteira, na ordem. */
export function createSequenceMatcher(sequence: string[]) {
  let at = 0;
  return function press(key: string): boolean {
    const k = key.length === 1 ? key.toLowerCase() : key;
    if (k === sequence[at]) at += 1;
    else at = k === sequence[0] ? 1 : 0;
    if (at === sequence.length) { at = 0; return true; }
    return false;
  };
}

export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
