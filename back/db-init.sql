-- Run by the db-init service in docker-compose.yml on every `up`; safe to repeat.
-- db_owner on this one database is what EF Core migrations and Hangfire's schema setup need,
-- and it grants nothing on the server or on any other database.
IF DB_ID(N'daamtavre') IS NULL
    CREATE DATABASE [daamtavre];
GO

IF SUSER_ID(N'daamtavre_app') IS NULL
    CREATE LOGIN [daamtavre_app] WITH PASSWORD = N'$(APP_DB_PASSWORD)', CHECK_POLICY = ON;
ELSE
    ALTER LOGIN [daamtavre_app] WITH PASSWORD = N'$(APP_DB_PASSWORD)';
GO

USE [daamtavre];
GO

IF USER_ID(N'daamtavre_app') IS NULL
    CREATE USER [daamtavre_app] FOR LOGIN [daamtavre_app];
ALTER ROLE db_owner ADD MEMBER [daamtavre_app];
GO
