-- Permit the explicitly authorized 120-task daily ceiling without resetting usage.
-- Replace only the defensive ceiling in the existing atomic reservation RPC.
BEGIN;
DO $migration$
DECLARE
 definition text;
 old_limit text := 'cap:=least(100,greatest(1,(p_payload->>''dailyMax'')::int));';
 new_limit text := 'cap:=least(120,greatest(1,(p_payload->>''dailyMax'')::int));';
BEGIN
 SELECT pg_get_functiondef('public.flow_exhibition_rpc(text,jsonb)'::regprocedure) INTO definition;
 IF strpos(definition,old_limit)>0 THEN
  EXECUTE replace(definition,old_limit,new_limit);
 ELSIF strpos(definition,new_limit)=0 THEN
  RAISE EXCEPTION 'unexpected_reservation_rpc_definition';
 END IF;
END $migration$;
COMMIT;
