/**
 * Endereços amigáveis dos trabalhos dos alunos (função pura, sem banco).
 * Formato com telefone do responsável: <primeiro-nome>-<8 últimos dígitos do telefone>-<titulo> (ex.: bernardo-95474295-corrida).
 * Sem telefone: <primeiro-nome>-<iniciais dos dois últimos sobrenomes>-<titulo>, tudo minúsculo e sem acento.
 * Para não expor o nome inteiro de uma criança: "Bernardo Neves Vital" vira "bernardo-nv" e
 * "Julia Ribeiro Souza Leão" vira "julia-sl". Com um só sobrenome, só a inicial dele ("bernardo-v").
 */
const PARTICLES = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
/** Palavras que nunca podem ser um endereço (rotas e páginas do painel). */
export const RESERVED_SLUGS = new Set(['api', 'admin', 'enviar', 'revisar', 'login', 'ui', 'jornada', 'leilao', 'davi', 'ester', 'jogos', 'public', 'robots', 'manifest', 'sw', 'redefinir']);

export function slugify(text: string, max = 40): string {
  const base = text
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // tira os acentos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const cut = base.slice(0, max).replace(/-+$/g, '');
  return cut;
}

/** "Bernardo Neves Vital" -> "bernardo-nv". */
export function personSlug(fullName: string): string {
  const parts = slugify(fullName, 120).split('-').filter((p) => p && !PARTICLES.has(p));
  if (parts.length === 0) return 'aluno';
  const first = parts[0];
  const surnames = parts.slice(1);
  const initials = surnames.slice(-2).map((p) => p[0]).join('');
  return initials ? `${first}-${initials}` : first;
}

/** Base do endereço (sem número de desempate). Sempre tem pelo menos um hífen. */
export function projectSlugBase(authorName: string, title: string, phone?: string | null): string {
  const digits = (phone ?? '').replace(/\D/g, '').slice(-8);
  const person = digits.length === 8 ? `${personSlug(authorName).split('-')[0]}-${digits}` : personSlug(authorName);
  const t = slugify(title, 40) || 'trabalho';
  return `${person}-${t}`.slice(0, 70).replace(/-+$/g, '');
}

/** Escolhe um endereço livre: acrescenta -2, -3… se já existir (ou se for uma palavra reservada). */
export function uniqueSlug(base: string, taken: (slug: string) => boolean): string {
  let slug = base;
  for (let n = 2; RESERVED_SLUGS.has(slug) || taken(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** "Bernardo Neves Vital" -> "Bernardo N. V." (nome para mostrar na página pública, sem o sobrenome inteiro). */
export function publicAuthorName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter((p) => p && !PARTICLES.has(p.toLowerCase()));
  if (parts.length === 0) return 'Aluno';
  const first = parts[0];
  const initials = parts.slice(1).slice(-2).map((p) => `${p[0].toUpperCase()}.`).join(' ');
  return initials ? `${first} ${initials}` : first;
}
