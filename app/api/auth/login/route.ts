import { operationalLog } from '@/lib/operational-log';
import { publicError } from '@/lib/operational-log';
import { takeLoginAttempt, clearLoginAttempts, ipBlocked, recordIpFailure } from '@/lib/login-limiter';
import { loginLimiterKey } from '@/lib/phone';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { authSecret } from '@/lib/production-config';
import { DEMO_COOKIE, DEMO_HOURS, isDemoEmail, isSharedDemoEmail } from '@/lib/demo';
import { prisma } from '@/lib/prisma';
import { usedSecondsToday, usageStatus, recordUsage, limitSecondsFor } from '@/lib/usage-limit';
import { awardDailyLoginXp } from '@/lib/academic-service';
import { touchStreak } from '@/lib/chest-service';
import { verifyPassword, createSessionToken, setSessionCookie, SessionUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;
    // qual botão da tela inicial a pessoa usou (opcional): Aluno só entra conta de aluno; Professor só entra conta de adulto
    const audience = body.audience === 'ALUNO' || body.audience === 'PROFESSOR' ? body.audience : null;

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password || email.length > 254 || password.length > 1024) {
      return NextResponse.json(
        { error: 'Login e senha são obrigatórios para acessar a plataforma.' },
        { status: 400 }
      );
    }

    const clientIp = req.headers.get('x-real-ip') ?? '';
    if (clientIp && ipBlocked(clientIp)) { operationalLog('auth.login.ip_rate_limited'); return NextResponse.json({error:'Muitas tentativas. Tente novamente mais tarde.'},{status:429,headers:{'Retry-After':'600'}}); }
    const normalizedEmail = email.trim().toLowerCase();
    // Telefone em qualquer formato (com ou sem parênteses, espaços, traços) conta no MESMO limite.
    const limiterKey = loginLimiterKey(normalizedEmail);
    if (!takeLoginAttempt(limiterKey)) { operationalLog('auth.login.rate_limited'); return NextResponse.json({error:'Muitas tentativas. Tente novamente mais tarde.'},{status:429,headers:{'Retry-After':'600'}}); }

    // 1. Buscar User pelo email via Prisma
    const userInclude = {
      student: true,
      teacher: true,
      director: true,
      registration: { select: { status: true } },
    } as const;
    let user: any = null;
    const phoneOnly = normalizedEmail.replace(/[\s().-]/g, '');
    if (/^\d{8,9}$/.test(phoneOnly) || /^\d{10,11}$/.test(phoneOnly)) {
      // Login da criança: telefone do responsável + senha. Vários filhos => pergunta quem está entrando.
      // O login é digitado só com os 8 últimos dígitos (sem o 81); o telefone completo, com DDD, continua valendo.
      // 9 dígitos (com o 9, sem DDD): vale pelos 8 últimos (995474295)
      // 10 ou 11 dígitos: mesmo DDD e mesmos 8 últimos dígitos, então vale com ou sem o 9 (81995474295 ou 8195474295)
      const where = phoneOnly.length <= 9 ? { endsWith: phoneOnly.slice(-8) } : { startsWith: phoneOnly.slice(0, 2), endsWith: phoneOnly.slice(-8) };
      const kids = await prisma.user.findMany({ where: { student: { guardianPhone: where } }, include: userInclude });
      const matches: any[] = [];
      for (const kid of kids) {
        if (kid.passwordHash && (await verifyPassword(password, kid.passwordHash))) matches.push(kid);
      }
      // Filho desativado não entra nem aparece na pergunta "quem está entrando?" (irmãos ativos continuam).
      if (matches.length > 0 && matches.every((m) => m.deactivatedAt)) {
        return NextResponse.json({ error: 'Esta conta está desativada. Fale com a escola.' }, { status: 403 });
      }
      for (let i = matches.length - 1; i >= 0; i--) if (matches[i].deactivatedAt) matches.splice(i, 1);
      if (matches.length === 1) user = matches[0];
      else if (matches.length > 1) {
        const chosen = typeof body.studentUserId === 'string' ? matches.find((m) => m.id === body.studentUserId) : undefined;
        if (!chosen) {
          return NextResponse.json({ choose: matches.map((m) => ({ id: m.id, name: String(m.name).split(' ')[0] })) });
        }
        user = chosen;
      }
    } else {
      user = await prisma.user.findUnique({ where: { email: normalizedEmail }, include: userInclude });
    }

    // Se o usuário não foi localizado no PostgreSQL, rejeitar com 401
    if (!user) {
      recordIpFailure(clientIp);
      return NextResponse.json(
        { error: 'Credenciais inválidas. Verifique seu login e senha.' },
        { status: 401 }
      );
    }

    // 2. Validar passwordHash com bcrypt.compare (sem bypass, sem senhas curinga, sem fallback)
    if (!user.passwordHash) {
      recordIpFailure(clientIp);
      return NextResponse.json(
        { error: 'Credenciais inválidas. Verifique seu login e senha.' },
        { status: 401 }
      );
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
      recordIpFailure(clientIp);
      return NextResponse.json(
        { error: 'Credenciais inválidas. Verifique seu login e senha.' },
        { status: 401 }
      );
    }

    if (user.deactivatedAt) {
      return NextResponse.json({ error: 'Esta conta está desativada. Fale com a escola.' }, { status: 403 });
    }
    if (user.registration && user.registration.status !== 'APPROVED') {
      return NextResponse.json({ error: 'Seu cadastro ainda não foi aprovado.' }, { status: 403 });
    }
    clearLoginAttempts(limiterKey);
    // só depois da senha conferida (não revela o tipo da conta a quem não sabe a senha); nada é gravado nem a sessão é aberta
    if (audience === 'ALUNO' && user.role !== 'ALUNO') return NextResponse.json({ error: 'Esta conta é de professor ou da direção. Volte e use o botão Professor.' }, { status: 403 });
    if (audience === 'PROFESSOR' && user.role === 'ALUNO') return NextResponse.json({ error: 'Esta conta é de aluno. Volte e use o botão Aluno.' }, { status: 403 });
    // Conta de demonstração (convidados): 24 horas a partir do 1º acesso deste navegador; passou, o login não abre mais aqui.
    const demo = isDemoEmail(user.email);
    let demoExpiresAt: number | undefined;
    if (demo && !isSharedDemoEmail(user.email)) {
      // Conta convidada criada pela direção: as 24 h contam da 1ª entrada da própria conta (a direção pode reiniciar).
      let start = user.guestStartedAt;
      if (!start) {
        const first = new Date();
        const claimed = await prisma.user.updateMany({ where: { id: user.id, guestStartedAt: null }, data: { guestStartedAt: first } });
        start = claimed.count ? first : (await prisma.user.findUnique({ where: { id: user.id }, select: { guestStartedAt: true } }))?.guestStartedAt ?? first;
      }
      const end = Math.floor(start.getTime() / 1000) + DEMO_HOURS * 3600;
      if (Math.floor(Date.now() / 1000) > end) return NextResponse.json({ error: 'O acesso de demonstração terminou (valia 24 horas). Fale com a equipe do Fuctura Kids para receber outro.' }, { status: 403 });
      demoExpiresAt = end;
    } else if (demo) {
      const jar = await cookies();
      const now = Math.floor(Date.now() / 1000);
      let start: number | null = null;
      const saved = jar.get(DEMO_COOKIE)?.value;
      if (saved) { try { const { payload } = await jwtVerify(saved, authSecret(), { algorithms: ['HS256'] }); if (typeof payload.start === 'number') start = payload.start; } catch { /* cookie inválido: conta como 1º acesso */ } }
      if (start === null) {
        start = now;
        jar.set(DEMO_COOKIE, await new SignJWT({ start }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('30d').sign(authSecret()),
          { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
      }
      if (now > start + DEMO_HOURS * 3600) return NextResponse.json({ error: 'O acesso de demonstração terminou (valia 24 horas). Fale com a equipe do Fuctura Kids para receber outro.' }, { status: 403 });
      demoExpiresAt = start + DEMO_HOURS * 3600;
    }
    // 3. Utilizar exclusivamente o role armazenado no User
    const studentId = user.student ? user.student.id : undefined;
    const teacherId = user.teacher ? user.teacher.id : undefined;
    const directorId = user.director ? user.director.id : undefined;

    // Limite de uso do aluno: 2h por dia e painel fechado das 21h às 6h (Recife). Conta de demonstração fica de fora.
    if (user.role === 'ALUNO' && studentId && !demo) {
      const status = usageStatus(await usedSecondsToday(studentId), new Date(), await limitSecondsFor(studentId));
      if (status.blocked) return NextResponse.json({ error: status.message }, { status: 403 });
      void recordUsage(studentId).catch((e) => operationalLog('auth.login.usage.failed', e));
    }

    let loginXpAwarded = 0;

    // FASE 10: Se for aluno, conceder XP de login diário atomicamente no PostgreSQL
    if (user.role === 'ALUNO' && studentId && !demo) {
      try {
        const xpResult = await awardDailyLoginXp(studentId);
        if (xpResult.awarded) {
          loginXpAwarded = xpResult.xpAmount;
        }
      } catch (e) {
        operationalLog('auth.login.xp.failed', e);
      }
    }

    // Sequência de dias seguidos (e baú dos marcos 3/7/14/30). Falha aqui nunca impede o login.
    if (user.role === 'ALUNO' && studentId && !demo) {
      try {
        await touchStreak(studentId);
      } catch (e) {
        operationalLog('auth.login.streak.failed', e);
      }
    }

    // 4. Emitir JWT com jose e manter cookie HTTP-Only biblia3d_session
    const sessionUser: SessionUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      studentId,
      teacherId,
      directorId,
      sessionVersion: user.sessionVersion,
    };

    const token = await createSessionToken(sessionUser, demoExpiresAt);
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: (user.role === 'ALUNO' || user.role === 'PROFESSOR') && user.mustChangePassword === true,
        accessPending: user.role === 'ALUNO' && user.student?.accessPending === true,
        profileCompleted: user.student?.profileCompleted === true,
      },
      loginXpAwarded,
    });
  } catch (error: any) {

    return NextResponse.json(
      { error: publicError(error, 'Erro interno no servidor de autenticação.', "auth.login.failed") },
      { status: 500 }
    );
  }
}
