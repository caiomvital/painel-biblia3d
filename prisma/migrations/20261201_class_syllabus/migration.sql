-- Conteúdo programático por turma. Só acrescenta (tabela nova).
CREATE TABLE "ClassSyllabusItem" (
    "id" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT NOT NULL,
    "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClassSyllabusItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ClassSyllabusItem_classId_orderIndex_idx" ON "ClassSyllabusItem"("classId", "orderIndex");
ALTER TABLE "ClassSyllabusItem" ADD CONSTRAINT "ClassSyllabusItem_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
