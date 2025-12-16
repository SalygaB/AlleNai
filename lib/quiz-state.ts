import { Question } from "./questions"

export interface QuizState {
  category: string | null
  currentQuestionIndex: number
  answers: Array<{ questionIndex: number; userAnswer: string; isCorrect: boolean | null }>
  score: number
  streak: number
  isActive: boolean
  apiGeneratedQuestions?: Question[] // For random and custom modes
  previousQuestionTexts?: string[] // Track previous questions for API generation
  localQuestionsShown?: number // Track how many local questions have been shown (max 3)
  usingAPI?: boolean // Track if currently using API-generated questions
}

export function createInitialQuizState(): QuizState {
  return {
    category: null,
    currentQuestionIndex: 0,
    answers: [],
    score: 0,
    streak: 0,
    isActive: false,
  }
}

export function getCurrentQuestion(quizState: QuizState, questions: Question[]): Question | null {
  if (!quizState.isActive || quizState.currentQuestionIndex >= questions.length) {
    return null
  }
  return questions[quizState.currentQuestionIndex]
}

export function getProgress(quizState: QuizState, totalQuestions: number): number {
  return (quizState.currentQuestionIndex / totalQuestions) * 100
}

export function isQuizComplete(quizState: QuizState, totalQuestions: number): boolean {
  return quizState.currentQuestionIndex >= totalQuestions
}

