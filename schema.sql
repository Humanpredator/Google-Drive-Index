-- GDI Users Schema
-- Use for login_database = "D1" (Cloudflare D1)
--
--   npx wrangler d1 execute gdi-users --remote --file=./schema.sql
--   (--local instead of --remote sets up the database used by `npm run dev`)

CREATE TABLE IF NOT EXISTS users (
  username    TEXT        PRIMARY KEY,
  password    TEXT        NOT NULL,
  created_at  INTEGER     NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

-- Example: insert a user
-- INSERT INTO users (username, password) VALUES ('admin', 'your-password-here');
-- INSERT INTO users (username, password) VALUES ('alice@gmail.com', '');  -- Google OAuth user (password ignored)
