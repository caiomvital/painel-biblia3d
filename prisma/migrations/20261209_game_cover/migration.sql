-- Capa (imagem) enviada junto com o jogo ou o site. So acrescenta colunas opcionais.
ALTER TABLE "Game" ADD COLUMN "coverImage" BYTEA;
ALTER TABLE "Game" ADD COLUMN "coverMime" TEXT;
ALTER TABLE "Project" ADD COLUMN "coverImage" BYTEA;
ALTER TABLE "Project" ADD COLUMN "coverMime" TEXT;
