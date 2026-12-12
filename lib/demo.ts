/** Conta de demonstração dividida entre os convidados do evento: só para ver, 24 horas a partir do 1º acesso de cada navegador. */
export const DEMO_EMAIL = 'convidado.teste';
export const DEMO_HOURS = 24;
export const DEMO_COOKIE = 'b3d_demo';

/** Contas convidadas criadas pela direção: login "convidado.<nome>", 24 h a partir do 1º acesso da própria conta. */
export const GUEST_PREFIX = 'convidado.';

/** Qualquer conta de demonstração (a compartilhada e as convidadas): só leitura, sem limite de uso, conteúdo reduzido. */
export const isDemoEmail = (email: unknown): boolean => typeof email === 'string' && email.trim().toLowerCase().startsWith(GUEST_PREFIX);

/** A conta única dividida no evento: o relógio de 24 h é por navegador (cookie), não da conta. */
export const isSharedDemoEmail = (email: unknown): boolean => typeof email === 'string' && email.trim().toLowerCase() === DEMO_EMAIL;

/** Pedidos de gravação que o painel faz sozinho (toque, visita dos pais): na demo viram "ok" sem gravar nada. */
export const DEMO_SILENT_POSTS = ['/api/kids/tap', '/api/kids/parents-view'];

/** Na demo o convidado vê só um pedaço do conteúdo: poucas aulas e poucos tópicos de cada uma. */
export const DEMO_MAX_AULAS = 3;
export const DEMO_MAX_TOPICOS = 2;
