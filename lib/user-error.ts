/** Erro de preenchimento: a mensagem foi escrita para o usuário e pode ir para a tela (publicError a repassa). */
export class UserError extends Error {
  readonly expose = true;
}
