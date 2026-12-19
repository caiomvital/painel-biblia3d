"use client";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/game";
import { readJson } from "@/lib/read-json";

const onHash = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };

export default function RedefinirSenha() {
  // null no servidor; no navegador, o que vem depois do "#"
  const token = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError("As duas senhas estão diferentes."); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error);
      setDone(data.message);
      window.history.replaceState(null, "", "/redefinir");
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  const field = "mt-1 min-h-14 w-full rounded-game border-2 border-game-line bg-game-bg px-4 text-lg text-game-ink focus:border-game-primary focus:outline-none";
  return (
    <main className="login-tema mx-auto w-full max-w-md p-4 pt-10 font-[family-name:var(--font-game-body)] text-game-ink" data-testid="reset-screen">
      <div className="rounded-game-lg border-2 border-game-line bg-game-surface p-5 shadow-2xl">
        <h1 className="mb-4 font-[family-name:var(--font-game-title)] text-2xl uppercase tracking-wide">Criar senha nova</h1>
        {error && <p role="alert" className="mb-4 rounded-game border-2 border-game-danger bg-game-bg p-3 font-semibold">{error}</p>}
        {done ? (
          <p role="status" className="mb-4 rounded-game border-2 border-game-success bg-game-bg p-3 font-semibold">{done}</p>
        ) : token === "" ? (
          <p className="mb-4">Abra o link que chegou no seu e-mail.</p>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <label className="block font-semibold">Senha nova (5 caracteres ou mais)
              <PasswordInput className={field} autoComplete="new-password" required minLength={5} value={password} onChange={(e) => setPassword(e.target.value)} data-testid="reset-password" />
            </label>
            <label className="block font-semibold">Repita a senha nova
              <PasswordInput className={field} autoComplete="new-password" required minLength={5} value={confirm} onChange={(e) => setConfirm(e.target.value)} data-testid="reset-confirm" />
            </label>
            <Button type="submit" size="lg" disabled={busy || !token} className="w-full">{busy ? "Salvando…" : "Salvar senha"}</Button>
          </form>
        )}
        <p className="mt-4 text-center"><a href="/" className="underline">Ir para a tela de entrada</a></p>
      </div>
    </main>
  );
}
