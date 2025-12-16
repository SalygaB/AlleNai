// TypeScript types for database entities

export interface Category {
  id: number;
  name: string;
  display_name: string;
  description?: string;
  created_at: Date;
  updated_at: Date;
}

export interface Question {
  id: number;
  category_id: number;
  question: string;
  correct_answer: string;
  difficulty: number;
  hint?: string;
  order_index: number;
  is_custom: boolean;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

export interface UserSession {
  id: number;
  session_id: string;
  user_agent?: string;
  ip_address?: string;
  started_at: Date;
  last_activity: Date;
  total_quizzes: number;
  total_questions_answered: number;
  total_correct_answers: number;
  total_chat_messages: number;
  pet_lifetime_seconds: number;
  pet_deaths: number;
}

export interface QuizAttempt {
  id: number;
  session_id: string;
  category_id?: number;
  category_name?: string;
  started_at: Date;
  completed_at?: Date;
  total_questions: number;
  correct_answers: number;
  score: number;
  streak: number;
  max_streak: number;
  is_completed: boolean;
  is_api_generated: boolean;
}

export interface AnswerSubmission {
  id: number;
  quiz_attempt_id: number;
  question_id?: number;
  question_text: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  score?: number;
  explanation?: string;
  difficulty?: number;
  submitted_at: Date;
  time_taken_seconds?: number;
}

export interface ChatMessage {
  id: number;
  session_id: string;
  message_text: string;
  response_text?: string;
  sender: 'user' | 'ai';
  created_at: Date;
}

export interface PerformanceMetric {
  id: number;
  session_id: string;
  category_id?: number;
  category_name?: string;
  total_questions: number;
  correct_answers: number;
  average_score: number;
  average_difficulty: number;
  best_streak: number;
  last_updated: Date;
}

export interface CustomQuestion {
  id: number;
  session_id: string;
  category_id: number;
  question: string;
  correct_answer: string;
  difficulty: number;
  hint?: string;
  order_index: number;
  created_at: Date;
}

export interface ApiUsage {
  id: number;
  session_id?: string;
  endpoint: string;
  request_type: string;
  request_data?: any;
  response_data?: any;
  status_code?: number;
  response_time_ms?: number;
  created_at: Date;
}

export interface LocationClick {
  id: number;
  session_id: string;
  latitude: number;
  longitude: number;
  location_name?: string;
  country?: string;
  administrative_area?: string;
  locality?: string;
  geocoding_data?: any;
  clicked_at: Date;
}
