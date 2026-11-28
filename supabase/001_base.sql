-- FamChat · banco de dados base (vale para qualquer escopo)
-- Cada família só enxerga os próprios dados (regras "RLS" no fim do arquivo).

-- ---------- FAMÍLIAS E PESSOAS ----------
create table if not exists families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  extras jsonb not null default '{"combinados":false,"modulos":false,"escola":false}',
  pinned_note text,
  created_at timestamptz not null default now()
);

-- Uma pessoa dentro de uma família. user_id fica vazio até a pessoa entrar
-- (ex.: filho que ainda não usou o código de acesso).
create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 40),
  role text not null check (role in ('resp','filho','conv')),
  is_admin boolean not null default false,
  birth_year int,
  phone text,
  photo_path text,
  status_text text check (char_length(status_text) <= 60),
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);
create index if not exists members_user on members(user_id);

-- Código de uso único para entrar na família (filho sem e-mail, outro responsável).
create table if not exists access_codes (
  code text primary key,
  member_id uuid not null references members(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '24 hours',
  used_at timestamptz
);

-- ---------- CONVERSA DA FAMÍLIA ----------
create table if not exists messages (
  id bigint generated always as identity primary key,
  family_id uuid not null references families(id) on delete cascade,
  channel text not null default 'familia',
  author_id uuid references members(id) on delete set null,
  body text check (char_length(body) <= 2000),
  kind text not null default 'text' check (kind in ('text','system','photo')),
  photo_path text,
  created_at timestamptz not null default now()
);
create index if not exists messages_family_time on messages(family_id, channel, created_at desc);

-- ---------- TAREFAS ----------
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families(id) on delete cascade,
  kid_id uuid not null references members(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  day date not null default (now() at time zone 'America/Sao_Paulo')::date,
  needs_photo boolean not null default true,
  is_extra boolean not null default false,
  points int not null default 0,
  done_at timestamptz,
  photo_path text,       -- foto tirada na hora pela câmera do app
  redo_requested boolean not null default false,
  created_by uuid references members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists tasks_kid_day on tasks(kid_id, day);

-- Agenda do dia (foto) e "cheguei em casa": um registro por filho por dia.
create table if not exists daily_checks (
  family_id uuid not null references families(id) on delete cascade,
  kid_id uuid not null references members(id) on delete cascade,
  day date not null default (now() at time zone 'America/Sao_Paulo')::date,
  arrived_at timestamptz,
  agenda_photo_path text,
  agenda_at timestamptz,
  has_homework boolean,
  homework_done_at timestamptz,
  homework_photo_path text,
  primary key (kid_id, day)
);

-- ---------- SOS ----------
create table if not exists sos_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families(id) on delete cascade,
  by_member uuid not null references members(id) on delete cascade,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references members(id) on delete set null
);

-- Quem recebe aviso no celular (endereço de notificação do navegador).
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  created_at timestamptz not null default now()
);

-- ---------- FUNÇÕES DE APOIO ----------
-- Famílias do usuário logado.
create or replace function my_family_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select family_id from members where user_id = auth.uid()
$$;

create or replace function is_resp(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from members where family_id = fid and user_id = auth.uid() and role = 'resp')
$$;

