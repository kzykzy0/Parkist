/* Parkist örnek verileri. Demo modunda ilanlar buradan okunur.
   Supabase açıkken ilanlar `spots` tablosundan gelir (supabase/seed.sql aynı ilanları yükler).
   Koordinatlar yaklaşıktır. */
window.PARKIST_DATA = {
  SEMTLER: {
    'Kadıköy':[40.9905,29.0290],'Beşiktaş':[41.0430,29.0060],'Şişli':[41.0600,28.9870],'Beyoğlu':[41.0340,28.9780],
    'Levent':[41.0790,29.0110],'Maslak':[41.1110,29.0210],'Sarıyer':[41.1670,29.0570],'Üsküdar':[41.0260,29.0160],
    'Ataşehir':[40.9920,29.1240],'Bakırköy':[40.9800,28.8720],'Bağcılar':[41.0390,28.8560],'Kartal':[40.8900,29.1900],'Pendik':[40.8770,29.2350]
  },
  /* r: arama yarıçapı (km) */
  VENUES: [
    ['Şükrü Saracoğlu Stadyumu',40.9877,29.0369],['Tüpraş Stadyumu',41.0394,28.9947],['RAMS Park',41.1034,28.9910],
    ['Volkswagen Arena',41.1080,29.0180],['Harbiye Cemil Topuzlu Açıkhava Tiyatrosu',41.0453,28.9903],['Ülker Sports Arena',40.9955,29.1065]
  ],
  AIRPORTS: [['İstanbul Havalimanı (IST)',41.2753,28.7519],['Sabiha Gökçen Havalimanı (SAW)',40.8986,29.3092]],
  POPULAR: [
    ['Taksim Meydanı',41.0369,28.9850],['Zorlu Center',41.0672,29.0170],['Kanyon AVM',41.0786,29.0109],
    ['Kadıköy İskelesi',40.9926,29.0230],['Bağdat Caddesi',40.9640,29.0700],['Galataport',41.0275,28.9830]
  ],
  /* [başlık, enlem, boylam, tür, özellikler, saatlik, günlük, aylık(0 = yok), kapasite, seçenekler]
     seçenekler: ib:false → sahip elle onaylar · w:'1111100' → Pzt…Paz açık günler · f/t → açık saatler · v:true → belgesi doğrulanmış */
  SPOTS: [
    ['Moda Sahil Kapalı Otopark',40.9830,29.0260,'otopark','k g e',90,550,5200,40,{v:true}],
    ['Fenerbahçe sitesi, B blok park yeri',40.9740,29.0390,'site','k ev g',70,420,3800,1,{ib:false,v:true}],
    ['Bağdat Caddesi müstakil garaj',40.9630,29.0720,'bireysel','k',60,380,3200,1,{ib:false}],
    ['Kadıköy Rıhtım otoparkı',40.9935,29.0250,'otopark','g e',80,500,4500,60,{v:true}],
    ['Kalamış apartman garajı',40.9790,29.0370,'bireysel','k',70,400,3400,1,{ib:false,f:'08:00',t:'23:00'}],
    ['Akaretler açık otopark',41.0430,29.0010,'otopark','g',140,900,7500,30],
    ['Barbaros Bulvarı iş hanı otoparkı',41.0460,29.0050,'otopark','k g v',120,800,6800,25],
    ['Levent plaza otoparkı, -3. kat',41.0800,29.0100,'otopark','k ev g e',160,1000,8500,80,{v:true}],
    ['Kanyon yakını site otoparkı',41.0775,29.0130,'site','k g',130,850,7200,2,{ib:false,w:'1111100',f:'08:00',t:'20:00'}],
    ['Zorlu yakını rezidans park yeri',41.0660,29.0150,'site','k ev g',150,950,8200,1,{ib:false}],
    ['Maslak rezidans B2 park yeri',41.1120,29.0220,'site','k ev g',110,700,5800,1],
    ['Volkswagen Arena yanı açık otopark',41.1080,29.0170,'otopark','g',100,600,0,50],
    ['Seyrantepe açık otopark',41.1010,28.9935,'otopark','g e',70,400,3600,120],
    ['Nişantaşı apartman garajı',41.0510,28.9940,'bireysel','k',150,950,8000,1,{ib:false,v:true}],
    ['Harbiye otel otoparkı (vale)',41.0440,28.9880,'otopark','k g v',170,1100,0,20],
    ['Cihangir avlu park yeri',41.0315,28.9830,'bireysel','',120,750,0,1,{ib:false,f:'17:00',t:'24:00'}],
    ['Karaköy kapalı otopark',41.0250,28.9770,'otopark','k g e',130,850,7000,70,{v:true}],
    ['Kuzguncuk bahçeli ev önü',41.0360,29.0320,'bireysel','',55,350,2900,1,{ib:false}],
    ['Üsküdar Meydan otoparkı',41.0250,29.0130,'otopark','k g e',75,450,4000,90,{v:true}],
    ['Ataşehir site otoparkı, A blok',40.9930,29.1220,'site','k ev g',75,480,4200,2],
    ['Ülker Arena yakını açık otopark',40.9960,29.1080,'otopark','g',60,380,0,60],
    ['Bakırköy sahil açık otopark',40.9760,28.8690,'otopark','g e',65,400,3500,150],
    ['Bağcılar site otoparkı',41.0400,28.8550,'site','k g',40,260,2200,3],
    ['Kartal sahil rezidansı park yeri',40.8880,29.1860,'site','k g',45,300,2600,1],
    ['Emirgan iş yeri otoparkı (akşam / hafta sonu)',41.1060,29.0560,'bireysel','g',80,500,0,6,{w:'0000011'}],
    ['İstanbul Havalimanı vale otoparkı',41.2700,28.7450,'otopark','g v s',50,350,0,200,{v:true}],
    ['Arnavutköy uzun süreli park yeri',41.2550,28.7350,'bireysel','s',30,220,0,4,{ib:false}],
    ['Sabiha Gökçen kapalı otopark',40.9050,29.3050,'otopark','k g s e',45,320,0,150,{v:true}],
    ['Pendik site park yeri',40.8780,29.2400,'site','k',30,200,1800,1]
  ],
  AM: {k:'Kapalı alan',ev:'EV şarjı',g:'7/24 güvenlik',v:'Vale',s:'Havalimanı servisi',e:'Engelli erişimi'},
  TYPES: {otopark:'Otopark',site:'Site park yeri',bireysel:'Bireysel / garaj'},
  INS: {
    otopark:'Girişte görevliye ya da bariyer okuyucusuna park biletindeki karekodu göster.',
    site:'Plakanı site güvenliğine önceden bildiririz. Kapıda adını ve giriş kodunu söyle; park yeri numarası bilette yazar.',
    bireysel:'Park yeri sahibi, girişten önce kapı ya da garaj bilgisini uygulamadan paylaşır.'
  },
  SERVICE_FEE: 0.08, COMMISSION: 0.15
};
