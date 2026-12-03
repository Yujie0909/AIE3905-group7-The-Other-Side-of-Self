-- Apply after 0001_core.sql in the EXISTING PostgreSQL environment.
-- Additive only. No existing user data or database is deleted.
BEGIN;
CREATE TABLE IF NOT EXISTS public.flow_exhibition_sessions(id uuid PRIMARY KEY,expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS public.flow_exhibition_jobs(id uuid PRIMARY KEY,session_id uuid NOT NULL REFERENCES public.flow_exhibition_sessions(id),kind text NOT NULL CHECK(kind IN('world','edit','reflection')),body_hash text NOT NULL,status text NOT NULL CHECK(status IN('pending','complete','unknown')),result jsonb,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(session_id,kind));
ALTER TABLE public.flow_exhibition_jobs DROP CONSTRAINT IF EXISTS flow_exhibition_jobs_status_check;
ALTER TABLE public.flow_exhibition_jobs ADD CONSTRAINT flow_exhibition_jobs_status_check CHECK(status IN ('pending','complete','unknown','failed'));
CREATE TABLE IF NOT EXISTS public.flow_public_reflections(id uuid PRIMARY KEY,body_hash text NOT NULL,text text NOT NULL CHECK(char_length(text) BETWEEN 1 AND 500),keywords jsonb NOT NULL,consent boolean NOT NULL CHECK(consent),status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','published','hidden')),created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.flow_public_reflections ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS flow_public_reflections_page ON public.flow_public_reflections(status,created_at DESC,id);
CREATE TABLE IF NOT EXISTS public.flow_exhibition_cleanup(file_id text PRIMARY KEY);
CREATE TABLE IF NOT EXISTS public.flow_exhibition_uncertain(id uuid PRIMARY KEY,created_at timestamptz NOT NULL DEFAULT now());
CREATE OR REPLACE FUNCTION public.flow_exhibition_rpc(p_operation text,p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog SET lock_timeout='3s' AS $fn$
DECLARE
 t timestamptz:=clock_timestamp();sid uuid;rid uuid;k text;h text;v jsonb;j public.flow_exhibition_jobs%ROWTYPE;n int;cap int;
BEGIN
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>48000 THEN RAISE EXCEPTION 'invalid_input';END IF;
 -- Short transaction lock protects global budgets and multi-step reservations across instances.
 PERFORM pg_advisory_xact_lock(792613041);
 IF p_operation='session' THEN
  PERFORM public.flow_backend_rpc('quota',jsonb_build_object('buckets',jsonb_build_array(jsonb_build_array('exhibition-session:'||to_char(t AT TIME ZONE 'UTC','YYYY-MM-DD'),100,extract(epoch FROM (t+interval '1 day'))::bigint*1000))));
  INSERT INTO public.flow_exhibition_sessions VALUES((p_payload->>'id')::uuid,t+interval '24 hours');RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_operation='auth_limit' THEN
  PERFORM public.flow_backend_rpc('quota',jsonb_build_object('buckets',jsonb_build_array(jsonb_build_array('exhibition-auth:'||floor(extract(epoch FROM t)/60)::text,30,extract(epoch FROM(t+interval '2 minutes'))::bigint*1000))));RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_operation IN('public','public_test') THEN
  PERFORM public.flow_backend_rpc('quota',jsonb_build_object('buckets',jsonb_build_array(jsonb_build_array('exhibition-public:'||floor(extract(epoch FROM t)/60)::text,120,extract(epoch FROM(t+interval '2 minutes'))::bigint*1000))));
  RETURN jsonb_build_object('reflections',(SELECT coalesce(jsonb_agg(z),'[]'::jsonb) FROM (SELECT id,text,keywords,created_at FROM public.flow_public_reflections WHERE status='published' AND is_test=(p_operation='public_test') ORDER BY created_at DESC,id LIMIT 20 OFFSET least(1000,greatest(0,coalesce((p_payload->>'offset')::int,0))))z),'words',(SELECT coalesce(jsonb_agg(z),'[]'::jsonb) FROM (SELECT word,sum(frequency)::int AS frequency FROM (SELECT value#>>'{}' AS word,1 AS frequency FROM public.flow_public_reflections r CROSS JOIN LATERAL jsonb_array_elements(r.keywords) WHERE r.status='published' AND r.is_test=(p_operation='public_test') UNION ALL SELECT word,frequency FROM public.flow_wordcloud_words WHERE p_operation='public')q GROUP BY word ORDER BY sum(frequency) DESC,word LIMIT 18)z));
 END IF;
 IF p_operation='cleanup' THEN
  INSERT INTO public.flow_exhibition_cleanup SELECT result->>'fileId' FROM public.flow_exhibition_jobs WHERE session_id IN(SELECT id FROM public.flow_exhibition_sessions WHERE expires_at<t) AND result->>'fileId' IS NOT NULL ON CONFLICT DO NOTHING;
  INSERT INTO public.flow_exhibition_uncertain(id) SELECT id FROM public.flow_exhibition_jobs WHERE status IN('pending','unknown') AND session_id IN(SELECT id FROM public.flow_exhibition_sessions WHERE expires_at<t) ON CONFLICT DO NOTHING;
  DELETE FROM public.flow_exhibition_jobs WHERE session_id IN(SELECT id FROM public.flow_exhibition_sessions WHERE expires_at<t);
  DELETE FROM public.flow_exhibition_sessions WHERE expires_at<t;
  RETURN jsonb_build_object('fileIds',(SELECT coalesce(jsonb_agg(file_id),'[]'::jsonb) FROM(SELECT file_id FROM public.flow_exhibition_cleanup LIMIT 50)x));
 END IF;
 IF p_operation='cleanup_ack' THEN
  DELETE FROM public.flow_exhibition_cleanup WHERE file_id IN(SELECT jsonb_array_elements_text(p_payload->'fileIds'));RETURN jsonb_build_object('ok',true);
 END IF;
 sid:=(p_payload->>'sessionId')::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.flow_exhibition_sessions WHERE id=sid AND expires_at>t) THEN RAISE EXCEPTION 'session_invalid';END IF;
 IF p_operation='check' THEN RETURN jsonb_build_object('ok',true);END IF;
 PERFORM public.flow_backend_rpc('quota',jsonb_build_object('buckets',jsonb_build_array(jsonb_build_array('exhibition-call:'||sid::text||':'||floor(extract(epoch FROM t)/60)::text,20,extract(epoch FROM(t+interval '2 minutes'))::bigint*1000))));
 IF p_operation='asset' THEN
  SELECT result INTO v FROM public.flow_exhibition_jobs WHERE session_id=sid AND id=(p_payload->>'imageId')::uuid AND kind IN('world','edit') AND status='complete';
  IF v IS NULL THEN RAISE EXCEPTION 'reference_not_owned';END IF;RETURN v;
 END IF;
 IF p_operation='result' THEN
  SELECT * INTO j FROM public.flow_exhibition_jobs WHERE session_id=sid AND id=(p_payload->>'requestId')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION 'request_conflict';END IF;RETURN jsonb_build_object('status',j.status,'result',j.result);
 END IF;
 rid:=(p_payload->>'requestId')::uuid;h:=p_payload->>'hash';
 IF p_operation='share' THEN
  IF p_payload->'consent' IS DISTINCT FROM 'true'::jsonb OR length(p_payload->>'text') NOT BETWEEN 1 AND 500 OR jsonb_typeof(p_payload->'keywords') IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload->'keywords') NOT BETWEEN 1 AND 12 THEN RAISE EXCEPTION 'invalid_input';END IF;
  SELECT body_hash INTO k FROM public.flow_public_reflections WHERE id=rid;
  IF FOUND THEN IF k<>h THEN RAISE EXCEPTION 'request_conflict';END IF;RETURN jsonb_build_object('saved',true,'replayed',true,'status',(SELECT status FROM public.flow_public_reflections WHERE id=rid));END IF;
  PERFORM public.flow_backend_rpc('quota',jsonb_build_object('buckets',jsonb_build_array(jsonb_build_array('exhibition-share:'||sid::text,1,extract(epoch FROM(t+interval '1 day'))::bigint*1000))));
  INSERT INTO public.flow_public_reflections(id,body_hash,text,keywords,consent,is_test) VALUES(rid,h,p_payload->>'text',p_payload->'keywords',true,coalesce((p_payload->>'isTest')::boolean,false));
  RETURN jsonb_build_object('saved',true,'replayed',false,'status','pending');
 END IF;
 IF p_operation='reserve' THEN
  k:=p_payload->>'kind';IF k NOT IN('world','edit','reflection') OR length(h)<>64 THEN RAISE EXCEPTION 'invalid_input';END IF;
  SELECT * INTO j FROM public.flow_exhibition_jobs WHERE id=rid;
  IF FOUND THEN IF j.session_id<>sid OR j.body_hash<>h OR j.kind<>k THEN RAISE EXCEPTION 'request_conflict';END IF;IF j.status='complete' THEN RETURN jsonb_build_object('cached',true,'result',j.result);END IF;RAISE EXCEPTION 'request_already_reserved';END IF;
  IF EXISTS(SELECT 1 FROM public.flow_exhibition_jobs WHERE session_id=sid AND kind=k) THEN RAISE EXCEPTION 'quota_exceeded';END IF;
  SELECT count(*) INTO n FROM public.flow_exhibition_jobs WHERE status IN('pending','unknown');
  n:=n+(SELECT count(*) FROM public.flow_exhibition_uncertain);
  IF n>=least(4,greatest(1,(p_payload->>'concurrency')::int)) THEN RAISE EXCEPTION 'quota_exceeded';END IF;
  cap:=least(100,greatest(1,(p_payload->>'dailyMax')::int));
  PERFORM public.flow_backend_rpc('quota',jsonb_build_object('buckets',jsonb_build_array(jsonb_build_array('exhibition-paid:'||to_char(t AT TIME ZONE 'UTC','YYYY-MM-DD'),cap,extract(epoch FROM(t+interval '1 day'))::bigint*1000))));
  INSERT INTO public.flow_exhibition_jobs(id,session_id,kind,body_hash,status) VALUES(rid,sid,k,h,'pending');RETURN jsonb_build_object('cached',false);
 END IF;
 IF p_operation='asset_prepare' THEN
  UPDATE public.flow_exhibition_jobs SET result=p_payload->'asset' WHERE id=rid AND session_id=sid AND status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'request_conflict';END IF;RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_operation='finish' THEN
  IF p_payload->>'status' NOT IN('complete','unknown','failed') OR octet_length((p_payload->'result')::text)>24000 THEN RAISE EXCEPTION 'invalid_input';END IF;
  UPDATE public.flow_exhibition_jobs SET status=p_payload->>'status',result=p_payload->'result' WHERE id=rid AND session_id=sid AND status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'request_conflict';END IF;RETURN jsonb_build_object('ok',true);
 END IF;
 RAISE EXCEPTION 'invalid_operation';
END $fn$;
REVOKE ALL ON public.flow_exhibition_sessions,public.flow_exhibition_jobs,public.flow_public_reflections,public.flow_exhibition_cleanup,public.flow_exhibition_uncertain FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_exhibition_rpc(text,jsonb) FROM PUBLIC;
DO $roles$ DECLARE r text;BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON public.flow_exhibition_sessions,public.flow_exhibition_jobs,public.flow_public_reflections,public.flow_exhibition_cleanup,public.flow_exhibition_uncertain FROM %I',r);EXECUTE format('REVOKE ALL ON FUNCTION public.flow_exhibition_rpc(text,jsonb) FROM %I',r);END IF;END LOOP;
END $roles$;
GRANT EXECUTE ON FUNCTION public.flow_exhibition_rpc(text,jsonb) TO service_role;
COMMIT;
