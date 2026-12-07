// iyzico ödeme sonucunu bu adrese POST eder (form: token=...).
// Sonucu iyzico'dan tekrar sorgular, tutarı ve sepet kodunu doğrular, rezervasyonu günceller
// ve sürücüyü sitedeki Rezervasyonlarım sayfasına yönlendirir.
// JWT doğrulaması KAPALI deploy edilmeli:  supabase functions deploy iyzico-callback --no-verify-jwt
// Gerekli secret: SITE_URL (ör. https://kullanici.github.io/parkist)
import { createClient } from "npm:@supabase/supabase-js@2";
import { iyzico } from "../_shared/iyzico.ts";

const SITE = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");
const go = (q: string) => new Response(null, { status: 303, headers: { Location: `${SITE}/rezervasyonlar.html?${q}` } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return go("odeme=hata");
  try {
    const form = await req.formData();
    const token = String(form.get("token") ?? "");
    if (!token) return go("odeme=hata");

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: b } = await admin.from("bookings").select("id,code,status,total").eq("payment_token", token).single();
    if (!b) return go("odeme=hata");

    const r = await iyzico("/payment/iyzipos/checkoutform/auth/ecom/detail", { locale: "tr", token });
    const ok = r.status === "success" && r.paymentStatus === "SUCCESS" && r.basketId === b.code &&
      Math.abs(Number(r.paidPrice) - Number(b.total)) < 0.01;

    if (ok) {
      if (b.status !== "paid") {
        await admin.from("bookings").update({ status: "paid", payment_id: String(r.paymentId), updated_at: new Date().toISOString() }).eq("id", b.id);
      }
      return go(`odeme=ok&kod=${encodeURIComponent(b.code)}`);
    }
    if (b.status === "pending_payment") {
      await admin.from("bookings").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", b.id);
    }
    return go("odeme=hata");
  } catch (_e) {
    return go("odeme=hata");
  }
});
