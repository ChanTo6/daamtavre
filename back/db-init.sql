-- Run by the db-init service in docker-compose.yml on every `up`; safe to repeat.
-- daasrule_app owns the daasrule database, which is what EF Core migrations and Hangfire's
-- schema setup need. It is not a superuser and has no rights on any other database.
-- psql fills :'app_password' in as a quoted literal, so the password can't break the SQL.

SELECT 'CREATE ROLE daasrule_app LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'daasrule_app')\gexec

ALTER ROLE daasrule_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';

SELECT 'CREATE DATABASE daasrule OWNER daasrule_app'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'daasrule')\gexec

ALTER DATABASE daasrule OWNER TO daasrule_app;
REVOKE ALL ON DATABASE daasrule FROM PUBLIC;
