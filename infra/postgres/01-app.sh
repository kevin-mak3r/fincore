#!/bin/sh
set -eu
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_password FINCORE_DB_PASSWORD
CREATE ROLE fincore_app LOGIN PASSWORD :'app_password';
GRANT CONNECT ON DATABASE fincore_db TO fincore_app;
GRANT USAGE, CREATE ON SCHEMA public TO fincore_app;
SQL
