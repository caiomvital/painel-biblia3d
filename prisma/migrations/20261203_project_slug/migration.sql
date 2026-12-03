-- Endereço público dos jogos e trabalhos dos alunos. Só acrescenta: uma coluna opcional e uma tabela nova.
ALTER TABLE "Game" ADD COLUMN "slug" TEXT;
CREATE UNIQUE INDEX "Game_slug_key" ON "Game"("slug");

CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'SITE',
    "url" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "authorStudentId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");
CREATE INDEX "Project_createdByUserId_idx" ON "Project"("createdByUserId");
CREATE INDEX "Project_authorStudentId_idx" ON "Project"("authorStudentId");
