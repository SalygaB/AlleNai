import { readFileSync } from 'fs';
import { join } from 'path';
import { query, getPool, closePool } from './db';

interface CSVQuestion {
  category: string;
  order: number;
  difficulty: number;
  question: string;
  correctAnswer: string;
  hint?: string;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

async function loadQuestionsFromCSV(): Promise<CSVQuestion[]> {
  const csvPath = join(process.cwd(), 'public', 'questions.csv');
  const csvText = readFileSync(csvPath, 'utf-8');
  const lines = csvText.split('\n').filter(line => line.trim());
  const questions: CSVQuestion[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip header line
    if (i === 0 && line.toLowerCase().startsWith('category')) {
      continue;
    }

    const parts = parseCSVLine(line);
    if (parts.length < 5) continue;

    const [category, orderStr, difficultyStr, question, correctAnswer, hint] = parts;

    if (!category || !question || !correctAnswer) continue;

    const order = parseInt(orderStr) || 0;
    const difficulty = Math.max(1, Math.min(15, parseInt(difficultyStr) || 1));

    questions.push({
      category,
      order,
      difficulty,
      question,
      correctAnswer,
      hint: hint && hint.length > 0 ? hint : undefined,
    });
  }

  return questions;
}

async function seedDatabase() {
  try {
    console.log('Starting database seed...');

    // Test connection
    const connected = await query('SELECT NOW()');
    console.log('Database connected:', connected.rows[0].now);

    // Load questions from CSV
    console.log('Loading questions from CSV...');
    const csvQuestions = await loadQuestionsFromCSV();
    console.log(`Loaded ${csvQuestions.length} questions from CSV`);

    // Get or create categories
    const categoryMap = new Map<string, number>();
    const uniqueCategories = [...new Set(csvQuestions.map(q => q.category))];

    console.log('Creating categories...');
    for (const categoryName of uniqueCategories) {
      // Check if category exists
      const existing = await query(
        'SELECT id FROM categories WHERE name = $1',
        [categoryName]
      );

      if (existing.rows.length > 0) {
        categoryMap.set(categoryName, existing.rows[0].id);
        console.log(`Category "${categoryName}" already exists (ID: ${existing.rows[0].id})`);
      } else {
        // Create category with display name
        const displayName = categoryName
          .split('-')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');

        const result = await query(
          `INSERT INTO categories (name, display_name) 
           VALUES ($1, $2) 
           RETURNING id`,
          [categoryName, displayName]
        );
        categoryMap.set(categoryName, result.rows[0].id);
        console.log(`Created category "${categoryName}" (ID: ${result.rows[0].id})`);
      }
    }

    // Insert questions
    console.log('Inserting questions...');
    let inserted = 0;
    let skipped = 0;

    for (const q of csvQuestions) {
      const categoryId = categoryMap.get(q.category);
      if (!categoryId) {
        console.warn(`Skipping question - category not found: ${q.category}`);
        skipped++;
        continue;
      }

      // Check if question already exists
      const existing = await query(
        'SELECT id FROM questions WHERE category_id = $1 AND question = $2',
        [categoryId, q.question]
      );

      if (existing.rows.length > 0) {
        // Update existing question
        await query(
          `UPDATE questions 
           SET correct_answer = $1, difficulty = $2, hint = $3, order_index = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $5`,
          [q.correctAnswer, q.difficulty, q.hint || null, q.order, existing.rows[0].id]
        );
        skipped++;
      } else {
        // Insert new question
        await query(
          `INSERT INTO questions (category_id, question, correct_answer, difficulty, hint, order_index, is_custom)
           VALUES ($1, $2, $3, $4, $5, $6, false)`,
          [categoryId, q.question, q.correctAnswer, q.difficulty, q.hint || null, q.order]
        );
        inserted++;
      }
    }

    console.log(`\nSeed completed:`);
    console.log(`  - Categories: ${categoryMap.size}`);
    console.log(`  - Questions inserted: ${inserted}`);
    console.log(`  - Questions updated: ${skipped}`);
    console.log(`  - Total questions: ${inserted + skipped}`);

  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  } finally {
    await closePool();
  }
}

// Run seed if executed directly
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Seed script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seed script failed:', error);
      process.exit(1);
    });
}

export { seedDatabase };
