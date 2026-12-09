-- Isolated installation prerequisite, after bootstrap; never run on legacy production.
CREATE ROLE foundation_writer NOLOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION;
