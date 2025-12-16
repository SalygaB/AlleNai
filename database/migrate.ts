import { readFileSync } from 'fs';
import { join } from 'path';
import { query, closePool } from './db';

async function runMigrations() {
  try {
    console.log('Running database migrations...');

    // Read schema file
    const schemaPath = join(process.cwd(), 'database', 'schema.sql');
    const schemaSQL = readFileSync(schemaPath, 'utf-8');

    // Split by semicolons and execute each statement
    const statements = schemaSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    console.log(`Executing ${statements.length} SQL statements...`);

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      if (statement.trim()) {
        try {
          await query(statement);
          console.log(`✓ Executed statement ${i + 1}/${statements.length}`);
        } catch (error: any) {
          // Ignore "already exists" errors
          if (error.message && error.message.includes('already exists')) {
            console.log(`⊘ Statement ${i + 1} already applied (skipped)`);
          } else {
            console.error(`✗ Error executing statement ${i + 1}:`, error.message);
            throw error;
          }
        }
      }
    }

    console.log('\nMigrations completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await closePool();
  }
}

// Run migrations if executed directly
if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Migration script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration script failed:', error);
      process.exit(1);
    });
}

export { runMigrations };
