-- Run by the db-init service in docker-compose.yml on every `up`; safe to repeat.
-- db_owner on this one database is what EF Core migrations and Hangfire's schema setup need,
-- and it grants nothing on the server or on any other database.
IF DB_ID(N'daasrule') IS NULL
    CREATE DATABASE [daasrule];
GO

IF SUSER_ID(N'daasrule_app') IS NULL
    CREATE LOGIN [daasrule_app] WITH PASSWORD = N'$(APP_DB_PASSWORD)', CHECK_POLICY = ON;
ELSE
    ALTER LOGIN [daasrule_app] WITH PASSWORD = N'$(APP_DB_PASSWORD)';
GO

USE [daasrule];
GO

IF USER_ID(N'daasrule_app') IS NULL
    CREATE USER [daasrule_app] FOR LOGIN [daasrule_app];
ALTER ROLE db_owner ADD MEMBER [daasrule_app];
GO
