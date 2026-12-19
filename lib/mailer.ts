import nodemailer from "nodemailer";

type Env = Record<string, string | undefined>;
/** Sem SMTP configurado a recuperação por e-mail fica desligada (o link nem aparece). */
export const mailConfigured = (env: Env = process.env) => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

export async function sendMail(to: string, subject: string, text: string) {
  const env = process.env;
  if (!mailConfigured(env)) throw new Error("SMTP não configurado.");
  const port = Number(env.SMTP_PORT || 465);
  const local = ["localhost", "127.0.0.1"].includes(env.SMTP_HOST!);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port, secure: port === 465,
    requireTLS: port !== 465 && !local, // nunca envia a senha da caixa em texto puro
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  await transport.sendMail({ from: env.SMTP_FROM || `Fuctura Kids <${env.SMTP_USER}>`, to, subject, text });
}
