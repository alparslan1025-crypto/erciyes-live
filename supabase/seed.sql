-- ERCİYES LIVE — Örnek Başlangıç Verisi
-- Supabase Dashboard > SQL Editor içinde çalıştırın (migration'dan SONRA).
-- "İntravenöz Sıvı Tedavisi – 2026" adlı örnek bir oturum ve 3 örnek soru oluşturur.

do $$
declare
  v_session_id uuid;
begin
  insert into public.sessions (title, code, status)
  values ('İntravenöz Sıvı Tedavisi – 2026', '473821', 'active')
  returning id into v_session_id;

  insert into public.questions (session_id, type, question_text, options, correct_answer, order_index, status)
  values
    (v_session_id, 'multiple_choice',
     '70 kg erişkin bir bireyde yaklaşık toplam vücut suyu ne kadardır?',
     '["20 L", "28 L", "42 L", "56 L"]'::jsonb, '2', 0, 'draft'),
    (v_session_id, 'yes_no',
     '1000 mL izotonik kristalloid verildiğinde bunun tamamı intravasküler alanda kalır mı?',
     null, 'hayir', 1, 'draft'),
    (v_session_id, 'multiple_choice',
     'IV sıvı tedavisinde en doğru yaklaşım hangisidir?',
     '["Mümkün olduğunca hızlı sıvı vermek", "Tüm hastalara aynı sıvıyı vermek", "Doğru sıvıyı, doğru hastaya, doğru dozda ve doğru zamanda vermek", "Yalnızca kan basıncına göre sıvı vermek"]'::jsonb,
     '2', 2, 'draft');
end $$;

-- Not: options dizisinde doğru cevap İNDEKSİ (0'dan başlayarak) correct_answer alanında tutulur.
-- Örn. "42 L" seçeneği options[2] olduğu için correct_answer = '2'.
