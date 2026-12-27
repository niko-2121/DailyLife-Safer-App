-- Weinkeller im Claude-Artefakt: Webseite eines Weins und Flaschenbild abrufen.
-- Das Artefakt darf selbst keine fremden Seiten öffnen und ruft keller_netz.hole über den Supabase-Connector auf.
-- Das Schema ist nicht über die Web-Schnittstelle der App erreichbar; nur der Projektinhaber kann es nutzen.
-- Entfernen: drop schema keller_netz cascade; drop extension http;
create extension if not exists http with schema extensions;
create schema if not exists keller_netz;
revoke all on schema keller_netz from public, anon, authenticated;

create or replace function keller_netz.hole(u text, art text) returns jsonb
language plpgsql set search_path = '' as $fn$
declare
  r extensions.http_response; b bytea; h text; cs text; host text := lower(substring(u from '^https?://([^/?#:@]+)(?:[/?#]|$)')); typ text;
  ua constant text := 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
begin
  if host is null or host !~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$' or host ~ '\.(local|internal|lan|home|arpa|localhost)$' or length(u) > 2000 then
    return '{"ok":false,"error":"bad_url"}'::jsonb;
  end if;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '20000');
    perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '6000');
    r := extensions.http(('GET', u, array[
      extensions.http_header('User-Agent', ua),
      extensions.http_header('Accept-Language', 'de-CH,de;q=0.9,en;q=0.6'),
      extensions.http_header('Accept', case when art = 'bild' then 'image/jpeg,image/png,image/webp' else 'text/html,application/xhtml+xml,*/*;q=0.8' end),
      extensions.http_header('Referer', 'https://' || host || '/')
    ], null, null)::extensions.http_request);
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'unreachable', 'info', left(sqlerrm, 120));
  end;
  b := extensions.text_to_bytea(r.content);
  typ := lower(split_part(coalesce(r.content_type, ''), ';', 1));
  if art = 'bild' then
    if r.status <> 200 or typ !~ '^image/(jpe?g|png|webp|avif)$' or octet_length(b) > 5000000 or octet_length(b) < 500 then
      return jsonb_build_object('ok', false, 'error', 'image', 'status', r.status, 'typ', typ);
    end if;
    return jsonb_build_object('ok', true, 'bild', 'data:' || typ || ';base64,' || translate(encode(b, 'base64'), E'\n', ''));
  end if;
  if r.status <> 200 then return jsonb_build_object('ok', false, 'error', 'blocked', 'status', r.status); end if;
  if typ !~ 'html' then return jsonb_build_object('ok', false, 'error', 'no_page', 'typ', typ); end if;
  if octet_length(b) > 4000000 then b := substring(b from 1 for 4000000); end if;
  cs := upper(coalesce(substring(r.content_type from 'charset=["'']?([A-Za-z0-9_-]+)'), 'UTF-8'));
  begin h := convert_from(b, case when cs in ('ISO-8859-1', 'LATIN1', 'WINDOWS-1252') then 'WIN1252' else 'UTF8' end);
  exception when others then h := convert_from(b, 'LATIN1'); end;
  -- [^>]*? statt [^>]*: in Postgres bestimmt die erste Wiederholung, ob das ganze Muster genügsam ist
  h := regexp_replace(h, '<!--.*?-->', '', 'g');
  h := regexp_replace(h, '<style[^>]*?>.*?</style>', '', 'gi');
  h := regexp_replace(h, '<svg[^>]*?>.*?</svg>', '', 'gi');
  h := regexp_replace(h, '<noscript[^>]*?>.*?</noscript>', '', 'gi');
  h := regexp_replace(h, '<script(?![^>]*ld\+json)[^>]*?>.*?</script>', '', 'gi');
  h := regexp_replace(h, '\s(class|style)="[^"]*"', '', 'gi');
  h := regexp_replace(h, '\s{2,}', ' ', 'g');
  return jsonb_build_object('ok', true, 'url', u, 'html', left(h, 400000));
end $fn$;
revoke all on function keller_netz.hole(text, text) from public, anon, authenticated;
