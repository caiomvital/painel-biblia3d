-- Conta de teste (usuário) e turma de teste: ficam fora das contagens e do ranking, mas continuam funcionando.
ALTER TABLE "User" ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Class" ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT false;

-- Marca o que já existe como teste: logins teste.*, convidado.teste e as contas "*.aluno" dos professores (aluno de verdade entra pelo telefone, nunca assim).
UPDATE "User" SET "isTest" = true
 WHERE role = 'ALUNO' AND (email LIKE 'teste.%' OR email = 'convidado.teste' OR email LIKE '%.aluno');
UPDATE "Class" SET "isTest" = true WHERE name ILIKE 'Teste %';
