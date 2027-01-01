-- Tarefas de estudo (fase 2): só acrescenta tabelas novas, não altera nem apaga dado existente.
CREATE TYPE "TaskStatus" AS ENUM ('TAKEN', 'SUBMITTED', 'APPROVED', 'RETURNED');

CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "minMinutes" INTEGER NOT NULL,
    "rewardCoins" INTEGER NOT NULL,
    "classId" TEXT,
    "createdById" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TaskSubmission" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'TAKEN',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "secondsStudied" INTEGER NOT NULL DEFAULT 0,
    "lastPingAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "note" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    CONSTRAINT "TaskSubmission_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Task_classId_active_idx" ON "Task"("classId", "active");
CREATE UNIQUE INDEX "TaskSubmission_taskId_studentId_key" ON "TaskSubmission"("taskId", "studentId");
CREATE INDEX "TaskSubmission_studentId_idx" ON "TaskSubmission"("studentId");
CREATE INDEX "TaskSubmission_status_idx" ON "TaskSubmission"("status");

ALTER TABLE "Task" ADD CONSTRAINT "Task_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskSubmission" ADD CONSTRAINT "TaskSubmission_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskSubmission" ADD CONSTRAINT "TaskSubmission_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
