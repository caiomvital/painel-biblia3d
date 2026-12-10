/**
 * "Você quis dizer…": sugere a turma (ou um aluno de nome parecido) quando o texto da planilha vem diferente.
 * Só sugere; quem aplica é sempre uma pessoa. Sem sugestão quando há dúvida (mais de uma turma parecida).
 */
const DAYS: Record<string, string> = {
  segunda: 'seg', 'segunda-feira': 'seg', seg: 'seg', terca: 'ter', 'terca-feira': 'ter', ter: 'ter',
  quarta: 'qua', 'quarta-feira': 'qua', qua: 'qua', quinta: 'qui', 'quinta-feira': 'qui', qui: 'qui',
  sexta: 'sex', 'sexta-feira': 'sex', sex: 'sex', sabado: 'sab', sab: 'sab', domingo: 'dom', dom: 'dom',
};

const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Palavras da turma sem acento, com o dia abreviado ("terça" -> ter) e a hora padronizada ("8h30" -> 08h30). */
export function classTokens(text: string): string[] {
  const t = fold(text)
    .replace(/[-\s]?feira\b/g, '')
    .replace(/(\d{1,2})\s*[:h]\s*(\d{2})\b/g, (_, h, m) => ` ${h.padStart(2, '0')}h${m} `)
    .replace(/\b(\d{1,2})\s*h\b/g, (_, h) => ` ${h.padStart(2, '0')}h `)
    .replace(/[^a-z0-9]+/g, ' ');
  return t.split(' ').filter(Boolean).map((w) => DAYS[w] ?? w);
}

/** Distância de edição que conta a troca de duas letras vizinhas como 1 erro. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

const isNumeric = (w: string) => /\d/.test(w);
/** 1 = igual; 0.85 = quase igual (um erro de digitação em palavra com 3 letras ou mais); 0 = diferente. Hora e ano só valem exatos. */
function wordMatch(a: string, b: string): number {
  if (a === b) return 1;
  if (isNumeric(a) || isNumeric(b) || a.length < 3 || b.length < 3) return 0;
  return editDistance(a, b) <= 1 ? 0.85 : 0;
}

/** Parecença entre dois textos já separados em palavras (0 a 1). */
export function tokenScore(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const free = [...b]; let sum = 0;
  for (const w of a) {
    let best = 0; let at = -1;
    free.forEach((v, i) => { const m = wordMatch(w, v); if (m > best) { best = m; at = i; } });
    if (at >= 0) { sum += best; free.splice(at, 1); }
  }
  return sum / Math.max(a.length, b.length);
}

export type ClassCandidate = { id: string; name: string; teacher: string; score: number };
export type ClassSuggestion = { best: ClassCandidate | null; options: ClassCandidate[] };

export function suggestClasses(input: string, classes: { id: string; name: string; teacher: string }[]): ClassSuggestion {
  const want = classTokens(input);
  const ranked = classes
    .map((c) => ({ ...c, score: Math.round(tokenScore(want, classTokens(c.name)) * 100) / 100 }))
    .filter((c) => c.score >= 0.5)
    .sort((x, y) => y.score - x.score);
  const [top, second] = ranked;
  // só aponta UMA turma quando ela é claramente a mais parecida; com empate ou dúvida, mostra as opções
  const best = top && top.score >= 0.85 && (!second || second.score <= top.score - 0.15) ? top : null;
  return { best, options: ranked.slice(0, 3) };
}

export function nameTokens(text: string): string[] {
  return fold(text).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
}
/** Nomes iguais (sem acento nem maiúscula) ou quase iguais. */
export function nameSimilarity(a: string, b: string): number {
  const x = nameTokens(a); const y = nameTokens(b);
  if (x.join(' ') === y.join(' ')) return 1;
  return tokenScore(x, y);
}
