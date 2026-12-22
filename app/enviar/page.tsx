'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';

type Me = { id: string; name: string; role: string } | null;
type Student = { id: string; name: string; phoneEnd: string | null; className: string | null };
type Mode = 'SITE' | 'JOGO_HTML';
type Mine = { projects: { id: string; slug: string; title: string; kind: string; authorName: string }[]; games: { id: string; slug: string; title: string; authorName: string }[] };

const field = 'min-h-12 w-full rounded-xl border-2 border-[#4b43b8] bg-[#12124a] px-3 text-lg text-white placeholder:text-white/40 focus:border-[#ffd54a] focus:outline-none';
const card = 'rounded-[1.5rem] border-[3px] border-[#7c4dff] bg-gradient-to-b from-[#2b2a82] to-[#1c1b5e] p-4 shadow-[0_0_18px_rgb(124_77_255/0.3)]';
const primary = 'min-h-14 w-full rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-6 text-xl font-extrabold text-[#3b2200] shadow-[0_3px_0_#b36b00] disabled:opacity-50';
const icon: Record<Mode, string> = { SITE: '🌐', JOGO_HTML: '🎮' };
const modeLabel: Record<Mode, string> = { SITE: 'Site', JOGO_HTML: 'Jogo' };

/** Reduz a imagem escolhida (máx. 480 px de largura) para ficar leve; devolve um data URL webp (ou jpeg, se o aparelho não gerar webp). */
async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fail(new Error('Não consegui abrir essa imagem.')); i.src = url; });
    const scale = Math.min(1, 480 / img.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL('image/webp', 0.85);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

const Title = ({ children }: { children: React.ReactNode }) => <h1 className="text-center font-[family-name:var(--font-game-title)] text-3xl tracking-wide">{children}</h1>;
const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <p className="flex items-center gap-2 text-xl font-bold"><span className="grid size-8 place-items-center rounded-full bg-[#ffd54a] text-lg font-extrabold text-[#3b2200]">{n}</span>{children}</p>
);

