-- Server-only settings (e.g. the Telegram chat that receives shop alerts). RLS on and no
-- policies: only the service role reads or writes; nothing is exposed over the public API.
create table public.private_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.private_settings enable row level security;
revoke all on table public.private_settings from public, anon, authenticated;

create trigger private_settings_updated_at before update on public.private_settings
  for each row execute function public.set_updated_at();
