import { trackedChange } from '@/lib/panel-events';
import { publicError } from '@/lib/operational-log';
// app/api/director/teachers/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { hashPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recoveryEmailInput } from '@/lib/recovery-email-service';
import { MAX_PASSWORD } from '@/lib/password-rules';
import {
  createTeacherByDirector,
  updateTeacherByDirector,
  deleteTeacherByDirector,
  getDirectorDashboard,
} from '@/lib/academic-service';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  if (session.role !== 'DIRETOR') {
    return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  }

  try {
    const data = await getDirectorDashboard(session.id);
    return NextResponse.json({ teachers: data.teachers });
  } catch (error: any) {
    return NextResponse.json({ error: publicError(error, 'Erro ao listar professores.', "director.teachers.failed") }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  if (session.role !== 'DIRETOR') {
    return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { name, email, specialty, initialPassword } = body;

    if (!name || !email) {
      return NextResponse.json({ error: 'Nome e e-mail são obrigatórios.' }, { status: 400 });
    }

    const teacher = await trackedChange(session, "Professor criado", '', body.reason, () => createTeacherByDirector({ name, email, specialty, initialPassword }));
    return NextResponse.json({ success: true, teacher });
  } catch (error: any) {
    return NextResponse.json({ error: publicError(error, 'Erro ao criar professor.', "director.teachers.failed") }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  if (session.role !== 'DIRETOR') {
    return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { id, name, email, specialty } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID do professor é obrigatório.' }, { status: 400 });
    }

    const updated = await trackedChange(session, "Professor atualizado", id, body.reason, () => updateTeacherByDirector(id, { name, email, specialty }));
    if (!updated) {
      return NextResponse.json({ error: 'Professor não encontrado.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, teacher: updated });
  } catch (error: any) {
    return NextResponse.json({ error: publicError(error, 'Erro ao atualizar professor.', "director.teachers.failed") }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  if (session.role !== 'DIRETOR') {
    return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID do professor é obrigatório.' }, { status: 400 });
    }

    const removed = await trackedChange(session, "Professor excluído", id, searchParams.get('reason'), () => deleteTeacherByDirector(id));
    if (!removed) {
      return NextResponse.json({ error: 'Professor não encontrado.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Professor removido com sucesso.' });
  } catch (error: any) {
    return NextResponse.json({ error: publicError(error, 'Erro ao remover professor.', "director.teachers.failed") }, { status: 400 });
  }
}

/**
 * A direção redefine a senha de um professor: { id, newPassword }. A senha vira provisória (o professor precisa criar a dele
 * na próxima entrada) e quem estava logado com ela sai. A senha digitada não vai para o registro de alterações.
 */
export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'DIRETOR') return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });

  try {
    const body = await req.json();
    const id = String(body.id ?? '');
    const password = typeof body.newPassword === 'string' ? body.newPassword : '';
    if (!id) return NextResponse.json({ error: 'ID do professor é obrigatório.' }, { status: 400 });
    if (body.recoveryEmail !== undefined) {
      const recoveryEmail = recoveryEmailInput(body.recoveryEmail);
      const target = await prisma.teacher.findUnique({ where: { id }, select: { userId: true, user: { select: { name: true } } } });
      if (!target) return NextResponse.json({ error: 'Professor não encontrado.' }, { status: 404 });
      await trackedChange(session, 'E-mail de recuperação de professor alterado', id, body.reason, async () => {
        await prisma.user.update({ where: { id: target.userId }, data: { recoveryEmail } });
        return { id, name: target.user.name };
      });
      return NextResponse.json({ ok: true });
    }
    if (password.length < 5) return NextResponse.json({ error: 'A senha provisória precisa ter 5 caracteres ou mais.' }, { status: 400 });
    if (password.length > MAX_PASSWORD) return NextResponse.json({ error: 'Essa senha é grande demais. Use uma menor.' }, { status: 400 });

    const teacher = await prisma.teacher.findUnique({ where: { id }, select: { userId: true, user: { select: { name: true } } } });
    if (!teacher) return NextResponse.json({ error: 'Professor não encontrado.' }, { status: 404 });
    const passwordHash = await hashPassword(password);
    await trackedChange(session, 'Senha de professor redefinida', id, body.reason, async () => {
      await prisma.user.update({ where: { id: teacher.userId }, data: { passwordHash, mustChangePassword: true, sessionVersion: { increment: 1 } } });
      return { id, name: teacher.user.name };
    });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: publicError(error, 'Erro ao redefinir a senha.', 'director.teachers.failed') }, { status: error?.statusCode ?? 400 });
  }
}
