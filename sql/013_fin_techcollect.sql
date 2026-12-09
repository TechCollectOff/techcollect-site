-- =========================================================
-- TechCollect : fermeture programmée (10 décembre 2026, 00:00 heure de Paris)
-- À lancer APRÈS avoir déployé l'Edge Function « fin-techcollect » (Verify JWT désactivé).
-- À coller en une fois dans SQL Editor > New query > Run.
--
-- pg_cron tourne en heure UTC : 23:00 UTC le 9 décembre = 00:00 à Paris le 10 décembre.
-- Deux passages (00:00 et 00:15) par sécurité ; chaque tâche se supprime après son passage.
-- =========================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Si le script est relancé : on repart de zéro
select cron.unschedule(jobname) from cron.job where jobname in ('fin-techcollect', 'fin-techcollect-2');

select cron.schedule('fin-techcollect', '0 23 9 12 *', $job$
  select net.http_post(
    url := 'https://rdyuazhqlapuaghlakei.supabase.co/functions/v1/fin-techcollect',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  select cron.unschedule('fin-techcollect');
$job$);

select cron.schedule('fin-techcollect-2', '15 23 9 12 *', $job$
  select net.http_post(
    url := 'https://rdyuazhqlapuaghlakei.supabase.co/functions/v1/fin-techcollect',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  select cron.unschedule('fin-techcollect-2');
$job$);

-- Vérification : les deux tâches doivent apparaître
select jobname, schedule, active from cron.job where jobname like 'fin-techcollect%';

-- ---------------------------------------------------------
-- Après minuit, pour vérifier que tout s'est bien passé :
--   select value from public.app_settings where key = 'techcollect_fin';
--   select status_code, content from net._http_response order by created desc limit 2;
-- ---------------------------------------------------------
