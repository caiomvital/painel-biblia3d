CREATE TABLE "StudentMessage" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "authorUserId" TEXT NOT NULL,
  "authorName" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "editedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StudentMessage_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "StudentMessage_studentId_createdAt_idx" ON "StudentMessage"("studentId", "createdAt");
CREATE INDEX "StudentMessage_authorUserId_createdAt_idx" ON "StudentMessage"("authorUserId", "createdAt");
