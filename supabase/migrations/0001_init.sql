-- ERCİYES LIVE — Veritabanı Şeması
-- Bu dosyayı Supabase Dashboard > SQL Editor içine yapıştırıp çalıştırabilir,
-- ya da Supabase CLI ile "supabase db push" komutuyla uygulayabilirsiniz.

create extension if not exists "pgcrypto";

-- ══════════════════════════════════════════════════════════════════════════
-- TABLOLAR
-- ══════════════════════════════════════════════════════════════════════════

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  code text not null unique,
  status text not null default 'active' check (status in ('active', 'closed')),
  active_question_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- NOT (ÖNEMLİ): Anonim (anon) katılımcılar, doğru cevabın ve henüz açıklanmamış
-- sonuçların sızmaması için "questions" ve "answers" tablolarına DOĞRUDAN select/realtime
-- erişimine sahip DEĞİLDİR (aşağıdaki RLS bölümüne bakın). Katılımcı ve sunum ekranları,
-- bir şeyin değiştiğini öğrenmek için SADECE "sessions" tablosunun realtime UPDATE
-- olayını dinler (bu tabloya anon SELECT izni var); asıl veriyi ise güvenli
-- (SECURITY DEFINER) RPC fonksiyonları üzerinden çeker. Bu yüzden yönetici tarafındaki
-- her durum değişikliğinde (soru yayınlama/kapatma/sonuç gösterme/sonraki soru) uygulama
-- kodu "sessions.updated_at" alanını da günceller — bu, katılımcı tarafında "bir şey
-- değişti, yeniden sorgula" sinyali görevi görür.

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  type text not null check (
    type in ('multiple_choice', 'yes_no', 'true_false', 'likert', 'short_text', 'single_word')
  ),
  question_text text not null,
  options jsonb,
  correct_answer text,
  order_index int not null default 0,
  status text not null default 'draft' check (status in ('draft', 'active', 'closed')),
  show_results boolean not null default false,
  show_correct boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.sessions
  drop constraint if exists fk_sessions_active_question;
alter table public.sessions
  add constraint fk_sessions_active_question
  foreign key (active_question_id) references public.questions(id) on delete set null;

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  device_id text not null,
  participant_name text,
  answer_value text not null,
  created_at timestamptz not null default now(),
  unique (question_id, device_id)
);

create index if not exists idx_questions_session on public.questions(session_id);
create index if not exists idx_answers_question on public.answers(question_id);
create index if not exists idx_answers_session on public.answers(session_id);

-- ══════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ══════════════════════════════════════════════════════════════════════════

alter table public.sessions enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;

-- sessions: yönetici (authenticated) tam erişim
drop policy if exists "admin_full_sessions" on public.sessions;
create policy "admin_full_sessions" on public.sessions
  for all to authenticated using (true) with check (true);

-- sessions: herkes (anon) sadece temel bilgileri okuyabilir (kod ile katılım için)
drop policy if exists "anon_read_sessions" on public.sessions;
create policy "anon_read_sessions" on public.sessions
  for select to anon using (true);

-- questions: yönetici tam erişim (doğru cevap dahil)
drop policy if exists "admin_full_questions" on public.questions;
create policy "admin_full_questions" on public.questions
  for all to authenticated using (true) with check (true);

-- questions: anon DOĞRUDAN tabloyu okuyamaz (doğru cevap sızmasın diye).
-- Katılımcılar sadece public_active_question view'ı ve RPC fonksiyonları üzerinden erişir.

-- answers: yönetici tam erişim
drop policy if exists "admin_full_answers" on public.answers;
create policy "admin_full_answers" on public.answers
  for all to authenticated using (true) with check (true);

-- answers: anon SADECE kendi cevabını ekleyebilir, okuyamaz
drop policy if exists "anon_insert_answers" on public.answers;
create policy "anon_insert_answers" on public.answers
  for insert to anon with check (true);

-- ══════════════════════════════════════════════════════════════════════════
-- GÜVENLİ (SECURITY DEFINER) FONKSİYONLAR — Katılımcı tarafı için
-- ══════════════════════════════════════════════════════════════════════════

-- Oturuma 6 haneli kodla katılım
create or replace function public.get_session_by_code(p_code text)
returns table (id uuid, title text, status text)
language sql security definer set search_path = public as $$
  select s.id, s.title, s.status
  from public.sessions s
  where s.code = p_code and s.status = 'active';
