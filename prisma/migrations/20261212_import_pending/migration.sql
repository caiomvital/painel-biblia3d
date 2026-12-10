-- Pendências da importação de alunos por planilha. Só cria uma tabela nova.
CREATE TABLE "ImportPending" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "className" TEXT NOT NULL,
    "teacher" TEXT NOT NULL DEFAULT '',
    "guardianName" TEXT NOT NULL DEFAULT '',
    "birthDate" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL,
    "studentId" TEXT,
    "classId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportPending_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ImportPending_createdAt_idx" ON "ImportPending"("createdAt");
