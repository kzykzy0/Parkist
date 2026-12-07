#!/usr/bin/env python3
"""Parkist sayfa üreticisi.
Ortak üst menü, footer ve hukuki metinler buradan basılır. Bir metni değiştirince:  python3 build.py
Çıktı: bu klasördeki *.html dosyaları (GitHub Pages bunları olduğu gibi yayınlar)."""
import os, re, html
ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')          # sayfa gövdeleri (src/*.html)
V = '2'                                   # önbellek sürümü: css/js değişince artır

# ---- Şirket bilgileri (hukuki metinlerde kullanılır). ÖRNEK değerlerdir, kendi bilgilerinle değiştir. ----
CO = dict(
  unvan='Parkist Teknoloji Anonim Şirketi', kisa='Parkist',
  adres='Örnek Mah. Otopark Sok. No: 1 D: 2, 34710 Kadıköy / İstanbul',
  mersis='0123 4567 8901 2345', vd='Kadıköy Vergi Dairesi', vkn='1234567890',
  ticsicil='İstanbul Ticaret Sicili Müdürlüğü, sicil no 000000-5',
  eposta='destek@parkist.example', kvkk='kvkk@parkist.example', kep='parkist@hs01.kep.tr',
  tel='0850 000 00 00', site='parkist.example', tarih='7 Aralık 2026', surum='1.0'
)

NAV = [('nasil-calisir.html','Nasıl çalışır'),('garanti.html','Park garantisi'),
       ('kurumsal.html','Kurumsal'),('sss.html','SSS'),('kirala.html','Park yerimi kirala'),('panel.html','Sahip paneli'),('rezervasyonlar.html','Rezervasyonlarım')]
LEGAL = [('kvkk.html','KVKK aydınlatma metni'),('kullanim-kosullari.html','Kullanım koşulları'),
         ('mesafeli-satis.html','Mesafeli satış sözleşmesi'),('iptal-iade.html','İptal ve iade politikası'),('cerez-politikasi.html','Çerez politikası')]

def cur(h, a):
    return ' aria-current="page"' if h == a else ''

def head(title, desc, leaflet=False):
    lf = f'<link rel="stylesheet" href="vendor/leaflet.css">\n' if leaflet else ''
    return f'''<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta name="theme-color" content="#1f56d6">
<meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%231f56d6'/%3E%3Ctext x='32' y='46' text-anchor='middle' font-family='Arial' font-weight='900' font-size='40' fill='white'%3EP%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
{lf}<link rel="stylesheet" href="assets/site.css?v={V}">
</head>'''

def header(active):
    links = ''.join(f'<a href="{h}"{cur(h,active)}>{t}</a>' for h,t in NAV)
    return f'''<header><div class="nav">
  <a class="logo" href="index.html"><i>P</i>Parkist</a>
  <button class="btn sm" id="menu" type="button" aria-expanded="false" aria-controls="mainnav">Menü</button>
  <nav id="mainnav" aria-label="Ana menü">{links}<button class="btn sm" id="who" type="button">Giriş yap</button></nav>
</div></header>'''

def footer():
    q = lambda name, label, mode='': f'<a href="ara.html?yer={html.escape(name)}{"&amp;mod=m" if mode else ""}">{label}</a>'
    legal = ''.join(f'<a href="{h}">{t}</a>' for h,t in LEGAL)
    return f'''<footer class="band"><div class="wrap">
  <div class="fcols">
    <div><a class="logo" href="index.html" style="opacity:1"><i>P</i>Parkist</a><p class="small" style="opacity:.7;max-width:34ch">İstanbul'da park yeri ayırtma ve kiralama sitesi.</p><p class="small" style="opacity:.7">{CO['eposta']}<br>{CO['tel']}</p><span class="mode" id="modebadge">Demo modu</span></div>
    <div><h4>Park yeri ayırt</h4>{q('Kadıköy','Kadıköy')}{q('Beşiktaş','Beşiktaş')}{q('İstanbul Havalimanı (IST)','Havalimanı otoparkı')}{q('Şükrü Saracoğlu Stadyumu','Stadyum otoparkı')}{q('Maslak','Aylık park','m')}</div>
    <div><h4>Parkist</h4><a href="nasil-calisir.html">Nasıl çalışır</a><a href="garanti.html">Park garantisi</a><a href="uygulama.html">Mobil uygulama</a><a href="kurumsal.html">Kurumsal</a><a href="kirala.html">Park yerimi kirala</a><a href="panel.html">Sahip paneli</a><a href="sss.html">SSS</a></div>
    <div><h4>Yasal</h4>{legal}<a href="#" id="cookieprefs">Çerez tercihleri</a></div>
  </div>
  <div class="fine"><span>* Park garantisi ve iptal için rezervasyon ekranındaki koşullar geçerlidir.</span><span>© 2026 {CO['unvan']}. Ödemeler lisanslı ödeme kuruluşu üzerinden alınır.</span></div>
</div></footer>
<div class="ov" id="ov" role="dialog" aria-modal="true" aria-labelledby="mt"><div class="modal" id="modal"></div></div>
<div class="toast" id="toast" role="status"></div>'''