$$;
grant execute on function public.get_session_by_code(text) to anon, authenticated;

-- Oturumun o an "ekranda olan" sorusu (aktif VEYA henüz sonraki soruya geçilmemiş
-- kapatılmış soru olabilir — doğru cevap İÇERMEZ). Katılımcı ve sunum ekranları
-- bu fonksiyonu kullanır; question.status alanına göre cevap formu gösterilip
-- gösterilmeyeceğine karar verirler.
create or replace function public.get_session_question(p_session_id uuid)
returns table (
  id uuid, session_id uuid, type text, question_text text, options jsonb,
  order_index int, status text
)
language sql security definer set search_path = public as $$
  select q.id, q.session_id, q.type, q.question_text, q.options, q.order_index, q.status
  from public.questions q
  join public.sessions s on s.active_question_id = q.id
  where s.id = p_session_id;
$$;
grant execute on function public.get_session_question(uuid) to anon, authenticated;

-- Cevap gönderme (aktif soru kontrolü + tekrar cevap engelleme sunucu tarafında)
create or replace function public.submit_answer(
  p_question_id uuid, p_device_id text, p_answer_value text, p_participant_name text default null
)
returns table (ok boolean, message text)
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  v_session_id uuid;
begin
  select q.status, q.session_id into v_status, v_session_id
  from public.questions q where q.id = p_question_id;

  if v_session_id is null then
    return query select false, 'Soru bulunamadı.';
    return;
  end if;

  if v_status <> 'active' then
    return query select false, 'Bu soru artık cevap kabul etmiyor.';
    return;
  end if;

  begin
    insert into public.answers (question_id, session_id, device_id, answer_value, participant_name)
    values (p_question_id, v_session_id, p_device_id, p_answer_value, p_participant_name);
  exception when unique_violation then
    return query select false, 'Bu soruyu zaten cevapladınız.';
    return;
  end;

  return query select true, 'Cevabınız alındı.';
end;
$$;
grant execute on function public.submit_answer(uuid, text, text, text) to anon, authenticated;

-- Herkese açık canlı cevap sayısı (dağılımı göstermez, sadece toplam)
create or replace function public.get_answer_count(p_question_id uuid)
returns bigint
language sql security definer set search_path = public as $$
  select count(*)::bigint from public.answers where question_id = p_question_id;
$$;
grant execute on function public.get_answer_count(uuid) to anon, authenticated;

-- Sonuç dağılımı: show_results=false ise BOŞ döner (sunucu tarafında zorunlu gizlilik)
create or replace function public.get_public_results(p_question_id uuid)
returns table (
  answer_value text, cnt bigint, total bigint,
  show_results boolean, show_correct boolean, correct_answer text, question_type text, options jsonb
)
language plpgsql security definer set search_path = public as $$
declare
  v_show_results boolean;
  v_show_correct boolean;
  v_correct text;
  v_type text;
  v_options jsonb;
  v_total bigint;
begin
  select q.show_results, q.show_correct, q.correct_answer, q.type, q.options
    into v_show_results, v_show_correct, v_correct, v_type, v_options
  from public.questions q where q.id = p_question_id;

  select count(*) into v_total from public.answers where question_id = p_question_id;

  if not coalesce(v_show_results, false) then
    return query select null::text, 0::bigint, v_total, false, coalesce(v_show_correct, false), null::text, v_type, v_options;
    return;
  end if;

  return query
  select a.answer_value, count(*)::bigint, v_total,
         true, coalesce(v_show_correct, false),
         case when v_show_correct then v_correct else null end,
         v_type, v_options
  from public.answers a
  where a.question_id = p_question_id
  group by a.answer_value;
end;
$$;
grant execute on function public.get_public_results(uuid) to anon, authenticated;

-- Serbest metin / tek kelime cevapları (sadece show_results=true iken, isimsiz)
create or replace function public.get_text_answers(p_question_id uuid)
returns table (answer_value text)
language plpgsql security definer set search_path = public as $$
declare
  v_show_results boolean;
begin
  select q.show_results into v_show_results from public.questions q where q.id = p_question_id;
  if not coalesce(v_show_results, false) then
    return;
  end if;
  return query select a.answer_value from public.answers a where a.question_id = p_question_id order by a.created_at;
end;
$$;
grant execute on function public.get_text_answers(uuid) to anon, authenticated;
