-- =====================================================================
-- Gestão de RH: estrutura do banco (Supabase / Postgres)
--
-- Como usar: Supabase > SQL Editor > New query > colar este arquivo > Run.
-- Pode ser executado de novo sem perder dados.
--
-- Primeiro acesso: o PRIMEIRO usuário criado em Authentication > Users vira
-- o administrador master. Os demais são criados por ele, dentro do sistema.
--
-- Segurança: o site nunca grava direto nas tabelas. Toda gravação passa pela
-- função "api" (supabase/functions/api). Aqui no banco, as regras de acesso
-- (RLS) garantem que um gestor só leia a própria empresa.
-- =====================================================================

create table if not exists public.companies (
  id bigint generated always as identity primary key,
  razao text not null, cnpj text not null default '', endereco text not null default '', cidade text not null default '',
  representante text not null default '', representante_cpf text not null default '',
  active boolean not null default true, created_at timestamptz not null default now()
);

create table if not exists public.vacancies (
  id bigint generated always as identity primary key,
  company_id bigint not null references public.companies (id),
  title text not null, department text not null default '', quantity integer not null default 1 check (quantity between 1 and 999),
  contract_type text not null default 'CLT', priority text not null default 'Média', reason text not null default 'Aumento de quadro',
  salary numeric(12, 2), opened_at date not null, deadline date, status text not null default 'Aberta', notes text not null default '',
  unique (company_id, id)
);

create table if not exists public.templates (
  id bigint generated always as identity primary key,
  company_id bigint not null references public.companies (id) on delete cascade,
  name text not null, contract_type text not null, body text not null,
  unique (company_id, id)
);

create table if not exists public.employees (
  id bigint generated always as identity primary key,
  company_id bigint not null references public.companies (id),
  name text not null, email text not null default '', phone text not null default '', birth_date date, cpf text not null default '',
  department text not null default '', role text not null default '', contract_type text not null default 'CLT', salary numeric(12, 2),
  hired_at date, status text not null default 'Ativo' check (status in ('Ativo', 'Desligado')), left_at date, data jsonb not null default '{}',
  unique (company_id, id)
);
create unique index if not exists employees_cpf on public.employees (company_id, cpf) where cpf <> '' and status = 'Ativo';

-- As chaves (company_id, id) impedem, no próprio banco, ligar registros de empresas diferentes.
create table if not exists public.admissions (
  id bigint generated always as identity primary key,
  company_id bigint not null references public.companies (id),
  token text not null unique, origin text not null check (origin in ('link', 'manual')),
  status text not null check (status in ('aguardando_dados', 'aguardando_assinatura', 'assinado', 'efetivado', 'cancelado')),
  name text not null, email text not null default '', phone text not null default '', job jsonb not null, data jsonb not null default '{}',
  template_id bigint, vacancy_id bigint, contract text, contract_hash text, missing jsonb not null default '[]',
  submitted_at timestamptz, signature jsonb, expires_at timestamptz not null, created_at timestamptz not null default now(),
  finished_at timestamptz, employee_id bigint,
  rev integer not null default 0, -- muda a cada gravação; evita que uma alteração apague outra feita ao mesmo tempo
  unique (company_id, id),
  foreign key (company_id, template_id) references public.templates (company_id, id) on delete set null (template_id),
  foreign key (company_id, vacancy_id) references public.vacancies (company_id, id),
  foreign key (company_id, employee_id) references public.employees (company_id, id)
);
create index if not exists admissions_vacancy on public.admissions (company_id, vacancy_id);
create index if not exists admissions_employee on public.admissions (company_id, employee_id);
create index if not exists admissions_template on public.admissions (company_id, template_id);

create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  company_id bigint not null references public.companies (id),
  title text not null, body text not null, audience text not null, author text not null, created_at timestamptz not null default now(),
  unique (company_id, id)
);

create table if not exists public.recipients (
  id bigint generated always as identity primary key,
  company_id bigint not null, announcement_id bigint not null, employee_id bigint not null,
  token text not null unique, email_status text not null default 'pendente', email_at timestamptz,
  read_at timestamptz, confirmed_at timestamptz, reply text not null default '',
  unique (announcement_id, employee_id),
  foreign key (company_id, announcement_id) references public.announcements (company_id, id) on delete cascade,
  foreign key (company_id, employee_id) references public.employees (company_id, id)
);
create index if not exists recipients_announcement on public.recipients (company_id, announcement_id);
create index if not exists recipients_employee on public.recipients (company_id, employee_id);

