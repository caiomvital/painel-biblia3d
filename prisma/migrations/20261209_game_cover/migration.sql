-- Capa (imagem) enviada junto com o jogo. So acrescenta duas colunas opcionais.
ALTER TABLE "Game" ADD COLUMN "coverImage" BYTEA;
ALTER TABLE "Game" ADD COLUMN "coverMime" TEXT;
