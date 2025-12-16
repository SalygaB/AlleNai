# Setup Guide

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment variables**:
   Create a `.env.local` file in the `my-app` directory:
   ```env
   DATABASE_URL=postgresql://username:password@localhost:5432/chatbotv2
   OPENAI_API_KEY=your_openai_api_key_here
   NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
   NODE_ENV=development
   ```
   
   Note: A default Google Maps API key is configured in the code. For production, set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in your environment variables.

3. **Create PostgreSQL database**:
   ```bash
   # Using psql
   psql -U postgres
   CREATE DATABASE chatbotv2;
   \q
   
   # Or using createdb
   createdb chatbotv2
   ```

4. **Run database migrations**:
   ```bash
   npm run db:migrate
   ```

5. **Seed the database**:
   ```bash
   npm run db:seed
   ```

6. **Start development server**:
   ```bash
   npm run dev
   ```

## Database Connection String Format

The `DATABASE_URL` should follow this format:
```
postgresql://[user]:[password]@[host]:[port]/[database]
```

Examples:
- Local: `postgresql://postgres:password@localhost:5432/chatbotv2`
- Remote: `postgresql://user:pass@db.example.com:5432/chatbotv2`
- Cloud (Supabase): `postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres`

## Verification

After setup, verify the database connection:

```bash
# Test connection
psql $DATABASE_URL -c "SELECT COUNT(*) FROM categories;"
```

You should see the number of categories created during seeding.

## Troubleshooting

### "DATABASE_URL environment variable is not set"
- Ensure `.env.local` exists in the `my-app` directory
- Restart the development server after creating/modifying `.env.local`

### "Connection refused" or "Cannot connect to database"
- Verify PostgreSQL is running
- Check connection string format
- Verify database exists
- Check firewall/network settings

### Migration errors
- Ensure database user has CREATE TABLE permissions
- Check if tables already exist (may need to drop and recreate)
- Verify PostgreSQL version is 12+

### Seed errors
- Ensure `public/questions.csv` exists
- Check CSV file format
- Verify categories are created before questions

## Next Steps

After successful setup:
1. Visit `http://localhost:3000`
2. Start taking quizzes
3. Check database for collected data
4. Review analytics in the database
