import type { SessionUser } from '@/lib/auth';
import { teacherStudentIds } from '@/lib/teacher-games';

/** Quem pode ver um jogo ainda não aprovado: a direção e o professor da turma do aluno autor. */
export async function canReviewGame(session: Pick<SessionUser, 'id' | 'role'> | null, game: { authorStudentId: string | null }): Promise<boolean> {
  if (!session) return false;
  if (session.role === 'DIRETOR') return true;
  if (session.role === 'PROFESSOR' && game.authorStudentId) return (await teacherStudentIds(session.id)).includes(game.authorStudentId);
  return false;
}
