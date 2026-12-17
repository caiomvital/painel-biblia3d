/** Conferência dos cadastros de alunos e turmas: só funções puras (a consulta ao banco fica em report-roster.ts). */
export type RosterStudent = { name: string; phone: string | null; classes: string[]; inAcademy: boolean };
export type RosterClass = { name: string; teacherName: string | null; teacherActive: boolean };

export function formatPhone(phone: string | null | undefined) {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d || "—";
}

const key = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Cada linha: [alerta, aluno ou turma, detalhe]. Sem problema nenhum, devolve lista vazia. */
export function rosterChecks(students: RosterStudent[], classes: RosterClass[]): string[][] {
  const rows: string[][] = [];
  for (const s of students) {
    if (s.classes.length > 1) rows.push(["Aluno em mais de uma turma", s.name, s.classes.join(" + ")]);
    if (s.classes.length === 0) rows.push(["Aluno sem turma", s.name, `Telefone ${formatPhone(s.phone)}`]);
    if (!s.inAcademy) rows.push(["Aluno fora da turma geral", s.name, s.classes.join(" + ") || "sem turma"]);
    if (/^\s*teste?\b/i.test(s.name)) rows.push(["Nome parece de teste", s.name, `Telefone ${formatPhone(s.phone)}; conta não está marcada como teste`]);
  }
  const byName = new Map<string, RosterStudent[]>();
  for (const s of students) byName.set(key(s.name), [...(byName.get(key(s.name)) ?? []), s]);
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    rows.push(["Nome repetido", group[0].name, group.map((g) => `${formatPhone(g.phone)} (${g.classes.join(" + ") || "sem turma"})`).join("; ")]);
  }
  for (const c of classes) {
    if (!c.teacherName) rows.push(["Turma sem professor", c.name, "Nenhum professor atribuído"]);
    else if (!c.teacherActive) rows.push(["Turma com professor desativado", c.name, `${c.teacherName} está desativado; ninguém consegue abrir a turma`]);
  }
  return rows;
}
