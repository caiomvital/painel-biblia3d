-- Contas convidadas (login "convidado.…"): hora do 1º acesso, para valerem 24 h a partir dela. Nulo = ainda não entrou.
ALTER TABLE "User" ADD COLUMN "guestStartedAt" TIMESTAMP(3);
