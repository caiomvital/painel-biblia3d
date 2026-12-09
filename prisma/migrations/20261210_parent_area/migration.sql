-- Área dos pais: avaliação do aluno (uma por aluno) e avisos por turma/escola. Só cria tabelas novas.
CREATE TABLE "StudentEvaluation" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "items" TEXT[],
    "authorUserId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentEvaluation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentEvaluation_studentId_key" ON "StudentEvaluation"("studentId");

ALTER TABLE "StudentEvaluation" ADD CONSTRAINT "StudentEvaluation_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ParentNotice" (
    "id" TEXT NOT NULL,
    "classId" TEXT,
    "title" TEXT NOT NULL,
    "items" TEXT[],
    "authorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentNotice_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ParentNotice_classId_createdAt_idx" ON "ParentNotice"("classId", "createdAt");
CREATE INDEX "ParentNotice_createdAt_idx" ON "ParentNotice"("createdAt");

ALTER TABLE "ParentNotice" ADD CONSTRAINT "ParentNotice_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
