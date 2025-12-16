# Database Documentation

## Overview

The ChatbotV2 application uses PostgreSQL for comprehensive data storage and analytics. All quiz questions, user interactions, performance metrics, and analytics are stored in the database.

## Schema Overview

### Core Tables

#### `categories`
Stores quiz categories with display names and descriptions.
- Primary key: `id`
- Unique: `name`
- Fields: `name`, `display_name`, `description`, timestamps

#### `questions`
Stores all quiz questions with metadata.
- Primary key: `id`
- Foreign key: `category_id` → `categories(id)`
- Fields: `question`, `correct_answer`, `difficulty` (1-15), `hint`, `order_index`, `is_custom`
- Indexes: `category_id`, `difficulty`

#### `user_sessions`
Tracks user sessions and aggregate statistics.
- Primary key: `id`
- Unique: `session_id`
- Fields: `session_id`, `user_agent`, `ip_address`, statistics (quizzes, questions, correct answers, chat messages, pet stats)
- Indexes: `session_id`

#### `quiz_attempts`
Records complete quiz sessions.
- Primary key: `id`
- Foreign keys: `session_id` → `user_sessions(session_id)`, `category_id` → `categories(id)`
- Fields: `category_name`, `started_at`, `completed_at`, `total_questions`, `correct_answers`, `score`, `streak`, `max_streak`, `is_completed`, `is_api_generated`
- Indexes: `session_id`, `category_id`

#### `answer_submissions`
Records individual answer submissions.
- Primary key: `id`
- Foreign keys: `quiz_attempt_id` → `quiz_attempts(id)`, `question_id` → `questions(id)`
- Fields: `question_text`, `user_answer`, `correct_answer`, `is_correct`, `score` (0-1), `explanation`, `difficulty`, `time_taken_seconds`
- Indexes: `quiz_attempt_id`, `question_id`

#### `chat_messages`
Stores chat conversation history.
- Primary key: `id`
- Foreign key: `session_id` → `user_sessions(session_id)`
- Fields: `message_text`, `response_text`, `sender` (user/ai)
- Indexes: `session_id`, `created_at`

#### `performance_metrics`
Aggregated performance data per category.
- Primary key: `id`
- Foreign keys: `session_id` → `user_sessions(session_id)`, `category_id` → `categories(id)`
- Unique: `(session_id, category_id)`
- Fields: `total_questions`, `correct_answers`, `average_score`, `average_difficulty`, `best_streak`
- Indexes: `session_id`, `category_id`

#### `custom_questions`
User-generated questions.
- Primary key: `id`
- Foreign keys: `session_id` → `user_sessions(session_id)`, `category_id` → `categories(id)`
- Fields: Same as `questions` table
- Indexes: `session_id`

#### `api_usage`
Tracks API endpoint usage.
- Primary key: `id`
- Foreign key: `session_id` → `user_sessions(session_id)`
- Fields: `endpoint`, `request_type`, `request_data` (JSONB), `response_data` (JSONB), `status_code`, `response_time_ms`
- Indexes: `session_id`, `created_at`

## Data Flow

### Question Loading
1. Application requests questions via `/api/questions`
2. `loadQuestionsFromDB()` queries database
3. Questions grouped by category and returned
4. Falls back to CSV if database unavailable

### Quiz Flow
1. User starts quiz → `createQuizAttempt()` creates record
2. User answers question → `recordAnswerSubmission()` stores answer
3. Quiz completes → `completeQuizAttempt()` updates statistics
4. Performance metrics updated → `updatePerformanceMetrics()` aggregates data

### Chat Flow
1. User sends message → `recordChatMessage()` stores message
2. AI responds → `recordChatMessage()` stores response
3. Session statistics updated

## Common Queries

### Get User Performance
```sql
SELECT 
  pm.category_name,
  pm.total_questions,
  pm.correct_answers,
  ROUND(pm.average_score * 100, 2) as accuracy_percent,
  pm.best_streak
FROM performance_metrics pm
WHERE pm.session_id = 'session-id'
ORDER BY pm.average_score DESC;
```

### Get Quiz History
```sql
SELECT 
  qa.category_name,
  qa.started_at,
  qa.total_questions,
  qa.correct_answers,
  ROUND(qa.score, 2) as score,
  qa.max_streak
FROM quiz_attempts qa
WHERE qa.session_id = 'session-id'
  AND qa.is_completed = true
ORDER BY qa.started_at DESC
LIMIT 20;
```

### Get Answer Accuracy by Difficulty
```sql
SELECT 
  asub.difficulty,
  COUNT(*) as total,
  SUM(CASE WHEN asub.is_correct THEN 1 ELSE 0 END) as correct,
  ROUND(AVG(asub.score) * 100, 2) as avg_score_percent
FROM answer_submissions asub
WHERE asub.quiz_attempt_id IN (
  SELECT id FROM quiz_attempts WHERE session_id = 'session-id'
)
GROUP BY asub.difficulty
ORDER BY asub.difficulty;
```

### Get Most Challenging Questions
```sql
SELECT 
  asub.question_text,
  asub.difficulty,
  COUNT(*) as times_asked,
  ROUND(AVG(CASE WHEN asub.is_correct THEN 1.0 ELSE 0.0 END) * 100, 2) as accuracy_rate
FROM answer_submissions asub
GROUP BY asub.question_text, asub.difficulty
HAVING COUNT(*) >= 3
ORDER BY accuracy_rate ASC, asub.difficulty DESC
LIMIT 10;
```

### Get Category Statistics
```sql
SELECT 
  c.name as category,
  COUNT(DISTINCT q.id) as total_questions,
  COUNT(DISTINCT qa.id) as total_attempts,
  ROUND(AVG(qa.score), 2) as avg_score,
  MAX(qa.max_streak) as best_streak
FROM categories c
LEFT JOIN questions q ON q.category_id = c.id
LEFT JOIN quiz_attempts qa ON qa.category_id = c.id
GROUP BY c.id, c.name
ORDER BY total_attempts DESC;
```

## Maintenance

### Backup
```bash
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql
```

### Restore
```bash
psql $DATABASE_URL < backup_20240101.sql
```

### Vacuum and Analyze
```sql
VACUUM ANALYZE;
```

### Check Table Sizes
```sql
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

## Performance Optimization

- Indexes created on foreign keys and frequently queried columns
- Connection pooling (max 20 connections)
- Parameterized queries prevent SQL injection
- Aggregated metrics reduce query load
- Regular VACUUM and ANALYZE recommended

## Security

- All queries use parameterized statements
- Environment variables for sensitive data
- SSL connections in production
- Input validation on all endpoints
- Foreign key constraints ensure data integrity
