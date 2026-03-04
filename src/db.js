const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined,
});

const initDb = async () => {
  const client = await pool.connect();
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id uuid PRIMARY KEY,
        name text NOT NULL,
        email text UNIQUE NOT NULL,
        password_hash text NOT NULL,
        preferences jsonb NOT NULL,
        avatar text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS lists (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name text NOT NULL,
        color text NOT NULL,
        icon text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title text NOT NULL,
        description text,
        priority text NOT NULL,
        status text NOT NULL,
        due_date timestamptz NOT NULL,
        due_time text,
        category text,
        tags text[],
        list_id uuid REFERENCES lists(id) ON DELETE SET NULL,
        collaborators jsonb,
        attachments jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        completed_at timestamptz,
        progress integer DEFAULT 0
      );
    `);

    await client.query(
      "CREATE INDEX IF NOT EXISTS tasks_user_id_idx ON tasks(user_id);",
    );
    await client.query(
      "CREATE INDEX IF NOT EXISTS tasks_collaborators_idx ON tasks USING GIN (collaborators);",
    );
    await client.query(
      "CREATE INDEX IF NOT EXISTS lists_user_id_idx ON lists(user_id);",
    );
  } finally {
    client.release();
  }
};

module.exports = {
  pool,
  initDb,
};
