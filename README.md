# ERCİYES LIVE

**Sor. Cevapla. Tartış.**

Akademik sunumlar, kongreler ve tıp eğitimi için sade ve profesyonel bir canlı
soru-cevap / anket uygulaması. Mentimeter/Kahoot'a benzer şekilde çalışır:
katılımcılar QR kod veya 6 haneli kodla, üyelik gerekmeden anonim olarak
katılır; siz projektörden soruları yayınlar, cevap sayısını canlı izler ve
sonuçları istediğiniz anda ekrana yansıtırsınız.

*Erciyes Nefroloji BD*

---

## İçindekiler

1. [Mimari Özeti](#1-mimari-özeti)
2. [Supabase Projesi Oluşturma](#2-supabase-projesi-oluşturma)
3. [Veritabanı Tablolarını Oluşturma](#3-veritabanı-tablolarını-oluşturma)
4. [Yönetici Kullanıcısı Oluşturma](#4-yönetici-kullanıcısı-oluşturma)
5. [Environment Variable'ları Ekleme](#5-environment-variablelari-ekleme)
6. [Uygulamayı Lokal Çalıştırma](#6-uygulamayı-lokal-çalıştırma)
7. [GitHub'a Yükleme](#7-githuba-yükleme)
8. [Vercel'e Deploy Etme](#8-vercele-deploy-etme)
9. [QR Kodun Gerçek Adrese Bağlanması](#9-qr-kodun-gerçek-adrese-bağlanması)
10. [Kullanım Kılavuzu](#10-kullanım-kılavuzu)
11. [Sorun Giderme](#11-sorun-giderme)

---

## 1. Mimari Özeti

| Katman | Teknoloji |
|---|---|
| Frontend | Next.js 16 (App Router) + React 19 + TypeScript |
| Stil | Tailwind CSS |
| Veritabanı / Realtime / Auth | Supabase (Postgres + Realtime + Supabase Auth) |
| Grafikler | Recharts |
| QR Kod | qrcode.react |

**Güvenlik mimarisi (önemli):** Doğru cevabın ve henüz açıklanmamış
sonuçların katılımcılara sızmaması için üç katmanlı bir koruma var:

- **Yönetici (siz):** Supabase Authentication ile giriş yaparsınız. Giriş
  yapmış tarayıcınız veritabanına "authenticated" olarak bağlanır ve tüm
  tablolara (doğru cevaplar dahil) doğrudan erişebilir.
- **Katılımcı / Sunum ekranı:** Kimlik doğrulaması yapılmaz ("anon"
  bağlantı). Bu taraf `questions` ve `answers` tablolarını **doğrudan
  okuyamaz** — sadece veritabanında tanımlı, güvenli (SECURITY DEFINER)
  fonksiyonlar üzerinden veri alır. Bu fonksiyonlar, siz "Sonuçları Göster"
  demeden sonuç dağılımını veya doğru cevabı **asla döndürmez**.
  (Bkz. `supabase/migrations/0001_init.sql` içindeki ayrıntılı yorum.)
- **Realtime bildirimleri:** Katılımcı/sunum tarafı `questions`/`answers`
  tablolarını dinleyemediği için, yönetici her işlem yaptığında (yayınla,
  kapat, sonuç göster vb.) `sessions.updated_at` alanı güncellenir — bu,
  katılımcı tarafının "bir şey değişti, yeniden sorgula" sinyalidir.

---

## 2. Supabase Projesi Oluşturma

1. [supabase.com](https://supabase.com) adresine gidin, ücretsiz bir hesap
   açın (GitHub ile giriş yapabilirsiniz).
2. **New Project** butonuna basın.
3. Bir proje adı girin (örn. `erciyes-live`), güçlü bir veritabanı şifresi
   belirleyin ve **kaydedin** (ileride lazım olabilir), bölge olarak
   Avrupa'ya yakın bir bölge seçin (örn. `Central EU (Frankfurt)`).
4. Proje oluşturulana kadar (~2 dakika) bekleyin.

---

## 3. Veritabanı Tablolarını Oluşturma

1. Supabase Dashboard'da sol menüden **SQL Editor**'ı açın.
2. **New query** ile yeni bir sorgu sekmesi açın.
3. Bu depodaki `supabase/migrations/0001_init.sql` dosyasının **tüm
   içeriğini** kopyalayıp SQL Editor'a yapıştırın, sağ alttaki **Run**
   butonuna basın. Tablolar, güvenlik politikaları (RLS) ve gerekli
   fonksiyonlar otomatik oluşturulur.
4. (İsteğe bağlı, önerilir) Aynı şekilde `supabase/seed.sql` dosyasının
   içeriğini de yeni bir sorguya yapıştırıp çalıştırın — bu, "İntravenöz
   Sıvı Tedavisi – 2026" adlı örnek bir oturum ve 3 örnek soru (Soru 1, 2,
   3 — sizin belirttiğiniz sorular) ekler; uygulamayı ilk denemenizde hazır
   veri görmek için kullanışlıdır.

Bir şeyi yanlış yaptıysanız veya baştan başlamak isterseniz: SQL Editor'da
`drop table if exists public.answers, public.questions, public.sessions
cascade;` çalıştırıp migration'ı yeniden uygulayabilirsiniz.

---

## 4. Yönetici Kullanıcısı Oluşturma

Bu uygulamada "admin panel" girişi **Supabase Authentication** üzerinden
yapılır (e-posta + şifre). Kendinize bir yönetici hesabı oluşturmanız
gerekir:

1. Supabase Dashboard'da sol menüden **Authentication → Users** açın.
2. **Add user → Create new user** butonuna basın.
3. E-posta adresinizi ve bir şifre belirleyin.
4. **Auto Confirm User** seçeneğini işaretleyin (e-posta doğrulama adımını
   atlamak için) ve **Create user**'a basın.

Bu e-posta/şifre ile `/admin/login` sayfasından giriş yapacaksınız.

> Birden fazla eğitmen/asistan aynı paneli kullanacaksa, her biri için ayrı
> bir kullanıcı oluşturabilirsiniz — hepsi tüm oturumları görüp
> yönetebilir (basitlik için roller arasında ayrım yapılmamıştır).

---

## 5. Environment Variable'ları Ekleme

1. Supabase Dashboard'da **Project Settings → API** sayfasına gidin.
2. Şu üç değeri not edin:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public** anahtarı → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** anahtarı (⚠️ gizli tutun, asla tarayıcıya/GitHub'a
     göndermeyin) → `SUPABASE_SERVICE_ROLE_KEY`
3. Proje klasöründe `.env.local.example` dosyasını kopyalayıp
   `.env.local` adıyla kaydedin, değerleri doldurun:

```bash
cp .env.local.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

`.env.local` dosyası `.gitignore` içinde olduğu için GitHub'a yüklenmez —
gizli anahtarlarınız güvendedir.

---

## 6. Uygulamayı Lokal Çalıştırma

Node.js 20 veya üzeri kurulu olmalıdır ([nodejs.org](https://nodejs.org)).

```bash
npm install
npm run dev
```

Tarayıcıda [http://localhost:3000](http://localhost:3000) adresini açın.

- **Yönetici girişi:** `http://localhost:3000/admin/login`
- **Katılımcı ekranı:** `http://localhost:3000/join`
- Örnek veriyi (seed.sql) çalıştırdıysanız, katılımcı ekranından
  `473821` kodunu girerek örnek oturuma katılabilirsiniz.

Değişiklik yaptığınızda derlemenin hatasız olduğunu doğrulamak için:

```bash
npm run build
```

---

## 7. GitHub'a Yükleme

```bash
git init
git add .
git commit -m "İlk sürüm: ERCİYES LIVE"
```

GitHub'da yeni, **boş** bir repo oluşturun (README/gitignore eklemeden),
ardından:

```bash
git remote add origin https://github.com/KULLANICI_ADINIZ/erciyes-live.git
git branch -M main
git push -u origin main
```

---

## 8. Vercel'e Deploy Etme

1. [vercel.com](https://vercel.com) adresine gidin, GitHub hesabınızla
   giriş yapın.
2. **Add New → Project** ile az önce yüklediğiniz GitHub reposunu seçin.
3. Framework olarak Next.js otomatik algılanır, ayar değiştirmenize gerek
   yok.
4. **Environment Variables** bölümüne, `.env.local` dosyanızdaki 4
   değişkeni tek tek ekleyin:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` → **şimdilik boş bırakabilirsiniz**, ilk
     deploy'dan sonra Vercel'in size verdiği gerçek adresi buraya
     gireceksiniz (bkz. adım 9).
5. **Deploy** butonuna basın, ~1-2 dakika içinde uygulamanız yayınlanır.

---

## 9. QR Kodun Gerçek İnternet Adresine Bağlanması

Deploy tamamlandığında Vercel size `https://erciyes-live-xxxx.vercel.app`
gibi bir adres verir (isteğe bağlı olarak Vercel ayarlarından
`erciyes-live.vercel.app` gibi daha sade bir adrese de
özelleştirebilirsiniz).

1. Bu adresi kopyalayın.
2. Vercel projenizde **Settings → Environment Variables** açın,
   `NEXT_PUBLIC_APP_URL` değişkenini bu gerçek adresle güncelleyin (örn.
   `https://erciyes-live.vercel.app`, sonunda `/` **olmadan**).
3. **Settings → Deployments** üzerinden son deploy'u **Redeploy** edin
   (env değişkenleri yalnızca yeni bir build ile devreye girer).

Artık yönetici panelinde oluşturduğunuz QR kodlar ve katılım linkleri bu
gerçek adresi kullanacak — projektörden gösterdiğinizde katılımcıların
telefonu doğrudan çalışan uygulamaya bağlanır.

**Kendi alan adınızı kullanmak isterseniz** (örn. `sor.erciyes.edu.tr`):
Vercel projenizde **Settings → Domains** üzerinden alan adınızı ekleyin,
DNS sağlayıcınızda gösterilen CNAME/A kaydını oluşturun, ardından
`NEXT_PUBLIC_APP_URL` değerini bu alan adıyla güncelleyip yeniden deploy
edin.

---

## 10. Kullanım Kılavuzu

### Sunum günü öncesi
1. `/admin/login` ile giriş yapın.
2. **Yeni Oturum Oluştur** ile sunumunuzun adını girin (örn. "Böbrek
   Fizyolojisi – 2026 Bahar").
3. Oturum sayfasında **+ Yeni Soru** ile sorularınızı önceden hazırlayın
   (istediğiniz sırayla, ↑/↓ okları ile sıralayabilirsiniz).

### Sunum sırasında
1. Oturum sayfasındaki **🖥 Sunum Modunu Aç** linkine tıklayıp açılan
   sekmeyi projektöre yansıtın, tam ekran yapın (F11).
2. Katılımcılar telefonlarıyla ekrandaki QR kodu okutur veya
   `.../join` adresinden 6 haneli kodu girer.
3. Soru listesinden bir soru seçip **Soruyu Yayınla**'ya basın — soru
   anında hem katılımcı telefonlarında hem projektörde belirir.
4. Cevap sayısı canlı artar. Yeterli görünce **Cevapları Kapat**'a basın.
5. **Sonuçları Göster**'e basınca dağılım projektörde animasyonla açılır.
6. İsterseniz **Doğru Cevabı Göster**'e basarak doğru seçeneği vurgulayın.
7. **Sonraki Soru →** ile bir sonraki soruya geçin.

### Sunum sonrası
- Oturum sayfasındaki **Sonuçları CSV indir** linkiyle tüm cevapları Excel
  ile açılabilir CSV formatında dışa aktarabilirsiniz.
- **Oturumu Kapat** ile oturumu sonlandırın (yeni cevap kabul edilmez;
  istediğiniz zaman **Oturumu Yeniden Aç** ile tekrar açabilirsiniz).

---

## 11. Sorun Giderme

| Belirti | Olası neden / çözüm |
|---|---|
| `/admin` sayfasına girince sürekli login'e atıyor | Supabase Authentication'da kullanıcı oluşturmadınız veya yanlış şifre girdiniz (bkz. adım 4). |
| Katılımcı ekranı "Oturum bulunamadı" diyor | QR kod/link eski bir deploy'a ait olabilir; `NEXT_PUBLIC_APP_URL` değerini kontrol edin ve yeniden deploy edin. |
| Sonuçlar hiç gelmiyor / grafik boş | `supabase/migrations/0001_init.sql` dosyasının tamamen çalıştırıldığından emin olun (RPC fonksiyonları eksik olabilir). |
| "permission denied for table questions" hatası | RLS politikaları eksik kalmış olabilir — migration dosyasını SQL Editor'da tekrar çalıştırın. |
| Cevap gönderilince "zaten cevapladınız" hatası (ilk kez cevap veriyor olmanıza rağmen) | Tarayıcı localStorage'ı temizlenmemiş olabilir (aynı cihaz/tarayıcıdan önceden test etmiş olabilirsiniz) — normal davranıştır. |
| Vercel build hatası veriyor | Ortam değişkenlerinin (adım 5) Vercel'de eksiksiz girildiğinden emin olun; `npm run build`'u önce lokal çalıştırıp hatasız olduğunu doğrulayın. |

---

## Proje Yapısı

```
erciyes-live/
├─ supabase/
│  ├─ migrations/0001_init.sql   ← Tablolar, RLS, güvenli RPC fonksiyonları
│  └─ seed.sql                    ← Örnek oturum + 3 örnek soru
├─ src/
│  ├─ app/
│  │  ├─ admin/                  ← Yönetici paneli (login + dashboard + oturum kontrolü)
│  │  ├─ join/                   ← Katılım (kod girişi + QR hedefi /join/[code])
│  │  ├─ s/[sessionId]/          ← Katılımcının canlı soru ekranı
│  │  ├─ present/[sessionId]/    ← Projektör / sunum modu
│  │  └─ api/export/[sessionId]/ ← CSV dışa aktarma
│  ├─ components/                ← QuestionForm, ResultsChart, QRCodeBox, vb.
│  ├─ lib/
│  │  ├─ actions.ts               ← Yönetici server action'ları (Supabase authenticated)
│  │  ├─ supabase/                ← client/server/service Supabase istemcileri
│  │  └─ types.ts
│  └─ proxy.ts                    ← /admin rotalarını koruyan auth middleware
└─ README.md
```
