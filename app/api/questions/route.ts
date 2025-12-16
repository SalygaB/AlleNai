import { NextRequest, NextResponse } from 'next/server';
import { loadQuestionsFromDB } from '@/lib/db-questions';

export async function GET(request: NextRequest) {
  try {
    const questions = await loadQuestionsFromDB();
    return NextResponse.json({ questions });
  } catch (error) {
    console.error('Error loading questions:', error);
    return NextResponse.json(
      { error: 'Failed to load questions from database' },
      { status: 500 }
    );
  }
}
