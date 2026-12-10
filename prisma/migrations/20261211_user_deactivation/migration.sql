-- Desativar em vez de apagar: aluno ou professor desativado não entra mais, mas o histórico fica guardado. Só acrescenta uma coluna opcional.
ALTER TABLE "User" ADD COLUMN "deactivatedAt" TIMESTAMP(3);
