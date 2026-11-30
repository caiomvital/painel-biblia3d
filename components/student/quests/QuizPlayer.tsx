'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, CoinRise, useGameSound } from '@/components/ui/game';
import { quizBreakdown, POINTS_COMPLETE, POINTS_CORRECT, POINTS_WRONG } from '@/lib/quiz-points';
import { quizRewardSummary, type RewardSummaryData } from '@/lib/reward-summary';
import { kidsCall } from '../kids-api';
import { OptionTile } from './OptionTile';
import { DaviTutor } from '../guide/DaviGuide';
import { DAVI_QUIZ_INTRO } from '@/lib/davi-guide';
import { migalha } from '@/lib/migalhas';

type Review = { id: string; text: string; options: string[]; correctIndex: number; chosen: number | null };
type Question = { id: string; text: string; options: string[] };
type QuizState =
  | { available: false }
  | { available: true; completed: false; total: number; questions: Question[]; checked?: { index: number; chosen: number; correctIndex: number }[] }
  | { available: true; completed: true; score: number; total: number; pointsAwarded: number; review: Review[] };
type Result = { score: number; total: number; pointsAwarded: number; coinsAwarded: number; review: Review[] };

/**
 * Desafio em formato de jogo: abre direto na primeira pergunta, uma de cada vez. Ao concluir, as moedas "sobem"
 * pergunta por pergunta (1 por responder, 5 por acerto) e depois o bônus por concluir, e então vem a Tela de Resultado.
 */
