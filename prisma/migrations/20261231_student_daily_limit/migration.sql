-- Limite diario de uso por aluno (opcional; nulo = padrao de 2 h). So acrescenta uma coluna.
ALTER TABLE "Student" ADD COLUMN "dailyLimitMinutes" INTEGER;
