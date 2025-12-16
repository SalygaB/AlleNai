import { query } from '@/database/db';
import { randomUUID } from 'crypto';

// Get or create user session
export async function getOrCreateSession(sessionId?: string): Promise<string> {
  if (!sessionId) {
    sessionId = randomUUID();
  }

  try {
    // Check if session exists
    const existing = await query(
      'SELECT session_id FROM user_sessions WHERE session_id = $1',
      [sessionId]
    );

    if (existing.rows.length === 0) {
      // Create new session
      await query(
        `INSERT INTO user_sessions (session_id, started_at, last_activity)
         VALUES ($1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [sessionId]
      );
    } else {
      // Update last activity
      await query(
        'UPDATE user_sessions SET last_activity = CURRENT_TIMESTAMP WHERE session_id = $1',
        [sessionId]
      );
    }

    return sessionId;
  } catch (error) {
    console.error('Error getting/creating session:', error);
    // Return session ID even if database fails
    return sessionId;
  }
}

// Create a quiz attempt
export async function createQuizAttempt(data: {
  sessionId: string;
  categoryId?: number;
  categoryName?: string;
  isApiGenerated?: boolean;
}): Promise<number | null> {
  try {
    const result = await query(
      `INSERT INTO quiz_attempts 
       (session_id, category_id, category_name, started_at, is_api_generated)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4)
       RETURNING id`,
      [data.sessionId, data.categoryId || null, data.categoryName || null, data.isApiGenerated || false]
    );

    return result.rows[0]?.id || null;
  } catch (error) {
    console.error('Error creating quiz attempt:', error);
    return null;
  }
}

// Update quiz attempt on completion
export async function completeQuizAttempt(
  attemptId: number,
  data: {
    totalQuestions: number;
    correctAnswers: number;
    score: number;
    streak: number;
    maxStreak: number;
  }
): Promise<void> {
  try {
    await query(
      `UPDATE quiz_attempts 
       SET completed_at = CURRENT_TIMESTAMP,
           total_questions = $1,
           correct_answers = $2,
           score = $3,
           streak = $4,
           max_streak = $5,
           is_completed = true
       WHERE id = $6`,
      [
        data.totalQuestions,
        data.correctAnswers,
        data.score,
        data.streak,
        data.maxStreak,
        attemptId,
      ]
    );

    // Update session statistics
    await query(
      `UPDATE user_sessions 
       SET total_quizzes = total_quizzes + 1,
           total_questions_answered = total_questions_answered + $1,
           total_correct_answers = total_correct_answers + $2,
           last_activity = CURRENT_TIMESTAMP
       WHERE session_id = (SELECT session_id FROM quiz_attempts WHERE id = $3)`,
      [data.totalQuestions, data.correctAnswers, attemptId]
    );
  } catch (error) {
    console.error('Error completing quiz attempt:', error);
  }
}

// Record an answer submission
export async function recordAnswerSubmission(data: {
  quizAttemptId: number;
  questionId?: number;
  questionText: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  score?: number;
  explanation?: string;
  difficulty?: number;
  timeTakenSeconds?: number;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO answer_submissions 
       (quiz_attempt_id, question_id, question_text, user_answer, correct_answer, 
        is_correct, score, explanation, difficulty, time_taken_seconds)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        data.quizAttemptId,
        data.questionId || null,
        data.questionText,
        data.userAnswer,
        data.correctAnswer,
        data.isCorrect,
        data.score || null,
        data.explanation || null,
        data.difficulty || null,
        data.timeTakenSeconds || null,
      ]
    );
  } catch (error) {
    console.error('Error recording answer submission:', error);
  }
}

// Record a chat message
export async function recordChatMessage(data: {
  sessionId: string;
  messageText: string;
  responseText?: string;
  sender: 'user' | 'ai';
}): Promise<void> {
  try {
    await query(
      `INSERT INTO chat_messages (session_id, message_text, response_text, sender)
       VALUES ($1, $2, $3, $4)`,
      [data.sessionId, data.messageText, data.responseText || null, data.sender]
    );

    // Update session chat message count
    await query(
      `UPDATE user_sessions 
       SET total_chat_messages = total_chat_messages + 1,
           last_activity = CURRENT_TIMESTAMP
       WHERE session_id = $1`,
      [data.sessionId]
    );
  } catch (error) {
    console.error('Error recording chat message:', error);
  }
}

// Update performance metrics
export async function updatePerformanceMetrics(data: {
  sessionId: string;
  categoryId?: number;
  categoryName?: string;
  totalQuestions: number;
  correctAnswers: number;
  averageScore: number;
  averageDifficulty: number;
  bestStreak: number;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO performance_metrics 
       (session_id, category_id, category_name, total_questions, correct_answers,
        average_score, average_difficulty, best_streak, last_updated)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
       ON CONFLICT (session_id, category_id) 
       DO UPDATE SET
         total_questions = performance_metrics.total_questions + $4,
         correct_answers = performance_metrics.correct_answers + $5,
         average_score = (performance_metrics.average_score * performance_metrics.total_questions + $6 * $4) / 
                         (performance_metrics.total_questions + $4),
         average_difficulty = (performance_metrics.average_difficulty * performance_metrics.total_questions + $7 * $4) / 
                              (performance_metrics.total_questions + $4),
         best_streak = GREATEST(performance_metrics.best_streak, $8),
         last_updated = CURRENT_TIMESTAMP`,
      [
        data.sessionId,
        data.categoryId || null,
        data.categoryName || null,
        data.totalQuestions,
        data.correctAnswers,
        data.averageScore,
        data.averageDifficulty,
        data.bestStreak,
      ]
    );
  } catch (error) {
    console.error('Error updating performance metrics:', error);
  }
}

