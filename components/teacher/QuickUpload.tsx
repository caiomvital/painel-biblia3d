'use client';

import React, { useRef, useState } from 'react';
import { escolherAluno, parseNomeArquivo, type AlunoBusca } from '@/lib/enviar-rapido';

type Linha = { file: string; status: 'lendo' | 'ok' | 'sem-aluno' | 'erro'; who?: string; slug?: string; gameId?: string; error?: string };

const box = 'min-h-11 rounded-xl border-2 border-white/30 px-3 font-semibold';

async function buscar(q: string): Promise<AlunoBusca[]> {
  try { const r = await fetch(`/api/teacher/projects?q=${encodeURIComponent(q)}`); const d = await r.json(); return r.ok ? d.students : []; } catch { return []; }
}

/** Envio rápido: vários jogos (.html) de uma vez. O arquivo se chama "telefone nome.html"; o aluno é achado pelos dois. Quem não for achado fica como "não localizado". */
export function QuickUpload({ role, onDone }: { role: string; onDone: () => void }) {
  const [rows, setRows] = useState<Linha[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const set = (i: number, patch: Partial<Linha>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  async function enviar(files: File[]) {
    setBusy(true);
    setRows(files.map((f) => ({ file: f.name, status: 'lendo' as const })));
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        if (!/\.html?$/i.test(f.name)) throw new Error('Só aceitamos arquivo .html. Esse foi ignorado.');
        if (f.size > 3_000_000) throw new Error('O jogo é grande demais (máximo de 3 MB).');
        const info = parseNomeArquivo(f.name);
        const html = await f.text();
        const achados = info.phone ? await buscar(info.phone) : info.name ? await buscar(info.name) : [];
        const aluno = escolherAluno(achados, info);
        const body = { title: info.title, html, ...(aluno ? { studentId: aluno.id } : { authorLabel: info.name || f.name.replace(/\.[^.]+$/, '') }) };
        const res = role === 'DIRETOR'
          ? await fetch('/api/director/kids/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: info.title, description: '', html, authorName: aluno?.name ?? (info.name || 'Aluno') }) })
          : await fetch('/api/teacher/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Não foi possível enviar.');
        set(i, { status: aluno ? 'ok' : 'sem-aluno', who: aluno?.name ?? info.name, slug: d.slug, gameId: d.id });
      } catch (e) { set(i, { status: 'erro', error: e instanceof Error ? e.message : 'Erro ao enviar.' }); }
    }
    setBusy(false); onDone();
    if (input.current) input.current.value = '';
  }

  return (
    <section className="space-y-3 rounded-2xl border-2 border-[#ffd54a]/60 bg-[#ffd54a]/5 p-4" data-testid="envio-rapido">
      <h2 className="font-[family-name:var(--font-game-title)] text-2xl">Envio rápido de jogos</h2>
      <p className="text-white/70">Escolha vários arquivos <strong>.html</strong> de uma vez. Cada arquivo deve se chamar com o <strong>telefone e o nome</strong> do aluno, por exemplo <em>95474295 Bernardo Neves Vital.html</em>. Se o aluno não for encontrado, o jogo é enviado mesmo assim e fica em &quot;não localizado&quot; para ligar depois.</p>
      <input ref={input} type="file" accept=".html,text/html" multiple disabled={busy} data-testid="envio-rapido-arquivos"
        onChange={(e) => { const fs = Array.from(e.target.files ?? []); if (fs.length) void enviar(fs); }} className="block w-full text-white/80" />
      {rows.length > 0 && (
        <ul className="space-y-2" data-testid="envio-rapido-lista">
          {rows.map((r, i) => (
            <li key={`${r.file}-${i}`} className="rounded-xl border-2 border-white/15 bg-black/20 p-3 text-sm">
              <p className="break-all font-semibold">{r.file}</p>
              {r.status === 'lendo' && <p className="text-white/60">Enviando…</p>}
              {r.status === 'ok' && <p className="text-[#5fdc72]">✔ {r.who} · <a className="underline" href={`/${r.slug}`} target="_blank" rel="noopener noreferrer">/{r.slug}</a></p>}
              {r.status === 'erro' && <p role="alert" className="text-[#ff8a9b]">✖ {r.error}</p>}
              {r.status === 'sem-aluno' && (
                <div className="space-y-2">
                  <p className="text-[#ffd54a]">⚠ Não localizado ({r.who}) · enviado como <a className="underline" href={`/${r.slug}`} target="_blank" rel="noopener noreferrer">/{r.slug}</a></p>
                  {role === 'PROFESSOR' && r.gameId && <LigarAluno gameId={r.gameId} initial={r.who ?? ''} onLinked={(nome) => set(i, { status: 'ok', who: nome })} />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Procura o aluno certo e liga o jogo a ele. */
export function LigarAluno({ gameId, initial, onLinked }: { gameId: string; initial?: string; onLinked: (nome: string) => void }) {
  const [q, setQ] = useState(initial ?? '');
  const [res, setRes] = useState<AlunoBusca[]>([]);
  const [msg, setMsg] = useState('');
  async function procurar() { setMsg(''); setRes(await buscar(q.trim())); }
  async function ligar(s: AlunoBusca) {
    const r = await fetch('/api/teacher/games', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: gameId, studentId: s.id }) });
    if (r.ok) onLinked(s.name); else setMsg((await r.json()).error || 'Não foi possível ligar.');
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input className={`${box} min-w-0 flex-1 bg-black/30 text-white`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou telefone do aluno" aria-label="Procurar aluno" />
        <button type="button" className={box} onClick={() => void procurar()}>Procurar</button>
      </div>
      {res.map((s) => (
        <button key={s.id} type="button" className={`${box} block w-full text-left`} onClick={() => void ligar(s)}>
          {s.name}<span className="text-white/60"> · {s.className ?? 'sem turma'}{s.phoneEnd ? ` · final ${s.phoneEnd}` : ''}</span>
        </button>
      ))}
      {msg && <p role="alert" className="text-[#ff8a9b]">{msg}</p>}
    </div>
  );
}
