-- Tempo de uso diário por aluno (limite de 2h por dia e horário-limite). Só cria uma tabela nova.
CREATE TABLE "StudentDailyUsage" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL DEFAULT 0,
    "lastPingAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentDailyUsage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentDailyUsage_studentId_day_key" ON "StudentDailyUsage"("studentId", "day");

ALTER TABLE "StudentDailyUsage" ADD CONSTRAINT "StudentDailyUsage_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