// Record API usage
export async function recordApiUsage(data: {
  sessionId?: string;
  endpoint: string;
  requestType: string;
  requestData?: any;
  responseData?: any;
  statusCode?: number;
  responseTimeMs?: number;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO api_usage 
       (session_id, endpoint, request_type, request_data, response_data, status_code, response_time_ms)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        data.sessionId || null,
        data.endpoint,
        data.requestType,
        data.requestData ? JSON.stringify(data.requestData) : null,
        data.responseData ? JSON.stringify(data.responseData) : null,
        data.statusCode || null,
        data.responseTimeMs || null,
      ]
    );
  } catch (error) {
    console.error('Error recording API usage:', error);
  }
}

// Update pet statistics
export async function updatePetStats(data: {
  sessionId: string;
  lifetimeSeconds: number;
  deaths: number;
}): Promise<void> {
  try {
    await query(
      `UPDATE user_sessions 
       SET pet_lifetime_seconds = $1,
           pet_deaths = $2,
           last_activity = CURRENT_TIMESTAMP
       WHERE session_id = $3`,
      [data.lifetimeSeconds, data.deaths, data.sessionId]
    );
  } catch (error) {
    console.error('Error updating pet stats:', error);
  }
}

// Save custom question
export async function saveCustomQuestion(data: {
  sessionId: string;
  categoryId: number;
  question: string;
  correctAnswer: string;
  difficulty: number;
  hint?: string;
  orderIndex?: number;
}): Promise<number | null> {
  try {
    const result = await query(
      `INSERT INTO custom_questions 
       (session_id, category_id, question, correct_answer, difficulty, hint, order_index)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        data.sessionId,
        data.categoryId,
        data.question,
        data.correctAnswer,
        data.difficulty,
        data.hint || null,
        data.orderIndex || 0,
      ]
    );

    // Also add to main questions table
    await query(
      `INSERT INTO questions 
       (category_id, question, correct_answer, difficulty, hint, order_index, is_custom)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT DO NOTHING`,
      [
        data.categoryId,
        data.question,
        data.correctAnswer,
        data.difficulty,
        data.hint || null,
        data.orderIndex || 0,
      ]
    );

    return result.rows[0]?.id || null;
  } catch (error) {
    console.error('Error saving custom question:', error);
    return null;
  }
}

// Record location click
export async function recordLocationClick(data: {
  sessionId: string;
  latitude: number;
  longitude: number;
  locationName?: string;
  country?: string;
  administrativeArea?: string;
  locality?: string;
  geocodingData?: any;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO location_clicks 
       (session_id, latitude, longitude, location_name, country, 
        administrative_area, locality, geocoding_data)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        data.sessionId,
        data.latitude,
        data.longitude,
        data.locationName || null,
        data.country || null,
        data.administrativeArea || null,
        data.locality || null,
        data.geocodingData ? JSON.stringify(data.geocodingData) : null,
      ]
    );
  } catch (error) {
    console.error('Error recording location click:', error);
  }
}