/** Página à parte para o professor enviar o trabalho de um aluno: acha o aluno pelo nome ou telefone e cadastra o link ou o jogo. */
export default function EnviarPage() {
  const [me, setMe] = useState<Me | undefined>(undefined);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Student[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [mode, setMode] = useState<Mode>('SITE');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [html, setHtml] = useState('');
  const [cover, setCover] = useState('');
  const [onlyAcademy, setOnlyAcademy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ slug: string; who: string }[] | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadMe = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/me', { cache: 'no-store' });
      const d = await r.json();
      setMe(r.ok && d.user ? d.user : null);
    } catch { setMe(null); }
  }, []);
  useEffect(() => { const t = setTimeout(loadMe, 0); return () => clearTimeout(t); }, [loadMe]);

  const loadMine = useCallback(async () => {
    try { const r = await fetch('/api/teacher/projects', { cache: 'no-store' }); if (r.ok) setMine(await r.json()); } catch { /* sem lista */ }
  }, []);
  const staff = !!me && (me.role === 'PROFESSOR' || me.role === 'DIRETOR');
  useEffect(() => { if (staff) { const t = setTimeout(loadMine, 0); return () => clearTimeout(t); } }, [staff, loadMine]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!staff || q.trim().length < 2) { timer.current = setTimeout(() => setResults([]), 0); return; }
    timer.current = setTimeout(async () => {
      try { const r = await fetch(`/api/teacher/projects?q=${encodeURIComponent(q.trim())}`); const d = await r.json(); setResults(r.ok ? d.students : []); } catch { setResults([]); }
    }, 300);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [q, staff]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (students.length === 0) { setError('Escolha o aluno primeiro.'); return; }
    if (!html) { setError('Escolha o arquivo .html primeiro.'); return; }
    setBusy(true); setError(''); setDone(null);
    const feitos: { slug: string; who: string }[] = [];
    // dupla ou grupo: o mesmo trabalho é cadastrado uma vez para cada aluno, cada um com o seu link
    for (const student of students) {
      try {
        let res: Response;
        if (mode === 'JOGO_HTML') {
          res = me?.role === 'DIRETOR'
            ? await fetch('/api/director/kids/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, html, authorName: student.name, studentId: student.id, cover: cover || undefined }) })
            : await fetch('/api/teacher/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, html, studentId: student.id, cover: cover || undefined }) });
        } else {
          res = await fetch('/api/teacher/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId: student.id, title, description, kind: 'SITE', html, onlyAcademy, cover: cover || undefined }) });
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Não foi possível enviar.');
        if (!data.slug) throw new Error('Enviado, mas o endereço não foi gerado.');
        feitos.push({ slug: data.slug, who: student.name });
      } catch (err) {
        setError(`${student.name}: ${err instanceof Error ? err.message : 'Não foi possível enviar.'}${feitos.length ? ` (já enviado para ${feitos.map((f) => f.who).join(', ')})` : ''}`);
        setStudents((l) => l.filter((x) => !feitos.some((f) => f.who === x.name)));
        break;
      }
    }
    if (feitos.length === students.length) { setDone(feitos); setTitle(''); setDescription(''); setHtml(''); setCover(''); }
    else if (feitos.length) setDone(feitos);
    setBusy(false); void loadMine();
  };

  const link = (slug: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}/${slug}`;
  const shell = 'b3d-sky mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 py-6 text-white';

  if (me === undefined) return <main className={shell}><p role="status" className="py-10 text-center text-white/70">Carregando…</p></main>;
  if (!me) {
    return <main className={shell}><Title>Enviar trabalho</Title><p className="text-center text-white/80">Entre com o seu login de professor.</p><LoginForm onSuccess={() => void loadMe()} /></main>;
  }
  if (!staff) {
    // logado como aluno neste navegador: oferece sair e entrar com o login de professor/direção
    const trocar = async () => { try { await fetch('/api/auth/logout', { method: 'POST' }); } catch { /* sai mesmo assim */ } setMe(null); };
    return (
      <main className={shell}>
        <p className="pt-10 text-center text-lg">Esta página é só para professores e direção. Você está conectado como <strong>{me.name}</strong>.</p>
        <button type="button" onClick={() => void trocar()} data-testid="enviar-trocar-conta" className={primary}>Sair e entrar como professor</button>
      </main>
    );
  }

  const another = () => { setDone(null); setStudents([]); setQ(''); setError(''); };

  if (done) {
    return (
      <main className={shell} data-testid="enviar">
        <Title>Pronto!</Title>
        <section role="status" className={`${card} space-y-3 text-center`} data-testid="enviar-pronto">
          <p className="text-5xl" aria-hidden="true">🎉</p>
          <p className="text-lg font-semibold">{done.length > 1 ? 'Cada aluno já tem o seu link no ar:' : `O trabalho de ${done[0].who} já está no ar. O link público é:`}</p>
          {done.map((d) => (
            <div key={d.slug} className="space-y-2 rounded-xl bg-[#12124a] p-3">
              {done.length > 1 && <p className="font-semibold">{d.who}</p>}
              <p className="break-all font-mono text-sm" data-testid="enviar-link-pronto">{link(d.slug)}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="min-h-12 rounded-xl border-2 border-white/40 font-bold" onClick={() => void navigator.clipboard?.writeText(link(d.slug))}>Copiar link</button>
                <a href={`/${d.slug}`} target="_blank" rel="noopener noreferrer" className="grid min-h-12 place-items-center rounded-xl border-2 border-white/40 font-bold">Abrir</a>
              </div>
            </div>
          ))}
        </section>
        {error && <p role="alert" className="rounded-xl border-2 border-[#ff5d73] p-3 font-semibold">{error}</p>}
        <button type="button" onClick={another} className={primary} data-testid="enviar-outro">Enviar outro trabalho</button>
      </main>
    );
  }

  return (
    <main className={shell} data-testid="enviar">
      <Title>Enviar trabalho</Title>
      <p className="text-center text-white/70">Olá, {me.name}!</p>

      <details className="rounded-2xl border-2 border-[#ffd54a]/60 bg-[#ffd54a]/10 p-3" data-testid="enviar-como-usar">
        <summary className="cursor-pointer text-lg font-bold">Como usar?</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-6 text-white/90">
          <li><strong>Escolha o aluno.</strong> Digite o nome ou o telefone do responsável e toque no aluno. Se for dupla ou grupo, procure e toque em cada um.</li>
          <li><strong>Escolha o que ele fez:</strong> <em>Site</em> ou <em>Jogo</em>. Nos dois casos você envia o arquivo <strong>.html</strong> (até 40 MB).</li>
          <li><strong>Dê um título</strong> e, se quiser, uma descrição curta. Você também pode escolher uma <strong>imagem</strong>: no jogo ela aparece no cartão; no site, na página e na prévia do link.</li>
          <li><strong>Toque em Enviar.</strong> Pronto: cada aluno ganha o seu link público.</li>
          <li><strong>Copie o link</strong> e mande para o responsável, ou toque em <em>Abrir</em> para conferir. Para mandar outro, toque em <em>Enviar outro trabalho</em>.</li>
        </ol>
      </details>

      <section className={`${card} space-y-3`}>
        <Step n={1}>Quem é o aluno?</Step>
        {students.length > 0 && (
          <ul className="space-y-2" data-testid="enviar-aluno">
            {students.map((st) => (
              <li key={st.id} className="flex items-center gap-2 rounded-xl border-2 border-[#5fdc72] bg-[#5fdc72]/10 p-3">
                <p className="min-w-0 flex-1 font-semibold">✔ {st.name}{st.className ? <span className="block text-sm font-normal text-white/70">{st.className}</span> : null}</p>
                <button type="button" onClick={() => setStudents((l) => l.filter((x) => x.id !== st.id))} className="min-h-10 rounded-lg border-2 border-white/40 px-3 text-sm font-bold">Tirar</button>
              </li>
            ))}
          </ul>
        )}
        <input className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder={students.length ? 'Mais alguém no grupo?' : 'Nome ou telefone do responsável'} aria-label="Aluno" data-testid="enviar-busca" />
        {results.filter((r) => !students.some((x) => x.id === r.id)).length > 0 && (
          <ul className="space-y-2" data-testid="enviar-resultados">
            {results.filter((r) => !students.some((x) => x.id === r.id)).map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => { setStudents((l) => [...l, s]); setResults([]); setQ(''); }} data-testid={`enviar-aluno-${s.id}`}
                  className="w-full rounded-xl border-2 border-[#4b43b8] bg-[#12124a] p-3 text-left hover:border-[#ffd54a]">
                  <span className="block font-semibold">{s.name}</span>
                  <span className="text-sm text-white/60">{s.className ?? 'sem turma'}{s.phoneEnd ? ` · telefone final ${s.phoneEnd}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {q.trim().length >= 2 && results.length === 0 && <p className="text-sm text-white/60">Nenhum aluno encontrado{me.role === 'PROFESSOR' ? ' nas suas turmas' : ''}.</p>}
      </section>

      <form onSubmit={submit} className={`${card} space-y-3`}>
        <Step n={2}>O que ele fez?</Step>
        <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-2">
          {(Object.keys(modeLabel) as Mode[]).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-2 font-bold ${mode === m ? 'border-[#ffd54a] bg-[#ffd54a]/20' : 'border-[#4b43b8] bg-[#12124a]'}`}>
              <span aria-hidden="true" className="text-2xl">{icon[m]}</span>{modeLabel[m]}
            </button>
          ))}
        </div>
        <label className="block font-semibold">Título
          <input className={`${field} mt-1`} required minLength={3} maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} data-testid="enviar-titulo" />
        </label>
        <label className="block font-semibold">Arquivo do {mode === 'SITE' ? 'site' : 'jogo'} (.html, até 40 MB)
            <input type="file" accept=".html,text/html" className="mt-1 block w-full rounded-xl border-2 border-dashed border-[#7c4dff] bg-[#12124a] p-3 text-white/80"
              onChange={async (e) => { const f = e.target.files?.[0]; if (f && !/\.html?$/i.test(f.name)) { setError('Só aceitamos arquivo .html.'); e.target.value = ''; setHtml(''); return; } if (f && f.size > 40_000_000) { setError('O arquivo é grande demais (máximo de 40 MB).'); e.target.value = ''; setHtml(''); return; } setError(''); setHtml(f ? await f.text() : ''); }} data-testid="enviar-arquivo" />
          </label>
        {(
          <div className="space-y-2">
            <label className="block font-semibold">Imagem {mode === 'SITE' ? 'do site' : 'do jogo'} <span className="font-normal text-white/60">({mode === 'SITE' ? 'a capa da página e do link; se quiser' : 'a capa que aparece no cartão; se quiser'})</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" data-testid="enviar-capa" className="mt-1 block w-full rounded-xl border-2 border-dashed border-[#7c4dff] bg-[#12124a] p-3 text-white/80"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) { setCover(''); return; }
                  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { setError('A imagem precisa ser PNG, JPG ou WEBP.'); e.target.value = ''; setCover(''); return; }
                  try { setError(''); setCover(await shrinkImage(f)); } catch (err) { setError(err instanceof Error ? err.message : 'Não consegui abrir essa imagem.'); e.target.value = ''; setCover(''); }
                }} />
            </label>
            {cover && (
              <div className="flex items-center gap-3" data-testid="enviar-capa-previa">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cover} alt="Prévia da imagem do jogo" className="h-20 w-28 rounded-2xl border-2 border-[#4b43b8] object-cover" />
                <button type="button" onClick={() => setCover('')} className="min-h-10 rounded-lg border-2 border-white/40 px-3 text-sm font-bold">Tirar imagem</button>
              </div>
            )}
          </div>
        )}
        <label className="block font-semibold">Descrição <span className="font-normal text-white/60">(se quiser)</span>
          <textarea className={`${field} mt-1 min-h-20 py-2`} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {error && <p role="alert" className="rounded-xl border-2 border-[#ff5d73] p-3 font-semibold">{error}</p>}
        {mode === 'SITE' && (
          <label className="flex min-h-12 items-start gap-3 rounded-xl border-2 border-[#4b43b8] bg-[#12124a] p-3" data-testid="enviar-turma-geral">
            <input type="checkbox" checked={onlyAcademy} onChange={(e) => setOnlyAcademy(e.target.checked)} className="mt-1 size-5" />
            <span><span className="font-semibold">Só na turma geral Bíblia 3D</span><br /><span className="text-sm text-white/70">{onlyAcademy ? 'O trabalho conta só na turma geral.' : 'Sem marcar, o trabalho fica na turma do aluno.'}</span></span>
          </label>
        )}
        <button type="submit" disabled={busy || students.length === 0} data-testid="enviar-enviar" className={primary}>
          {busy ? 'Enviando…' : students.length === 0 ? 'Escolha o aluno primeiro' : students.length > 1 ? `Enviar (${students.length} links)` : 'Enviar'}
        </button>
      </form>

      {mine && (mine.projects.length > 0 || mine.games.length > 0) && (
        <details className="rounded-2xl border-2 border-white/15 bg-white/5 p-3">
          <summary className="cursor-pointer font-semibold">Seus últimos envios</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {[...mine.projects.map((p) => ({ slug: p.slug, title: p.title, who: p.authorName })), ...mine.games.map((g) => ({ slug: g.slug as string, title: g.title, who: g.authorName }))].map((i) => (
              <li key={i.slug}><a className="underline" href={`/${i.slug}`} target="_blank" rel="noopener noreferrer">/{i.slug}</a> <span className="text-white/60">· {i.title} · {i.who}</span></li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
