import { query } from '@/database/db';
import { Question as AppQuestion, QuestionsByCategory } from './questions';

// Convert database question to app question format
function dbQuestionToAppQuestion(dbQuestion: any): AppQuestion {
  return {
    question: dbQuestion.question,
    correctAnswer: dbQuestion.correct_answer,
    difficulty: dbQuestion.difficulty,
    hint: dbQuestion.hint || undefined,
    order: dbQuestion.order_index,
  };
}

// Load all questions from database grouped by category
export async function loadQuestionsFromDB(): Promise<QuestionsByCategory> {
  try {
    const result = await query(`
      SELECT 
        q.id,
        q.category_id,
        c.name as category_name,
        q.question,
        q.correct_answer,
        q.difficulty,
        q.hint,
        q.order_index,
        q.is_custom
      FROM questions q
      JOIN categories c ON q.category_id = c.id
      ORDER BY c.name, q.order_index, q.id
    `);

    const questionsByCategory: QuestionsByCategory = {};

    for (const row of result.rows) {
      const categoryName = row.category_name as string;
      if (!questionsByCategory[categoryName]) {
        questionsByCategory[categoryName] = [];
      }
      questionsByCategory[categoryName].push(dbQuestionToAppQuestion(row));
    }

    return questionsByCategory;
  } catch (error) {
    console.error('Error loading questions from database:', error);
    // Return empty object on error - fallback to hardcoded questions
    return {} as QuestionsByCategory;
  }
}

// Get questions for a specific category
export async function getQuestionsByCategory(category: string): Promise<AppQuestion[]> {
  try {
    const result = await query(`
      SELECT 
        q.question,
        q.correct_answer,
        q.difficulty,
        q.hint,
        q.order_index
      FROM questions q
      JOIN categories c ON q.category_id = c.id
      WHERE c.name = $1
      ORDER BY q.order_index, q.id
    `, [category]);

    return result.rows.map(dbQuestionToAppQuestion);
  } catch (error) {
    console.error(`Error loading questions for category ${category}:`, error);
    return [];
  }
}

// Get a random question from a category
export async function getRandomQuestion(category: string): Promise<AppQuestion | null> {
  try {
    const result = await query(`
      SELECT 
        q.question,
        q.correct_answer,
        q.difficulty,
        q.hint,
        q.order_index
      FROM questions q
      JOIN categories c ON q.category_id = c.id
      WHERE c.name = $1
      ORDER BY RANDOM()
      LIMIT 1
    `, [category]);

    if (result.rows.length === 0) {
      return null;
    }

    return dbQuestionToAppQuestion(result.rows[0]);
  } catch (error) {
    console.error(`Error getting random question for category ${category}:`, error);
    return null;
  }
}

// Get question by ID
export async function getQuestionById(questionId: number): Promise<AppQuestion | null> {
  try {
    const result = await query(`
      SELECT 
        q.question,
        q.correct_answer,
        q.difficulty,
        q.hint,
        q.order_index
      FROM questions q
      WHERE q.id = $1
    `, [questionId]);

    if (result.rows.length === 0) {
      return null;
    }

    return dbQuestionToAppQuestion(result.rows[0]);
  } catch (error) {
    console.error(`Error getting question ${questionId}:`, error);
    return null;
  }
}
