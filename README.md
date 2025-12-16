# ChatbotV2 - Quiz Application with PostgreSQL

A Next.js-based quiz application with comprehensive data collection and analytics using PostgreSQL.

## Features

- **Quiz System**: Multiple categories with difficulty-based questions
- **PostgreSQL Database**: Complete data persistence and analytics
- **Data Collection**: Tracks user sessions, quiz attempts, answers, chat messages, and performance metrics
- **Custom Questions**: Users can create and save custom questions
- **API Integration**: OpenAI integration for chat, answer comparison, and question generation
- **Pet System**: Virtual pet with health, mood, and hunger stats
- **Remember Game**: Memory-based minigame

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 12+ database
- OpenAI API key (for chat and question generation features)

## Installation

1. **Clone the repository** (if not already done):
   ```bash
   cd my-app
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   Create a `.env.local` file in the `my-app` directory:
   ```env
   DATABASE_URL=postgresql://username:password@localhost:5432/chatbotv2
   OPENAI_API_KEY=your_openai_api_key_here
   NODE_ENV=development
   ```

4. **Set up PostgreSQL database**:
   ```bash
   # Create database (run in PostgreSQL)
   createdb chatbotv2
   
   # Or using psql:
   psql -U postgres
   CREATE DATABASE chatbotv2;
   \q
   ```

5. **Run database migrations**:
   ```bash
   npm run db:migrate
   ```

6. **Seed the database** (imports questions from CSV):
   ```bash
   npm run db:seed
   ```

## Database Schema

The application uses the following main tables:

### Core Tables
- **categories**: Quiz categories (water, alcohol, math, tech, etc.)
- **questions**: All quiz questions with difficulty, hints, and ordering
- **user_sessions**: User session tracking with statistics
- **quiz_attempts**: Complete quiz session records
- **answer_submissions**: Individual answer submissions with scoring
- **chat_messages**: Chat conversation history
- **performance_metrics**: Aggregated performance data per category
- **custom_questions**: User-generated questions
- **api_usage**: API endpoint usage tracking

### Data Collected

1. **User Sessions**:
   - Session ID, user agent, IP address
   - Total quizzes, questions answered, correct answers
   - Chat message count
   - Pet lifetime and death count

2. **Quiz Attempts**:
   - Category, start/end times
   - Total questions, correct answers, score
   - Streak information
   - API-generated flag

3. **Answer Submissions**:
   - Question and user answer
   - Correctness, score (0-1), explanation
   - Difficulty level, time taken

4. **Chat Messages**:
   - Message text, response text
   - Sender (user/ai), timestamp

5. **Performance Metrics**:
   - Per-category statistics
   - Average scores, difficulty
   - Best streaks

6. **API Usage**:
   - Endpoint, request/response data
   - Status codes, response times

## Usage

### Development

Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:3000`

### Database Management

**Run migrations**:
```bash
npm run db:migrate
```

**Seed database** (imports from `public/questions.csv`):
```bash
npm run db:seed
```

**Manual database access**:
```bash
psql $DATABASE_URL
```

### API Endpoints

#### Questions
- `GET /api/questions` - Get all questions grouped by category

#### Tracking
- `POST /api/track` - Track various events:
  - `action: 'session'` - Get or create session
  - `action: 'quiz_start'` - Start a quiz attempt
  - `action: 'quiz_complete'` - Complete a quiz attempt
  - `action: 'answer'` - Record an answer submission
  - `action: 'chat'` - Record chat message
  - `action: 'performance'` - Update performance metrics
  - `action: 'api_usage'` - Track API usage
  - `action: 'pet_stats'` - Update pet statistics
  - `action: 'custom_question'` - Save custom question

#### Existing Endpoints
- `POST /api/chat` - Chat with AI
- `POST /api/compare-answer` - Compare user answer with correct answer
- `POST /api/generate-question` - Generate question using AI

## Project Structure

```
my-app/
├── app/
│   ├── api/              # API routes
│   │   ├── chat/
│   │   ├── compare-answer/
│   │   ├── generate-question/
│   │   ├── questions/    # Questions API
│   │   └── track/         # Data tracking API
│   └── page.tsx          # Main page
├── components/           # React components
├── database/
│   ├── schema.sql        # Database schema
│   ├── db.ts             # Database connection
│   ├── types.ts          # TypeScript types
│   ├── migrate.ts        # Migration script
│   └── seed.ts           # Seed script
├── lib/
│   ├── db-questions.ts   # Database question functions
│   ├── data-collection.ts # Data collection functions
│   ├── load-questions.ts # Question loading (with DB fallback)
│   └── questions.ts      # Question types and constants
└── public/
    └── questions.csv     # Original CSV data (for seeding)
```

