-- Solo local: `supabase db push` no lo ejecuta. En producción estos valores se crean a mano (ver README).
select vault.create_secret('http://api.supabase.internal:8000', 'project_url');
select vault.create_secret('solo-para-desarrollo-local', 'tareas_secret');
