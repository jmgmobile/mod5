import { Pool } from 'pg';

// Única instancia del pool de conexiones a Postgres para toda la capa de repositories,
// según AGENTS.md: repositories/ es la única capa que toca la DB.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