-- ---------------------------------------------------------------------
-- Usuários do sistema (1:1 com auth.users)
--   master      vê todas as empresas, cria usuários e troca senhas
--   gestor      cuida de contratações, vagas, equipe e comunicados da própria empresa
--   funcionario vê e responde os comunicados dele, os próprios dados e o próprio contrato
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null, email text not null, role text not null check (role in ('master', 'gestor', 'funcionario')),
  company_id bigint references public.companies (id), employee_id bigint unique,
  blocked boolean not null default false, must_change boolean not null default false, created_at timestamptz not null default now(),
  constraint profiles_company check ((role = 'master') = (company_id is null)),
  constraint profiles_employee check ((role = 'funcionario') = (employee_id is not null)),
  foreign key (company_id, employee_id) references public.employees (company_id, id)
);
create index if not exists profiles_company_idx on public.profiles (company_id);

-- O primeiro usuário do projeto vira master. Quem aparecer depois sem ter sido
-- cadastrado pelo sistema fica sem perfil e, portanto, sem acesso a nada.
create or replace function public.first_user_is_master() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(7301);
  if not exists (select 1 from public.profiles) then
    insert into public.profiles (id, name, email, role)
    values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)), new.email, 'master');
  end if;
  return new;
end $$;
drop trigger if exists first_user_is_master on auth.users;
create trigger first_user_is_master after insert on auth.users for each row execute function public.first_user_is_master();

-- Se o usuário foi criado antes deste arquivo, promove o mais antigo.
insert into public.profiles (id, name, email, role)
select id, split_part(email, '@', 1), email, 'master' from auth.users
where not exists (select 1 from public.profiles) order by created_at limit 1;

-- Nunca ficar sem master ativo.
create or replace function public.keep_one_master() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'master' and not old.blocked and (tg_op = 'DELETE' or new.role <> 'master' or new.blocked) then
    perform pg_advisory_xact_lock(7302);
    if not exists (select 1 from public.profiles where id <> old.id and role = 'master' and not blocked) then
      raise exception 'É preciso haver ao menos um administrador master ativo.' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists keep_one_master on public.profiles;
create trigger keep_one_master before update or delete on public.profiles for each row execute function public.keep_one_master();

-- ---------------------------------------------------------------------
-- Quem está pedindo? Bloqueio e suspensão valem na hora, mesmo com sessão aberta.
-- ---------------------------------------------------------------------
create or replace function public.is_master() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'master' and not blocked);
$$;
create or replace function public.my_company() returns bigint
language sql stable security definer set search_path = '' as $$
  select p.company_id from public.profiles p join public.companies c on c.id = p.company_id
  where p.id = auth.uid() and p.role = 'gestor' and not p.blocked and c.active;
$$;

-- ---------------------------------------------------------------------
-- Consultas prontas (security_invoker: respeitam as regras de quem consulta)
-- ---------------------------------------------------------------------
create or replace view public.vacancy_stats with (security_invoker = true) as
select v.*, coalesce(a.filled, 0) as filled, coalesce(a.in_progress, 0) as in_progress
from public.vacancies v left join (
  select company_id, vacancy_id, count(*) filter (where status = 'efetivado') as filled,
    count(*) filter (where status not in ('efetivado', 'cancelado')) as in_progress
  from public.admissions group by 1, 2) a on a.company_id = v.company_id and a.vacancy_id = v.id;

create or replace view public.announcement_stats with (security_invoker = true) as
select a.*, count(r.id) as total, count(r.read_at) as opened, count(r.confirmed_at) as confirmed
from public.announcements a left join public.recipients r on r.announcement_id = a.id group by a.id;

create or replace view public.company_stats with (security_invoker = true) as
select c.id, c.razao, c.cnpj, c.active,
  (select count(*) from public.employees e where e.company_id = c.id and e.status = 'Ativo') as employees,
  (select coalesce(sum(greatest(0, v.quantity - v.filled)), 0) from public.vacancy_stats v where v.company_id = c.id and v.status in ('Aberta', 'Pausada')) as vacancies,
  (select count(*) from public.admissions a where a.company_id = c.id and a.status not in ('efetivado', 'cancelado')) as admissions