create or replace function my_member_id(fid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from members where family_id = fid and user_id = auth.uid() limit 1
$$;

-- Criar família: quem cria vira responsável e admin.
create or replace function create_family(fam_name text, my_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'precisa entrar'; end if;
  insert into families(name) values (fam_name) returning id into fid;
  perform set_config('famchat.internal', 'on', true);
  insert into members(family_id, user_id, name, role, is_admin) values (fid, auth.uid(), my_name, 'resp', true);
  perform set_config('famchat.internal', 'off', true);
  insert into messages(family_id, kind, body) values (fid, 'system', 'FamChat da ' || fam_name || ' criado por ' || my_name || '. Esta conversa nunca trava.');
  return fid;
end $$;

-- Responsável gera código para um membro (ex.: o filho) entrar pelo celular dele.
create or replace function make_access_code(mid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text; fid uuid;
begin
  select family_id into fid from members where id = mid;
  if not is_resp(fid) then raise exception 'só responsável'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into access_codes(code, member_id) values (c, mid);
  return c;
end $$;

-- O celular do filho usa o código: liga o login dele àquele membro.
create or replace function redeem_access_code(c text) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid; fid uuid;
begin
  if auth.uid() is null then raise exception 'precisa entrar'; end if;
  select member_id into mid from access_codes
   where code = upper(trim(c)) and used_at is null and expires_at > now();
  if mid is null then raise exception 'código inválido ou vencido'; end if;
  -- código novo do responsável pode religar um celular trocado ou formatado
  perform set_config('famchat.internal', 'on', true);
  update members set user_id = auth.uid() where id = mid returning family_id into fid;
  perform set_config('famchat.internal', 'off', true);
  update access_codes set used_at = now() where code = upper(trim(c));
  insert into messages(family_id, kind, body)
    select family_id, 'system', name || ' entrou no FamChat.' from members where id = mid;
  return fid;
end $$;

-- ---------- REGRAS DE ACESSO (cada família isolada) ----------
alter table families enable row level security;
alter table members enable row level security;
alter table access_codes enable row level security;
alter table messages enable row level security;
alter table tasks enable row level security;
alter table daily_checks enable row level security;
alter table sos_requests enable row level security;
alter table push_subscriptions enable row level security;

create policy fam_read on families for select using (id in (select my_family_ids()));
create policy fam_update on families for update using (is_resp(id));

create policy mem_read on members for select using (family_id in (select my_family_ids()));
create policy mem_insert on members for insert with check (is_resp(family_id));
create policy mem_update_resp on members for update using (is_resp(family_id));
create policy mem_update_self on members for update using (user_id = auth.uid());
create policy mem_delete on members for delete using (is_resp(family_id));
-- access_codes: sem política = ninguém lê direto; só pelas funções acima.

create policy msg_read on messages for select using (family_id in (select my_family_ids()));
create policy msg_insert on messages for insert with check (
  family_id in (select my_family_ids()) and author_id = my_member_id(family_id));

create policy task_read on tasks for select using (family_id in (select my_family_ids()));
create policy task_resp_all on tasks for all using (is_resp(family_id)) with check (is_resp(family_id));
-- filho só marca a própria tarefa como feita (com foto)
create policy task_kid_done on tasks for update using (kid_id = my_member_id(family_id)) with check (kid_id = my_member_id(family_id));

create policy dc_read on daily_checks for select using (family_id in (select my_family_ids()));
create policy dc_kid_write on daily_checks for insert with check (kid_id = my_member_id(family_id));
create policy dc_kid_update on daily_checks for update using (kid_id = my_member_id(family_id));

create policy sos_read on sos_requests for select using (family_id in (select my_family_ids()));
create policy sos_insert on sos_requests for insert with check (by_member = my_member_id(family_id));
create policy sos_resolve on sos_requests for update using (is_resp(family_id));

create policy push_own on push_subscriptions for all
  using (member_id in (select id from members where user_id = auth.uid()))
  with check (member_id in (select id from members where user_id = auth.uid()));

-- Mensagens e tarefas chegam na hora em todos os celulares.
alter publication supabase_realtime add table messages, tasks, sos_requests, daily_checks, members;

-- Filho só pode mudar "feito" e a foto da própria tarefa, nada mais (nem pontos).
create or replace function kid_task_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_resp(new.family_id) then
    if (new.title, new.points, new.is_extra, new.needs_photo, new.kid_id, new.day, new.redo_requested)
       is distinct from (old.title, old.points, old.is_extra, old.needs_photo, old.kid_id, old.day, old.redo_requested) then
      raise exception 'filho só marca a tarefa como feita';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists kid_task_guard on tasks;
create trigger kid_task_guard before update on tasks for each row execute function kid_task_guard();

-- Ninguém muda o próprio papel (ex.: filho virar responsável) nem se liga a outra conta.
create or replace function member_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('famchat.internal', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := null;  -- só entra no app pelo código
    return new;
  end if;
  if new.family_id is distinct from old.family_id then raise exception 'não pode mudar de família'; end if;
  if new.user_id is distinct from old.user_id and new.user_id is not null then raise exception 'use o código de acesso'; end if;
  if not is_resp(old.family_id) and (new.role, new.is_admin) is distinct from (old.role, old.is_admin) then
    raise exception 'só responsável muda o papel';
  end if;
  return new;
end $$;
drop trigger if exists member_guard on members;
create trigger member_guard before insert or update on members for each row execute function member_guard();

-- Ninguém sem login chama as funções; as de gatilho não são chamadas diretamente.
revoke execute on function create_family(text,text), is_resp(uuid), kid_task_guard(), make_access_code(uuid), member_guard(), my_family_ids(), my_member_id(uuid), redeem_access_code(text) from public, anon;
revoke execute on function kid_task_guard(), member_guard() from authenticated;
grant execute on function create_family(text,text), is_resp(uuid), make_access_code(uuid), my_family_ids(), my_member_id(uuid), redeem_access_code(text) to authenticated;
revoke all on access_codes from anon, authenticated;