export function QuizPlayer({ kind, emptyText, onDone, onError, onReward, onExit, onPlaying }: {
  kind: 'daily' | 'weekly'; emptyText: string; onDone: () => void; onError: (m: string) => void;
  onReward?: (s: RewardSummaryData) => void;
  /** Terminou de contar os pontos: sai do Desafio (a Tela de Resultado aparece por cima do início). */
  onExit?: () => void;
  /** Avisa se a criança está no meio do desafio (o botão de voltar ao início some). */
  onPlaying?: (playing: boolean) => void;
}) {
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  // resposta já conferida na hora, por pergunta: a criança vê certo ou errado antes de seguir
  const [feedback, setFeedback] = useState<Record<number, { chosen: number; correctIndex: number }>>({});
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<'play' | 'reveal' | 'review'>('play');
  const { play } = useGameSound();
  const pendingRefresh = useRef(false);
  const wrongRun = useRef(0); // erros seguidos (migalhinha: o Lofi anima quem errou duas vezes)
  const onDoneRef = useRef(onDone);
  const onExitRef = useRef(onExit);
  useEffect(() => { onDoneRef.current = onDone; onExitRef.current = onExit; }, [onDone, onExit]);
  // se a criança sair no meio da animação, os pontos já creditados ainda aparecem no topo
  const onPlayingRef = useRef(onPlaying);
  useEffect(() => { onPlayingRef.current = onPlaying; }, [onPlaying]);
  const playing = !!quiz && quiz.available && !quiz.completed && (phase === 'play' || phase === 'reveal');
  useEffect(() => { onPlayingRef.current?.(playing); }, [playing]);
  useEffect(() => () => onPlayingRef.current?.(false), []);
  useEffect(() => () => { if (pendingRefresh.current) onDoneRef.current(); }, []);

  useEffect(() => {
    let alive = true;
    onError('');
    kidsCall(`/api/kids/quiz?kind=${kind}`).then((q: QuizState) => {
      if (!alive) return;
      setQuiz(q);
      if (q.available && !q.completed) {
        const fb: Record<number, { chosen: number; correctIndex: number }> = {};
        const ans: number[] = new Array(q.total).fill(-1);
        for (const c of q.checked ?? []) { fb[c.index] = { chosen: c.chosen, correctIndex: c.correctIndex }; ans[c.index] = c.chosen; }
        setAnswers(ans); setFeedback(fb);
        setStep(Math.min(q.total - 1, (q.checked ?? []).length)); // retoma na primeira pergunta ainda sem resposta
      }
      if (q.available && q.completed) setPhase('review');
    }).catch((e) => { if (alive) onError(e instanceof Error ? e.message : 'Erro.'); });
    return () => { alive = false; };
  }, [kind, onError]);

  // Como jogo: tocou na resposta, já confere. Não há botão de avançar nem de voltar.
  const answer = async (choice: number) => {
    if (checking || feedback[step]) return;
    setAnswers((a) => a.map((v, i) => (i === step ? choice : v)));
    setChecking(true); onError('');
    try {
      const r: { chosen: number; correct: boolean; correctIndex: number } = await kidsCall('/api/kids/quiz', 'POST', { kind, check: true, index: step, choice });
      setFeedback((f) => ({ ...f, [step]: { chosen: r.chosen, correctIndex: r.correctIndex } }));
      setAnswers((a) => a.map((v, i) => (i === step ? r.chosen : v)));
      play(r.correct ? 'success' : 'buzz');
      wrongRun.current = r.correct ? 0 : wrongRun.current + 1;
      if (wrongRun.current === 2) migalha('erros');
    } catch (e) {
      setAnswers((a) => a.map((v, i) => (i === step ? -1 : v))); // deixa tocar de novo
      onError(e instanceof Error ? e.message : 'Erro.');
    } finally { setChecking(false); }
  };

  const send = async () => {
    setSending(true); setSendError(false); onError('');
    try {
      const r: Result & { completed: true } = await kidsCall('/api/kids/quiz', 'POST', { kind, answers });
      pendingRefresh.current = true;
      setResult(r); setShown(0); setPhase('reveal');
    } catch (e) { setSendError(true); onError(e instanceof Error ? e.message : 'Erro.'); } finally { setSending(false); }
  };
  const sendRef = useRef(send);
  useEffect(() => { sendRef.current = send; });

  // depois de mostrar se acertou, passa sozinho para a próxima (na última, manda tudo e mostra os pontos)
  useEffect(() => {
    if (phase !== 'play' || !quiz || !quiz.available || quiz.completed || sending || sendError) return;
    const f = feedback[step];
    if (!f) return;
    const lastQuestion = step === quiz.total - 1;
    const t = setTimeout(() => { if (lastQuestion) void sendRef.current(); else setStep((n) => n + 1); }, f.chosen === f.correctIndex ? 1200 : 2600);
    return () => clearTimeout(t);
  }, [phase, quiz, step, feedback, sending, sendError]);

  const finishReveal = useCallback(() => {
    if (result) {
      const reward = quizRewardSummary(result);
      if (reward) onReward?.(reward); // antes do recarregamento
      if (result.total >= 3 && result.review.every((r) => r.chosen === r.correctIndex)) migalha('perfeito');
    }
    pendingRefresh.current = false;
    onDoneRef.current();
    onExitRef.current?.(); // sem tela de descrição: vai direto para o início
  }, [result, onReward]);

  // revela uma linha por vez (pergunta 1, 2, ... e por fim o bônus por concluir)
  useEffect(() => {
    if (phase !== 'reveal' || !result) return;
    const rows = result.total + 1;
    const t = setTimeout(() => {
      if (shown < rows) { setShown((n) => n + 1); play('coin'); } else finishReveal();
    }, shown === 0 ? 500 : shown < rows ? 850 : 1100);
    return () => clearTimeout(t);
  }, [phase, result, shown, play, finishReveal]);

  if (!quiz) return <Card data-testid={`quiz-${kind}`}><p role="status" className="text-game-ink-dim">Carregando…</p></Card>;
  if (!quiz.available) return <Card data-testid={`quiz-${kind}`}><p className="text-game-ink-dim">{emptyText}</p></Card>;

  if (phase === 'reveal' && result) {
    const flags = result.review.map((r) => r.chosen === r.correctIndex);
    const b = quizBreakdown(flags);
    return (
      <Card title="Contando seus pontos" data-testid={`quiz-${kind}`}>
        <ul className="space-y-2" aria-live="polite">
          {b.perQuestion.slice(0, Math.min(shown, result.total)).map((pts, i) => (
            <li key={i} className="relative flex items-center justify-between rounded-game border-2 border-game-line bg-game-surface-2 px-4 py-3">
              <span>Pergunta {i + 1} {flags[i] ? '✔' : '✘'}</span>
              <span className={`font-[family-name:var(--font-game-title)] text-2xl ${flags[i] ? 'text-game-success' : 'text-game-ink-dim'}`}>+{pts}</span>
              <CoinRise count={flags[i] ? 6 : 2} />
            </li>
          ))}
          {shown > result.total && b.completion > 0 && (
            <li className="relative flex items-center justify-between rounded-game border-2 border-game-primary bg-game-surface-2 px-4 py-3">
              <span className="font-semibold">Você concluiu!</span>
              <span className="font-[family-name:var(--font-game-title)] text-2xl text-game-primary">+{b.completion}</span>
              <CoinRise count={9} />
            </li>
          )}
        </ul>
      </Card>
    );
  }

  if (phase === 'review') {
    // Desafio já feito (voltou ao abrir): só um aviso curto. As respostas e a descrição das perguntas não aparecem mais.
    return (
      <Card title={kind === 'daily' ? 'Desafio do dia' : 'Desafio da semana'} tone="success" data-testid={`quiz-${kind}`}>
        <p className="text-xl font-semibold text-game-primary">Desafio feito! 🎉</p>
        <p className="mt-1 text-game-ink-dim">{kind === 'daily' ? 'Volte amanhã para um novo desafio!' : 'Volte na próxima semana!'}</p>
      </Card>
    );
  }

  if (quiz.available && !quiz.completed) {
    const q = quiz.questions[step];
    const fb = feedback[step];
    const right = !!fb && fb.chosen === fb.correctIndex;
    return (
      <section aria-label={kind === 'daily' ? 'Desafio do dia' : 'Desafio da semana'} data-testid={`quiz-${kind}`}
        className="rounded-[1.75rem] border-[3px] border-[#7c4dff] bg-gradient-to-b from-[#2b2a82] to-[#1c1b5e] p-3 shadow-[0_0_24px_rgb(124_77_255/0.35)]">
        {step === 0 && !fb && <DaviTutor text={DAVI_QUIZ_INTRO} mood="feliz" className="mb-3" />}
        {step === 0 && !fb && (
          <p className="mb-3 text-sm text-game-ink-dim">
            Ganhe pontos e fichas: {POINTS_WRONG} ponto por responder, {POINTS_CORRECT} por acertar e {POINTS_COMPLETE} por concluir!
          </p>
        )}
        <span className="mb-1 inline-block rounded-full border-2 border-[#b79bff] bg-gradient-to-b from-[#8d5cf0] to-[#5a2fc4] px-3 py-0.5 text-sm font-bold text-white">Pergunta {step + 1}</span>
        <fieldset key={q.id} className="space-y-2" disabled={!!fb || checking}>
          <legend className="mb-2 text-lg font-bold">{q.text}</legend>
          {q.options.map((opt, oi) => {
            const state = !fb ? undefined : oi === fb.correctIndex ? 'right' : oi === fb.chosen ? 'wrong' : 'other';
            return (
              <OptionTile key={oi} look="quiz" type="radio" name={`${kind}-q${step}`} checked={answers[step] === oi} state={state}
                onChange={() => void answer(oi)}>{opt}</OptionTile>
            );
          })}
        </fieldset>
        {fb && (
          <p role="status" data-testid="quiz-feedback" className={`mt-3 rounded-game border-2 px-4 py-3 text-lg font-semibold ${right ? 'border-game-success text-game-success' : 'border-game-danger text-game-ink'}`}>
            {right ? '✔ Acertou! Muito bem!' : `✘ Quase! A resposta certa é: ${q.options[fb.correctIndex]}`}
          </p>
        )}
        {sendError && (
          // só aparece se a internet falhou na hora de mandar as respostas
          <div className="sticky bottom-[4.75rem] z-10 -mx-1 mt-4 rounded-game bg-game-surface px-1 py-2" data-testid="quiz-actions">
            <Button size="lg" className="w-full" disabled={sending} onClick={() => void send()}>{sending ? 'Enviando…' : 'Tentar de novo'}</Button>
          </div>
        )}
      </section>
    );
  }
  return null;
}
