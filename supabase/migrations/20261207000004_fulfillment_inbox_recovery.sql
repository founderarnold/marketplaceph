-- Reclaim an event only after its worker lease expires. Reservation and release
-- RPCs remain idempotent, so a worker that completes late cannot restore twice.
alter table public.negosyodepot_integration_inbox
  add column processing_token uuid not null default gen_random_uuid();

create function public.claim_negosyodepot_inbox_retry(
  target_event_id text, target_payload_sha256 text
) returns text
language plpgsql security definer set search_path = public as $$
declare inbox public.negosyodepot_integration_inbox%rowtype;
begin
  select * into inbox from public.negosyodepot_integration_inbox
    where source_event_id = target_event_id for update;
  if not found then return 'missing'; end if;
  if inbox.payload_sha256 <> target_payload_sha256 then return 'conflict'; end if;
  if inbox.status = 'succeeded' then return 'duplicate'; end if;
  if inbox.status = 'processing' and inbox.received_at > now() - interval '5 minutes' then
    return 'busy';
  end if;
  update public.negosyodepot_integration_inbox
    set status = 'processing', received_at = now(), processed_at = null,
        last_error_code = null, processing_token = gen_random_uuid()
    where source_event_id = target_event_id
    returning processing_token into inbox.processing_token;
  return 'claimed:' || inbox.processing_token::text;
end;
$$;

revoke all on function public.claim_negosyodepot_inbox_retry(text,text) from public, anon, authenticated;
grant execute on function public.claim_negosyodepot_inbox_retry(text,text) to service_role;
