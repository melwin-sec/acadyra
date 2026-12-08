-- Read-only inventory. Connect as the intended runtime role to inspect its
-- effective privileges; this does not identify which role the app uses.
SELECT current_database() AS database_name, current_user AS inspected_role,
       r.rolsuper, r.rolbypassrls, r.rolinherit
FROM pg_roles r WHERE r.rolname = current_user;

SELECT member.rolname AS member_role, parent.rolname AS inherited_role,
       pg_has_role(member.oid, parent.oid, 'USAGE') AS privileges_inherited
FROM pg_roles member CROSS JOIN pg_roles parent
WHERE member.rolname IN ('anon', 'authenticated', current_user)
  AND member.oid <> parent.oid
  AND pg_has_role(member.oid, parent.oid, 'MEMBER')
ORDER BY 1, 2;

SELECT role.rolname AS role_name, c.relname AS object_name,
       pg_get_userbyid(c.relowner) AS owner,
       has_table_privilege(role.oid, c.oid, 'SELECT') AS can_select,
       has_table_privilege(role.oid, c.oid, 'INSERT') AS can_insert,
       has_table_privilege(role.oid, c.oid, 'UPDATE') AS can_update,
       has_table_privilege(role.oid, c.oid, 'DELETE') AS can_delete,
       has_table_privilege(role.oid, c.oid, 'TRUNCATE') AS can_truncate,
       has_table_privilege(role.oid, c.oid, 'REFERENCES') AS can_reference,
       has_table_privilege(role.oid, c.oid, 'TRIGGER') AS can_trigger,
       CASE WHEN current_setting('server_version_num')::integer >= 170000
         THEN has_table_privilege(role.oid, c.oid, 'MAINTAIN') END AS can_maintain,
       has_any_column_privilege(role.oid, c.oid, 'SELECT') AS can_select_any_column,
       has_any_column_privilege(role.oid, c.oid, 'INSERT') AS can_insert_any_column,
       has_any_column_privilege(role.oid, c.oid, 'UPDATE') AS can_update_any_column,
       has_any_column_privilege(role.oid, c.oid, 'REFERENCES') AS can_reference_any_column,
       c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN pg_roles role
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  AND role.rolname IN ('anon', 'authenticated', current_user)
ORDER BY 1, 2;

SELECT role.rolname AS role_name, c.relname AS sequence_name,
       pg_get_userbyid(c.relowner) AS owner,
       has_sequence_privilege(role.oid, c.oid, 'USAGE') AS can_use,
       has_sequence_privilege(role.oid, c.oid, 'SELECT') AS can_select,
       has_sequence_privilege(role.oid, c.oid, 'UPDATE') AS can_update
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN pg_roles role
WHERE n.nspname = 'public' AND c.relkind = 'S'
  AND role.rolname IN ('anon', 'authenticated', current_user)
ORDER BY 1, 2;

SELECT p.oid::regprocedure AS function_signature, pg_get_userbyid(p.proowner) AS owner,
       p.prosecdef AS security_definer, role.rolname AS role_name,
       has_function_privilege(role.oid, p.oid, 'EXECUTE') AS can_execute,
       p.proacl AS explicit_acl
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
CROSS JOIN pg_roles role
WHERE n.nspname = 'public' AND role.rolname IN ('anon', 'authenticated', current_user)
ORDER BY 1, 4;

-- Includes global defaults (schema_name NULL) and defaults for every owner.
SELECT pg_get_userbyid(d.defaclrole) AS creating_role, n.nspname AS schema_name,
       d.defaclobjtype AS object_type, d.defaclacl AS default_acl
FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
WHERE d.defaclnamespace = 0 OR n.nspname = 'public'
ORDER BY 1, 2, 3;