def scripts(leaflet=False, extra=''):
    lf = '<script src="vendor/leaflet.js"></script>\n' if leaflet else ''
    lf += f'<script src="{extra}?v={V}"></script>\n' if extra else ''
    return f'''<script src="config.js?v={V}"></script>
<script src="vendor/supabase.js"></script>
{lf}<script src="assets/data.js?v={V}"></script>
<script src="assets/app.js?v={V}"></script>'''

def page(fname, key, title, desc, body, active='', leaflet=False, extra=''):
    out = f'''{head(title, desc, leaflet)}
<body data-page="{key}">
{header(active)}
<main>
{body.strip()}
</main>
{footer()}
{scripts(leaflet, extra)}
</body>
</html>
'''
    open(os.path.join(ROOT, fname), 'w', encoding='utf-8').write(out)
    return fname

def src(name):
    return open(os.path.join(SRC, name), encoding='utf-8').read()

# ---------------- hukuki metinler ----------------
def legal_page(fname, title, inner):
    toc = ''.join(f'<a href="{h}"{cur(h,fname)}>{t}</a>' for h,t in LEGAL)
    body = f'''<section class="band"><div class="legal">
  <h1>{title}</h1>
  <p class="mut small">Sürüm {CO['surum']} · Son güncelleme: {CO['tarih']}</p>
  <div class="toc">{toc}</div>
  <div class="draft">Bu metin taslaktır. Yayına almadan önce hukuk danışmanına kontrol ettir.</div>
  {inner.format(**CO)}
</div></section>'''
    return page(fname, 'legal', f'{title} — Parkist', f'Parkist {title.lower()}', body)

def build():
    made = []
    made.append(page('index.html','home',"Parkist — İstanbul'da park yeri ayırt","İstanbul'da otopark, site park yeri ve garajları önceden ayırt; fiyatları karşılaştır.",src('home.html')))
    made.append(page('ara.html','ara','Park yeri ara — Parkist','Gideceğin yere yakın park yerlerini harita üzerinde karşılaştır ve ayırt.',src('ara.html'),leaflet=True))
    made.append(page('kirala.html','kirala','Park yerimi kirala — Parkist','Park yerini saatlik, günlük ya da aylık kirala; tahmini kazancını hesapla.',src('kirala.html'),'kirala.html',leaflet=True))
    made.append(page('panel.html','panel','Sahip paneli — Parkist','İlanlarını, gelen talepleri, müsaitliği ve kazancını yönet.',src('panel.html'),'panel.html',extra='assets/panel.js'))
    made.append(page('rezervasyonlar.html','rezervasyonlar','Rezervasyonlarım — Parkist','Park biletlerin ve rezervasyonların.',src('rezervasyonlar.html'),'rezervasyonlar.html'))
    for f,k,t,d in [('nasil-calisir.html','nasil','Nasıl çalışır — Parkist','Ara, karşılaştır, ayırt, park et.'),
                    ('garanti.html','garanti','Park garantisi — Parkist','Park garantisi, destek ve esnek iptal.'),
                    ('uygulama.html','uygulama','Mobil uygulama — Parkist','Parkist mobil uygulaması.'),
                    ('kurumsal.html','kurumsal','Parkist Kurumsal','Çalışan ve misafir parkını tek panelden yönet.'),
                    ('sss.html','sss','Sık sorulan sorular — Parkist','Ücret, iptal, park bileti, site park yeri ve vergi hakkında sorular.')]:
        made.append(page(f,k,t,d,src(f),f))
    for f,t in LEGAL:
        made.append(legal_page(f, t, src('legal/'+f)))
    print('üretildi:', ', '.join(made))

if __name__ == '__main__':
    build()
