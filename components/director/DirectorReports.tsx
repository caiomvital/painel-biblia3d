'use client';
import { useEffect, useState } from 'react';
import { panelApi, panelButton, panelField } from '../layout/panel-ui';
import { ClassCharts } from '@/components/class-progress/ClassCharts';
type Report = { columns: string[]; rows: (string | number | null)[][]; note: string };
export function DirectorReports() {
  const [type, setType] = useState('attendance');
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [classId, setClassId] = useState(''); const [seasonId, setSeasonId] = useState('');
  const [threshold, setThreshold] = useState('75');
  const [options, setOptions] = useState<{ classes: { id: string; name: string }[]; seasons: { id: string; title: string }[] } | null>(null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ data: Report; params: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    panelApi<NonNullable<typeof options>>('/api/director/reports/options', { signal: controller.signal }).then(setOptions).catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, []);
  const isRoster = type === 'roster' || type === 'roster-check';
  async function generate(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setResult(null);
    const params = new URLSearchParams({ type, from, to, classId, seasonId, threshold }).toString();
    try { setResult({ data: await panelApi<Report>(`/api/director/reports?${params}`), params }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function download() {
    if (!result) return; setBusy(true); setError('');
    try {
      const response = await fetch(`/api/director/reports?${result.params}&format=csv`);
      if (!response.ok) throw new Error((await response.json()).error || 'Erro ao exportar.');
      const url = URL.createObjectURL(await response.blob()); const anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'fuctura-kids-relatorio.csv'; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  function printReport() {
    if (!result) return;
    const esc = (v: unknown) => String(v ?? '—').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const title = ({ roster: 'Alunos por turma', 'roster-check': 'Conferência de cadastro' } as Record<string, string>)[type] ?? 'Relatório';
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:12px Arial,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:0 0 4px}p{margin:0 0 12px;color:#444}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#eee}tr{break-inside:avoid}</style></head><body><h1>Fuctura Kids — ${esc(title)}</h1><p>${esc(result.data.note)} Gerado em ${esc(new Date().toLocaleString('pt-BR'))}.</p><table><thead><tr>${result.data.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${result.data.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
    const frame = document.createElement('iframe'); frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    frame.srcdoc = html; frame.onload = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => frame.remove(), 60000); };
    document.body.appendChild(frame);
  }
  return <section className="space-y-4">
    <form onSubmit={generate} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Relatório<select aria-label="Relatório" className={panelField} value={type} onChange={e => setType(e.target.value)}><option value="charts">Gráficos da turma (comparar e cruzar)</option><option value="attendance">Frequência por turma</option><option value="low-frequency">Alunos com baixa frequência</option><option value="auctions">Resultados dos leilões</option><option value="roster">Alunos por turma (com professor)</option><option value="roster-check">Conferência de cadastro (alertas)</option></select></label>
      {type !== 'charts' && <>
      {type === 'auctions' ? <label className="text-sm">Temporada<select aria-label="Temporada" className={panelField} value={seasonId} onChange={e => setSeasonId(e.target.value)}><option value="">Todas</option>{options?.seasons.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label> : type === 'roster-check' ? null : <label className="text-sm">Turma<select aria-label="Turma" className={panelField} value={classId} onChange={e => setClassId(e.target.value)}><option value="">Todas</option>{options?.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      {!isRoster && <><label className="text-sm">De<input type="date" className={panelField} value={from} onChange={e => setFrom(e.target.value)} /></label><label className="text-sm">Até<input type="date" className={panelField} value={to} onChange={e => setTo(e.target.value)} /></label></>}
      {type === 'low-frequency' && <label className="text-sm">Frequência abaixo de (%)<input className={panelField} type="number" min={0} max={100} value={threshold} onChange={e => setThreshold(e.target.value)} /></label>}
      <button disabled={busy} className={`${panelButton} self-end`}>{busy ? 'Gerando…' : 'Gerar relatório'}</button>
      </>}
    </form>
    {type === 'charts' && <ClassCharts />}
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {type !== 'charts' && result && <><p className="text-xs text-slate-400">{result.data.note}</p><p className="text-sm">{result.data.rows.length} registro(s). {isRoster ? 'Lista completa.' : 'Prévia de até 100 linhas.'}</p><div className="flex flex-wrap gap-2"><button disabled={busy} className={panelButton} onClick={download}>Exportar CSV completo</button>{isRoster && <button disabled={busy} className={panelButton} onClick={printReport} data-testid="report-print">Imprimir / salvar em PDF</button>}</div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{result.data.columns.map(column => <th className="whitespace-nowrap border-b border-slate-700 p-2" key={column}>{column}</th>)}</tr></thead><tbody>{result.data.rows.slice(0, isRoster ? 5000 : 100).map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="border-b border-slate-800 p-2">{cell ?? '—'}</td>)}</tr>)}</tbody></table></div></>}
  </section>;
}
