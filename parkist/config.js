/* Parkist ayarları.
   İki Supabase değeri boşsa site DEMO modunda çalışır: hesaplar, ilanlar ve rezervasyonlar yalnızca o tarayıcıda tutulur,
   SMS kodu ekranda gösterilir, ödeme alınmaz.
   Gerçek kullanım için README.md'deki adımları izle, sonra değerleri buraya yapıştır.
   anon anahtarı herkese açık olacak şekilde tasarlanmıştır; veriyi Row Level Security korur.
   service_role anahtarını ve iyzico gizli anahtarını ASLA buraya koyma. */
window.PARKIST_CONFIG = {
  supabaseUrl: '',          // ör. https://abcd1234.supabase.co
  supabaseAnonKey: '',      // Project Settings → API → anon public
  payments: 'demo',         // 'demo' ya da 'iyzico' (iyzico için Edge Function'ları kur)
  tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları'
};
