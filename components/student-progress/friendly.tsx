// Peças simples e amigáveis para mostrar o progresso (ficha do aluno e turma).
// Regra: nada de eixo, escala ou jargão. Frases curtas, carinhas, estrelas e barras de progresso.
// A cor nunca está sozinha: sempre vem junto com a carinha e com uma palavra.

export const card = "space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4";
export const fmtDay = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
export const num = (v: number) => String(v).replace(".", ",");

export type Tone = { face: string; word: string; bar: string; text: string };
const GOOD: Tone = { face: "😄", word: "Muito bem", bar: "bg-emerald-400", text: "text-emerald-300" };
const OK: Tone = { face: "🙂", word: "Indo bem", bar: "bg-amber-400", text: "text-amber-300" };
const LOW: Tone = { face: "😟", word: "Precisa de atenção", bar: "bg-orange-400", text: "text-orange-300" };

/** Tom (carinha, palavra e cor) para uma porcentagem de 0 a 100. */
export const toneOf = (pct: number): Tone => (pct >= 80 ? GOOD : pct >= 60 ? OK : LOW);

/** Resumo de um aluno em uma palavra, juntando presença, nota e tarefas (o que existir). */
export function overallOf(m: { attendance: number | null; grade: number | null; topics: number | null }): (Tone & { pct: number }) | null {
  const parts = [m.attendance, m.grade === null ? null : m.grade * 10, m.topics].filter((v): v is number => v !== null);
  if (parts.length === 0) return null;
  const pct = parts.reduce((a, b) => a + b, 0) / parts.length;
  const t = pct >= 80 ? { ...GOOD, face: "🌟", word: "Vai muito bem" } : pct >= 60 ? { ...OK, word: "Vai bem" } : LOW;
  return { ...t, pct };
}

/** Barra de progresso simples, de 0 a 100%. */
export function Meter({ pct, label }: { pct: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-3 w-full overflow-hidden rounded-full bg-white/10">
      <div className={`h-full rounded-full ${toneOf(value).bar}`} style={{ width: `${value}%` }} />
    </div>
  );
}

/** Nota de 0 a 10 em cinco estrelas. */
export function Stars({ grade }: { grade: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(grade / 2)));
  return (
    <span role="img" aria-label={`Nota ${num(grade)} de 10`} className="text-lg tracking-wider text-amber-300">
      {"★".repeat(filled)}<span className="text-white/20">{"★".repeat(5 - filled)}</span>
    </span>
  );
}

export function Empty({ children }: { children: string }) {
  return <p className="rounded-xl border border-dashed border-white/15 p-3 text-sm text-slate-300">{children}</p>;
}

/** Cartão grande de um assunto: emoji, título, frase simples e, se houver, barra ou estrelas. */
export function Topic({ emoji, title, children, pct, tone }: { emoji: string; title: string; children: React.ReactNode; pct?: number | null; tone?: Tone }) {
  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-black/20 p-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-200"><span aria-hidden="true" className="text-xl">{emoji}</span>{title}</p>
      <div className="text-base font-bold leading-snug text-white">{children}</div>
      {pct !== undefined && pct !== null && (
        <>
          <Meter pct={pct} label={title} />
          {tone && <p className={`text-sm font-semibold ${tone.text}`}><span aria-hidden="true">{tone.face} </span>{tone.word}</p>}
        </>
      )}
    </div>
  );
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export type TabItem<K extends string> = { key: K; emoji: string; label: string; value?: string };

/**
 * Botões grandes para alternar entre assuntos: só um assunto aparece por vez, para não inundar a vista.
 * Cada botão também mostra um resumo curto (ex.: "6 de 7 aulas"), então serve de painel de resumo.
 */
export function TabBar<K extends string>({ items, active, onChange, label }: { items: TabItem<K>[]; active: K; onChange: (k: K) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={on}
            aria-controls="tab-panel"
            data-testid={`tab-${t.key}`}
            onClick={() => onChange(t.key)}
            className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2 text-center ${on ? "border-amber-300 bg-amber-300/15 text-amber-100" : "border-white/10 bg-black/20 text-slate-200"}`}
          >
            <span aria-hidden="true" className="text-2xl">{t.emoji}</span>
            <span className="text-sm font-bold">{t.label}</span>
            {t.value && <span className="text-xs text-slate-300">{t.value}</span>}
          </button>
        );
      })}
    </div>
  );
}
