-- Trabalho do aluno ligado a uma turma. Coluna nova opcional.
ALTER TABLE "Project" ADD COLUMN "classId" TEXT;
CREATE INDEX "Project_classId_idx" ON "Project"("classId");

-- Trabalhos ja cadastrados: ficam na turma do dia atual do aluno (a turma geral Biblia 3D nao conta como turma do dia).
UPDATE "Project" p
SET "classId" = (
  SELECT e."classId" FROM "Enrollment" e JOIN "Class" c ON c."id" = e."classId"
  WHERE e."studentId" = p."authorStudentId" AND e."status" = 'ACTIVE' AND c."code" <> 'B3D-ACAD'
  ORDER BY e."enrolledAt" ASC LIMIT 1
)
WHERE p."authorStudentId" IS NOT NULL AND p."classId" IS NULL;
