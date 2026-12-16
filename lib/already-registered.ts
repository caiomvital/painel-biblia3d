/** Diz onde o aluno já está, para o professor saber o que fazer (ele não vê alunos de turma de outro professor). */
export function alreadyRegisteredMessage(deactivated: boolean, classNames: string[]) {
  if (deactivated) return "Esse aluno já está cadastrado com esse telefone, mas está desativado. Peça à direção para reativar, em vez de cadastrar de novo.";
  if (classNames.length) return `Esse aluno já está cadastrado com esse telefone na turma ${classNames.join(", ")}. Se ele é da sua turma, peça à direção para mover, em vez de cadastrar de novo.`;
  return "Esse aluno já está cadastrado com esse telefone, sem turma. Peça à direção para matricular na sua turma, em vez de cadastrar de novo.";
}
