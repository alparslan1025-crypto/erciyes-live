/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Geliştirme sunucusuna aynı WiFi ağındaki telefon/tablet gibi cihazlardan
  // erişilebilmesi için (prova/test amaçlı). Üretimde (Vercel) bu ayarın
  // hiçbir etkisi yoktur.
  allowedDevOrigins: ["192.168.1.150"],
};

module.exports = nextConfig;
