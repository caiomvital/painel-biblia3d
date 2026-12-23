-- Jogo do aluno ligado a uma turma. Coluna nova opcional.
ALTER TABLE "Game" ADD COLUMN "classId" TEXT;
CREATE INDEX "Game_classId_idx" ON "Game"("classId");

-- Jogos ja cadastrados com aluno: ficam na turma do dia atual do aluno (a turma geral Biblia 3D nao conta como turma do dia).
UPDATE "Game" g
SET "classId" = (
  SELECT e."classId" FROM "Enrollment" e JOIN "Class" c ON c."id" = e."classId"
  WHERE e."studentId" = g."authorStudentId" AND e."status" = 'ACTIVE' AND c."code" <> 'B3D-ACAD'
  ORDER BY e."enrolledAt" ASC LIMIT 1
)
WHERE g."authorStudentId" IS NOT NULL AND g."classId" IS NULL;
