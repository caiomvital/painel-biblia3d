export type SyllabusModuleInput = { title: string; description: string | null; topics: string[] };

/** Valida e limpa o conteúdo programático enviado pelo professor ou pela direção. */
export function cleanSyllabus(body: unknown): SyllabusModuleInput[] {
  const list = (body as { modules?: unknown })?.modules;
  if (!Array.isArray(list)) throw new Error('Envie a lista de módulos.');
  if (list.length > 40) throw new Error('No máximo 40 módulos.');
  return list.map((raw, i) => {
    const m = raw as Record<string, unknown>;
    const title = String(m.title ?? '').trim();
    if (title.length < 3 || title.length > 80) throw new Error(`Módulo ${i + 1}: dê um título de 3 a 80 letras.`);
    const description = typeof m.description === 'string' ? m.description.trim().slice(0, 300) || null : null;
    const topics = (Array.isArray(m.topics) ? m.topics : [])
      .map((t) => String(t ?? '').trim().slice(0, 120))
      .filter(Boolean);
    if (topics.length > 20) throw new Error(`Módulo ${i + 1}: no máximo 20 tópicos.`);
    return { title, description, topics };
  });
}
