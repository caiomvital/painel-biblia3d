/** Regras da senha que a criança cria no primeiro acesso. Mensagens curtas e amigáveis. */
/** Só uma trava técnica contra abuso: na prática não há limite de tamanho. */
export const MAX_PASSWORD = 200;

export const MSG = {
  short: "A senha precisa ter pelo menos 5 letras ou números.",
  long: "Essa senha é grande demais. Use uma menor.",
  easy: "Essa senha é fácil de adivinhar. Escolha outra!",
  phone: "A senha não pode ser o telefone. Escolha outra!",
  login: "A senha não pode ser igual ao seu login. Escolha outra!",
  same: "Escolha uma senha diferente da antiga.",
} as const;

export interface PasswordContext {
  /** Telefone do responsável (login da criança). */
  phone?: string | null;
  /** Login da conta (ex.: "aluno"). */
  login?: string | null;
}

/** Devolve a mensagem do problema, ou null se a senha nova é aceitável. */
export function firstPasswordProblem(password: string, ctx: PasswordContext = {}): string | null {
  if (password.length < 5) return MSG.short;
  if (password.length > MAX_PASSWORD) return MSG.long;
  return null;
}

/** Senha padrão de aluno (cadastro pelo diretor e redefinição). Nunca é aceita como senha nova. */
export const DEFAULT_KID_PASSWORD = "tecnologia";

/** Dados gravados quando o diretor redefine a senha de um aluno: volta ao padrão E exige nova troca. */
export function directorResetData(passwordHash: string) {
  return { passwordHash, mustChangePassword: true, sessionVersion: { increment: 1 } } as const;
}
