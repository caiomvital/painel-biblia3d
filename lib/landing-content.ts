// Conteúdo da página de entrada (antes do login, só no computador).
// Para publicar um item, preencha `href` (link) e, se quiser, `image`, `price` e troque `soon` para false.
// Enquanto `soon` for true, o cartão mostra "Em breve" e não leva a lugar nenhum.

export type LandingItem = {
  id: string;
  title: string;
  text: string;
  icon: string;
  soon: boolean;
  /** Para onde o cartão leva quando publicado (WhatsApp, site de compra, etc.). */
  href?: string;
  /** Caminho de uma imagem em /public (opcional). */
  image?: string;
  /** Ex.: "R$ 59,90" (opcional). */
  price?: string;
};

export const LANDING_ANNOUNCEMENTS: LandingItem[] = [
  { id: "novidades", title: "Novidades da Fuctura", text: "Avisos, matrículas abertas e eventos da escola.", icon: "📣", soon: true },
  { id: "cursos", title: "Cursos e turmas", text: "Conheça os cursos e as próximas turmas.", icon: "🎓", soon: true },
];

export const LANDING_PRODUCTS: LandingItem[] = [
  { id: "camiseta", title: "Camiseta Bíblia 3D", text: "A camiseta oficial do curso.", icon: "👕", soon: true },
  { id: "produto-2", title: "Novos produtos", text: "Mais itens da Fuctura Kids a caminho.", icon: "🎁", soon: true },
  { id: "produto-3", title: "Material do curso", text: "Livros e materiais para a turma.", icon: "📚", soon: true },
];

export const LANDING_CONTACTS: LandingItem[] = [
  { id: "whatsapp", title: "WhatsApp", text: "Fale com a equipe da Fuctura.", icon: "💬", soon: true },
  { id: "email", title: "E-mail", text: "Dúvidas, matrículas e parcerias.", icon: "✉️", soon: true },
];
