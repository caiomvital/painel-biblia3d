import { prisma } from "@/lib/prisma";

const MAX_COVER_BYTES = 400_000;
const TYPES: Record<string, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8,
  "image/png": (b) => b[0] === 0x89 && b.toString("latin1", 1, 4) === "PNG",
  "image/webp": (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
};

/** Lê a capa enviada (data URL de uma imagem pequena). Sem capa devolve null; capa inválida lança erro com o motivo. */
export function parseCover(value: unknown): { data: Buffer; mime: string } | null {
  if (value === undefined || value === null || value === "") return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(value));
  if (!m) throw new Error("A imagem precisa ser PNG, JPG ou WEBP.");
  const data = Buffer.from(m[2], "base64");
  if (data.length < 100) throw new Error("A imagem está vazia.");
  if (data.length > MAX_COVER_BYTES) throw new Error("A imagem é grande demais (máximo de 400 KB depois de reduzida).");
  if (!TYPES[m[1]](data)) throw new Error("A imagem não parece um arquivo de imagem válido.");
  return { data, mime: m[1] };
}

/** Guarda a capa no jogo e aponta o cartão para ela. */
export async function saveCover(gameId: string, cover: { data: Buffer; mime: string } | null) {
  if (!cover) return;
  await prisma.game.update({
    where: { id: gameId },
    data: { coverImage: new Uint8Array(cover.data), coverMime: cover.mime, coverUrl: `/api/games/${gameId}/cover` },
  });
}
