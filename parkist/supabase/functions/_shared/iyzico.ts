// iyzico istek imzalama (IYZWSv2 / HMAC-SHA256)
// İmzalanan metin: randomKey + uri path + istek gövdesi. Anahtar: secret key. Çıktı: hex.
// Authorization: "IYZWSv2 " + base64("apiKey:<key>&randomKey:<rnd>&signature:<hex>")
const BASE = Deno.env.get("IYZICO_BASE_URL") ?? "https://sandbox-api.iyzipay.com"; // canlı: https://api.iyzipay.com
const API_KEY = Deno.env.get("IYZICO_API_KEY") ?? "";
const SECRET = Deno.env.get("IYZICO_SECRET_KEY") ?? "";

async function hmacHex(key: string, msg: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function b64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

// deno-lint-ignore no-explicit-any
export async function iyzico(path: string, body: Record<string, unknown>): Promise<any> {
  if (!API_KEY || !SECRET) throw new Error("IYZICO_API_KEY / IYZICO_SECRET_KEY tanımlı değil (supabase secrets set ...)");
  const rnd = `${Date.now()}${Math.floor(Math.random() * 1e9)}`;
  const json = JSON.stringify(body);
  const signature = await hmacHex(SECRET, rnd + path + json);
  const auth = b64(`apiKey:${API_KEY}&randomKey:${rnd}&signature:${signature}`);
  const res = await fetch(BASE + path, {
    method: "POST",
    headers: { "Authorization": `IYZWSv2 ${auth}`, "x-iyzi-rnd": rnd, "Content-Type": "application/json", "Accept": "application/json" },
    body: json,
  });
  return await res.json();
}

export const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
