/** Lê o nome de um arquivo de jogo enviado pelo aluno (ex.: "81995173724 Bernardo Neves.html") e separa telefone, nome e título. */
export interface NomeArquivo { phone: string | null; name: string; title: string }

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function parseNomeArquivo(file: string): NomeArquivo {
  let base = file.replace(/\.(html?|zip)$/i, '').trim();
  let phone: string | null = null;
  const m = base.match(/\+?\d[\d\s().-]{6,}\d/);
  if (m) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 8) { phone = digits; base = base.replace(m[0], ' '); }
  }
  const name = base.replace(/[_\-.()]+/g, ' ').replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
  const first = name.split(' ')[0] ?? '';
  return { phone, name, title: first ? `Jogo de ${first.charAt(0).toUpperCase()}${first.slice(1).toLowerCase()}` : 'Jogo do aluno' };
}

/** O nome do arquivo bate com o aluno quando todas as palavras dele começam alguma palavra do nome cadastrado. */
export function nomeBate(arquivo: string, cadastrado: string): boolean {
  const a = semAcento(arquivo).split(/\s+/).filter((t) => t.length >= 2);
  if (a.length === 0) return false;
  const c = semAcento(cadastrado).split(/\s+/).filter(Boolean);
  return a.every((t) => c.some((w) => w.startsWith(t)));
}

export interface AlunoBusca { id: string; name: string; phoneEnd: string | null; className: string | null }

/** Decide o aluno de um arquivo: nome E telefone quando o arquivo tem os dois; só o nome (se for único) quando não tem telefone. */
export function escolherAluno(res: AlunoBusca[], info: NomeArquivo): AlunoBusca | null {
  const certos = res.filter((s) => nomeBate(info.name, s.name));
  return certos.length === 1 ? certos[0] : null;
}
