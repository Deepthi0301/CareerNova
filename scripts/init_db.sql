-- CareerNova — PostgreSQL Database Initialisation
-- Run this ONCE in psql or pgAdmin before starting the backend for the first time.
--
-- Usage (psql):
--   psql -U postgres -f scripts/init_db.sql
--
-- Usage (pgAdmin):
--   Open Query Tool on the "postgres" database, paste this file, and run.

-- Create the application database (skip if it already exists)
SELECT 'CREATE DATABASE careernova'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'careernova')\gexec

-- (Optional) Create a dedicated app user instead of using the postgres superuser:
-- CREATE USER ts_user WITH PASSWORD 'choose_a_strong_password';
-- GRANT ALL PRIVILEGES ON DATABASE careernova TO ts_user;
-- If you do this, update DATABASE_URL in backend/.env accordingly:
--   DATABASE_URL=postgresql://ts_user:choose_a_strong_password@localhost:5432/careernova
