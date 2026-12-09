-- 0014_single_role_rls_definer.sql — Render Managed Postgres (single-role) RLS compatibility.
--
-- On single-role managed Postgres hosts without SUPERUSER/BYPASSRLS/CREATEROLE,
-- the app and tables share one owner role and FORCE ROW LEVEL SECURITY also
-- constrains SECURITY DEFINER helper functions. Setting a function-scoped GUC
-- (`app.rls_bypass = 'on'`) on those five locked-down lookup/sweep functions
-- keeps normal queries fail-closed under FORCE RLS while letting bootstrap
-- lookups and deadline sweeps succeed in both dual-role and single-role deploys.

DO $$ DECLARE tbl text; BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'memberships','teams','projects','tasks','comments','attachments','activity',
    'notifications','invites','webhooks','deliveries','api_keys','usage_meter',
    'audit_logs','idempotency','chat_messages','project_list_labels',
    'chat_reactions','org_delete_codes','dm_conversations','dm_messages'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (
         tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid
         OR current_setting(''app.rls_bypass'', true) = ''on''
       ) WITH CHECK (
         tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid
         OR current_setting(''app.rls_bypass'', true) = ''on''
       )',
      tbl
    );
  END LOOP;
END $$;

ALTER FUNCTION lookup_invite_by_token(text) SET app.rls_bypass = 'on';
ALTER FUNCTION lookup_api_key(text) SET app.rls_bypass = 'on';
ALTER FUNCTION memberships_for_user(uuid) SET app.rls_bypass = 'on';
ALTER FUNCTION sweep_overdue_tasks(integer) SET app.rls_bypass = 'on';
ALTER FUNCTION lookup_invite_by_code(text) SET app.rls_bypass = 'on';
