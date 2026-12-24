-- Original PDFs of a session, shown inside the app. A row is registered first (name, size, sha256);
-- the bytes are accepted afterwards by PUT /api/files/[id] only if they match that sha256.
create table if not exists study.session_files (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references study.sessions(id) on delete cascade,
  name text not null,
  bytes integer not null check (bytes > 0 and bytes <= 4000000),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  data_b64 text,
  created_at timestamptz not null default now(),
  unique (session_id, sha256)
);
alter table study.session_files enable row level security;
revoke all on study.session_files from public, anon, authenticated;
grant select, insert, update on study.session_files to service_role;
