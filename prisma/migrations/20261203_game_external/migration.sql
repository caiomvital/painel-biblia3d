-- Jogos que rodam fora do painel (link + capa). Só acrescenta duas colunas opcionais.
ALTER TABLE "Game" ADD COLUMN "externalUrl" TEXT;
ALTER TABLE "Game" ADD COLUMN "coverUrl" TEXT;
