/** Lê a resposta como JSON. Se o servidor respondeu uma página de erro (HTML) — por exemplo durante uma atualização do site — devolve uma mensagem clara em vez de "Unexpected token '<'". */
export async function readJson(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      res.status >= 500 || /<html/i.test(text)
        ? "O sistema está atualizando. Tente de novo em instantes."
        : "Resposta inesperada do servidor. Tente de novo.",
    );
  }
}