## Database Connection

The application uses a connection pool managed by the `pg` library. Connection settings:

- **Connection String**: Set via `DATABASE_URL` environment variable
- **Pool Size**: Maximum 20 connections
- **SSL**: Enabled in production, disabled in development
- **Connection Timeout**: 2 seconds
- **Idle Timeout**: 30 seconds

## Data Collection Integration

To integrate data collection in your components:

```typescript
// Get or create session
const response = await fetch('/api/track', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'session',
    data: { sessionId: existingSessionId }
  })
});

// Track quiz start
await fetch('/api/track', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'quiz_start',
    data: {
      sessionId: sessionId,
      categoryName: 'math',
      isApiGenerated: false
    }
  })
});

// Track answer
await fetch('/api/track', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'answer',
    data: {
      quizAttemptId: attemptId,
      questionText: question.question,
      userAnswer: userAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect: isCorrect,
      score: score,
      difficulty: question.difficulty
    }
  })
});
```

## Querying Data

### Example Queries

**Get user performance by category**:
```sql
SELECT 
  category_name,
  total_questions,
  correct_answers,
  average_score,
  best_streak
FROM performance_metrics
WHERE session_id = 'your-session-id'
ORDER BY average_score DESC;
```

**Get quiz attempt history**:
```sql
SELECT 
  qa.category_name,
  qa.started_at,
  qa.completed_at,
  qa.total_questions,
  qa.correct_answers,
  qa.score,
  qa.max_streak
FROM quiz_attempts qa
WHERE qa.session_id = 'your-session-id'
ORDER BY qa.started_at DESC
LIMIT 10;
```

**Get answer accuracy by difficulty**:
```sql
SELECT 
  difficulty,
  COUNT(*) as total_answers,
  SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) as correct_answers,
  AVG(score) as avg_score
FROM answer_submissions
WHERE quiz_attempt_id IN (
  SELECT id FROM quiz_attempts WHERE session_id = 'your-session-id'
)
GROUP BY difficulty
ORDER BY difficulty;
```

**Get most difficult questions**:
```sql
SELECT 
  question_text,
  difficulty,
  COUNT(*) as times_asked,
  AVG(CASE WHEN is_correct THEN 1.0 ELSE 0.0 END) as accuracy_rate
FROM answer_submissions
GROUP BY question_text, difficulty
HAVING COUNT(*) >= 5
ORDER BY accuracy_rate ASC, difficulty DESC
LIMIT 20;
```

## Troubleshooting

### Database Connection Issues

1. **Check DATABASE_URL**:
   ```bash
   echo $DATABASE_URL
   ```
   Format: `postgresql://user:password@host:port/database`

2. **Test connection**:
   ```bash
   psql $DATABASE_URL -c "SELECT NOW();"
   ```

3. **Check PostgreSQL is running**:
   ```bash
   # Linux/Mac
   sudo systemctl status postgresql
   
   # Windows
   # Check Services panel
   ```

### Migration Issues

If migrations fail:
1. Check database exists
2. Verify user has CREATE TABLE permissions
3. Check for existing tables (may need to drop and recreate)

### Seed Issues

If seeding fails:
1. Ensure `public/questions.csv` exists
2. Check CSV format matches expected structure
3. Verify categories are created before questions

## Production Deployment

1. **Set environment variables** in your hosting platform
2. **Run migrations**:
   ```bash
   npm run db:migrate
   ```
3. **Seed database** (if needed):
   ```bash
   npm run db:seed
   ```
4. **Build application**:
   ```bash
   npm run build
   ```
5. **Start production server**:
   ```bash
   npm start
   ```

### Recommended Hosting

- **Vercel**: For Next.js deployment
- **Supabase/Neon**: For managed PostgreSQL
- **Railway/Render**: For full-stack deployment

## Performance Considerations

- Database indexes are created on frequently queried columns
- Connection pooling prevents connection exhaustion
- Queries use parameterized statements to prevent SQL injection
- Performance metrics are aggregated to reduce query load

## Security

- All database queries use parameterized statements
- Environment variables for sensitive data
- SSL connections in production
- Input validation on all API endpoints

## Contributing

1. Create a feature branch
2. Make your changes
3. Test database migrations and seeding
4. Submit a pull request

## License

[Your License Here]

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review database logs
3. Check application logs in console
