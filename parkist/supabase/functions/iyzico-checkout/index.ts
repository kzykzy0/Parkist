// Ödeme başlatır: giriş yapmış sürücünün "ödeme bekliyor" durumundaki rezervasyonu için
// iyzico Checkout Form oluşturur ve ödeme sayfası adresini (paymentPageUrl) döner.
// Gerekli secret'lar: IYZICO_API_KEY, IYZICO_SECRET_KEY, (isteğe bağlı) IYZICO_BASE_URL, SITE_ORIGIN
// SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY Supabase tarafından otomatik sağlanır.
import { createClient } from "npm:@supabase/supabase-js@2";
import { cors, iyzico } from "../_shared/iyzico.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const userClient = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Giriş yapmalısın." }, 401);

    const { booking_id } = await req.json();
    const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: b, error } = await admin.from("bookings").select("*").eq("id", booking_id).eq("user_id", user.id).single();
    if (error || !b) return json({ error: "Rezervasyon bulunamadı." }, 404);
    if (b.status !== "pending_payment") return json({ error: "Bu rezervasyon ödeme beklemiyor." }, 400);
    // Anında rezervasyonda 20 dakika, sahibin onayladığı talepte onaydan itibaren 12 saat ödeme süresi var.
    const windowMin = b.approved_at ? 12 * 60 : 20;
    if (Date.now() - new Date(b.approved_at ?? b.created_at).getTime() > windowMin * 60 * 1000) {
      await admin.from("bookings").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", b.id);
      return json({ error: "Ödeme süresi doldu. Lütfen yeniden rezervasyon yap." }, 400);
    }

    const price = Number(b.total).toFixed(2);
    const parts = String(b.contact_name || "Parkist Kullanıcısı").trim().split(/\s+/);
    const name = parts.shift() || "Parkist";
    const surname = parts.join(" ") || name;
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "127.0.0.1";
    const address = { contactName: b.contact_name || name, city: "Istanbul", country: "Turkey", address: `${b.spot_district ?? ""}, İstanbul` };

    const body = {
      locale: "tr",
      conversationId: b.id,
      price,
      paidPrice: price,
      currency: "TRY",
      basketId: b.code,
      paymentGroup: "PRODUCT",
      callbackUrl: `${URL_}/functions/v1/iyzico-callback`,
      enabledInstallments: [1],
      buyer: {
        id: user.id, name, surname,
        identityNumber: "11111111111", // TC kimlik no toplamıyorsan iyzico'nun önerdiği sabit değer; iyzico ile teyit et
        email: b.contact_email, gsmNumber: b.contact_phone,
        registrationAddress: address.address, city: "Istanbul", country: "Turkey", ip,
      },
      shippingAddress: address,
      billingAddress: address,
      basketItems: [{
        id: String(b.spot_id), name: `Park yeri: ${b.spot_title}`.slice(0, 100),
        category1: "Otopark", itemType: "VIRTUAL", price,
        // Pazaryeri modelinde: subMerchantKey: <park yeri sahibinin alt üye işyeri anahtarı>, subMerchantPrice: <sahibe kalan tutar>
      }],
    };

    const r = await iyzico("/payment/iyzipos/checkoutform/initialize/auth/ecom", body);
    if (r.status !== "success") return json({ error: r.errorMessage || "Ödeme başlatılamadı." }, 502);
    await admin.from("bookings").update({ payment_token: r.token, updated_at: new Date().toISOString() }).eq("id", b.id);
    return json({ paymentPageUrl: r.paymentPageUrl, token: r.token });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
