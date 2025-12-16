import { NextRequest, NextResponse } from 'next/server';
import {
  getOrCreateSession,
  createQuizAttempt,
  completeQuizAttempt,
  recordAnswerSubmission,
  recordChatMessage,
  updatePerformanceMetrics,
  recordApiUsage,
  updatePetStats,
  saveCustomQuestion,
  recordLocationClick,
} from '@/lib/data-collection';

// Track quiz attempt start
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, data } = body;

    if (!action) {
      return NextResponse.json({ error: 'Missing action' }, { status: 400 });
    }

    switch (action) {
      case 'session': {
        const sessionId = await getOrCreateSession(data?.sessionId);
        return NextResponse.json({ sessionId });
      }

      case 'quiz_start': {
        const sessionId = await getOrCreateSession(data?.sessionId);
        const attemptId = await createQuizAttempt({
          sessionId,
          categoryId: data?.categoryId,
          categoryName: data?.categoryName,
          isApiGenerated: data?.isApiGenerated,
        });
        return NextResponse.json({ attemptId, sessionId });
      }

      case 'quiz_complete': {
        await completeQuizAttempt(data.attemptId, {
          totalQuestions: data.totalQuestions,
          correctAnswers: data.correctAnswers,
          score: data.score,
          streak: data.streak,
          maxStreak: data.maxStreak,
        });
        return NextResponse.json({ success: true });
      }

      case 'answer': {
        await recordAnswerSubmission({
          quizAttemptId: data.quizAttemptId,
          questionId: data.questionId,
          questionText: data.questionText,
          userAnswer: data.userAnswer,
          correctAnswer: data.correctAnswer,
          isCorrect: data.isCorrect,
          score: data.score,
          explanation: data.explanation,
          difficulty: data.difficulty,
          timeTakenSeconds: data.timeTakenSeconds,
        });
        return NextResponse.json({ success: true });
      }

      case 'chat': {
        const sessionId = await getOrCreateSession(data?.sessionId);
        await recordChatMessage({
          sessionId,
          messageText: data.messageText,
          responseText: data.responseText,
          sender: data.sender,
        });
        return NextResponse.json({ success: true, sessionId });
      }

      case 'performance': {
        const sessionId = await getOrCreateSession(data?.sessionId);
        await updatePerformanceMetrics({
          sessionId,
          categoryId: data?.categoryId,
          categoryName: data?.categoryName,
          totalQuestions: data.totalQuestions,
          correctAnswers: data.correctAnswers,
          averageScore: data.averageScore,
          averageDifficulty: data.averageDifficulty,
          bestStreak: data.bestStreak,
        });
        return NextResponse.json({ success: true, sessionId });
      }

      case 'api_usage': {
        const sessionId = data?.sessionId
          ? await getOrCreateSession(data.sessionId)
          : undefined;
        await recordApiUsage({
          sessionId,
          endpoint: data.endpoint,
          requestType: data.requestType,
          requestData: data.requestData,
          responseData: data.responseData,
          statusCode: data.statusCode,
          responseTimeMs: data.responseTimeMs,
        });
        return NextResponse.json({ success: true });
      }

      case 'pet_stats': {
        const sessionId = await getOrCreateSession(data?.sessionId);
        await updatePetStats({
          sessionId,
          lifetimeSeconds: data.lifetimeSeconds,
          deaths: data.deaths,
        });
        return NextResponse.json({ success: true, sessionId });
      }

      case 'custom_question': {
        const sessionId = await getOrCreateSession(data?.sessionId);
        const questionId = await saveCustomQuestion({
          sessionId,
          categoryId: data.categoryId,
          question: data.question,
          correctAnswer: data.correctAnswer,
          difficulty: data.difficulty,
          hint: data.hint,
          orderIndex: data.orderIndex,
        });
        return NextResponse.json({ success: true, questionId, sessionId });
      }

      case 'location_click': {
        const sessionId = await getOrCreateSession(data?.sessionId);
        await recordLocationClick({
          sessionId,
          latitude: data.latitude,
          longitude: data.longitude,
          locationName: data.locationName,
          country: data.country,
          administrativeArea: data.administrativeArea,
          locality: data.locality,
          geocodingData: data.geocodingData,
        });
        return NextResponse.json({ success: true, sessionId });
      }

      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error tracking data:', error);
    const errorMessage =
      error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