from public.companies c;

-- ---------------------------------------------------------------------
-- Operações que precisam acontecer por inteiro ou não acontecer
-- ---------------------------------------------------------------------
create or replace function public.finish_admission(p_company bigint, p_id bigint, p_rev integer, p_employee jsonb) returns bigint
language plpgsql set search_path = '' as $$
declare a public.admissions; e bigint;
begin
  select * into a from public.admissions where company_id = p_company and id = p_id for update;
  if a.id is null or a.rev <> p_rev or a.status not in ('aguardando_assinatura', 'assinado') then return null; end if;
  insert into public.employees (company_id, name, email, phone, birth_date, cpf, department, role, contract_type, salary, hired_at, status, data)
  select p_company, r.name, r.email, r.phone, r.birth_date, r.cpf, r.department, r.role, r.contract_type, r.salary, r.hired_at, 'Ativo', r.data
  from jsonb_populate_record(null::public.employees, p_employee) r returning id into e;
  update public.admissions set status = 'efetivado', employee_id = e, finished_at = now(), rev = rev + 1 where id = a.id;
  if a.vacancy_id is not null then
    perform 1 from public.vacancies where id = a.vacancy_id for update;
    update public.vacancies v set status = 'Preenchida' where v.id = a.vacancy_id and v.status = 'Aberta'
      and v.quantity <= (select count(*) from public.admissions x where x.vacancy_id = v.id and x.status = 'efetivado');
  end if;
  return e;
end $$;

create or replace function public.create_announcement(p_company bigint, p_title text, p_body text, p_audience text, p_author text, p_mode text, p_departments text[], p_employees bigint[]) returns bigint
language plpgsql set search_path = '' as $$
declare n bigint;
begin
  insert into public.announcements (company_id, title, body, audience, author) values (p_company, p_title, p_body, p_audience, p_author) returning id into n;
  insert into public.recipients (company_id, announcement_id, employee_id, token)
  select p_company, n, e.id, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') from public.employees e
  where e.company_id = p_company and e.status = 'Ativo'
    and (p_mode = 'all' or (p_mode = 'departments' and e.department = any (p_departments)) or (p_mode = 'employees' and e.id = any (p_employees)));
  if not found then raise exception 'Nenhum colaborador ativo nessa seleção' using errcode = 'P0001'; end if;
  return n;
end $$;

-- Derruba as sessões abertas de uma pessoa (senha trocada ou acesso bloqueado).
create or replace function public.end_sessions(p_user uuid) returns void
language sql security definer set search_path = '' as $$ delete from auth.sessions where user_id = p_user; $$;

-- ---------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['companies', 'vacancies', 'templates', 'employees', 'admissions', 'announcements', 'recipients', 'profiles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists leitura on public.%I', t);
    if t = 'companies' then
      execute 'create policy leitura on public.companies for select to authenticated using ((select public.is_master()) or id = (select public.my_company()))';
    elsif t = 'profiles' then
      execute 'create policy leitura on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_master()))';
    else
      execute format('create policy leitura on public.%I for select to authenticated using ((select public.is_master()) or company_id = (select public.my_company()))', t);
    end if;
  end loop;
  foreach t in array array['vacancy_stats', 'announcement_stats', 'company_stats'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated, service_role', t);
  end loop;
end $$;

revoke execute on function public.first_user_is_master(), public.keep_one_master(), public.end_sessions(uuid),
  public.finish_admission(bigint, bigint, integer, jsonb),
  public.create_announcement(bigint, text, text, text, text, text, text[], bigint[]),
  public.is_master(), public.my_company() from public, anon, authenticated;
grant execute on function public.is_master(), public.my_company() to authenticated, service_role;
grant execute on function public.end_sessions(uuid), public.finish_admission(bigint, bigint, integer, jsonb),
  public.create_announcement(bigint, text, text, text, text, text, text[], bigint[]) to service_role;

-- Confira: deve mostrar o administrador master (ou nada, se você ainda não criou o primeiro usuário).
select name, email, role from public.profiles where role = 'master';
