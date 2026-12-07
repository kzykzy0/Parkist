/* Parkist — Sahip paneli (panel.html). app.js bu fonksiyonu window.PK ile çağırır. */
window.PKPanel = function (PK) {
'use strict';
const {$,$$,esc,fmt,store,toast,openModal,closeModal,busy,API,D,AM,TYPES,SEM,LIVE,PAY,DAYS}=PK;
const root=$('#panel'),nav=$('#ptabs');
const COM=D.COMMISSION;
const net=b=>Math.round(b.amount*(1-COM)*100)/100;
const KINDS={kimlik:'Kimlik (ön ve arka yüz)',tapu:'Tapu senedi',kira:'Kira sözleşmesi ve ev sahibi izni',yonetim:'Site yönetimi onay yazısı'};
const VST={pending:'İnceleniyor',approved:'Onaylandı',rejected:'Reddedildi'};
let spots=[],books=[],docs=[],admin=false,payAcc=null,payouts=[],selSpot=null,calM=new Date(),bkFilter='bekleyen';
const me=()=>PK.me;
const dt=v=>new Date(v).toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const dd=v=>new Date(v).toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'});
const eff=PK.effStatus;
const isPending=b=>eff(b)==='requested';
const tabs=()=>[['ilanlar','İlanlarım'],['talepler','Talepler'],['takvim','Müsaitlik takvimi'],['kazanc','Kazanç'],['odeme','Ödeme bilgisi'],['dogrulama','Doğrulama'],['hesap','Hesap türü'],...(admin?[['yonetici',LIVE?'Yönetici':'Yönetici (demo)']]:[])];
const cur=()=>{const h=location.hash.slice(1);return tabs().some(t=>t[0]===h)?h:'ilanlar'};

function drawTabs(){const c=cur(),pend=books.filter(isPending).length;
  nav.innerHTML=tabs().map(([k,v])=>`<a href="#${k}"${k===c?' aria-current="page"':''}>${v}${k==='talepler'&&pend?` <span class="badge">${pend}</span>`:''}</a>`).join('')}
async function load(){
  spots=await API.mySpots();
  [books,docs,admin,payAcc,payouts]=await Promise.all([API.ownerBookings(spots.map(s=>s.id)),API.verifications(),API.isAdmin(),API.payoutAccount(),API.payouts()]);
  if(!selSpot||!spots.some(s=>s.id===selSpot))selSpot=spots[0]&&spots[0].id}
async function render(){drawTabs();const c=cur();
  try{({ilanlar,talepler,takvim,kazanc,odeme,dogrulama,hesap,yonetici}[c])()}catch(e){root.innerHTML=`<p class="err">${esc(e.message)}</p>`;console.error(e)}}
const refresh=async()=>{await load();render()};
const spotName=id=>{const s=spots.find(x=>x.id===id);return s?s.n:'—'};
const spotOpts=sel=>spots.map(s=>`<option value="${s.id}"${s.id===sel?' selected':''}>${esc(s.n)}</option>`).join('');
const empty=(t,p,btn)=>`<div class="empty"><b>${t}</b><p class="mut">${p}</p>${btn||''}</div>`;
const docState=s=>{const d=docs.filter(v=>v.spot_id===s.id&&v.kind!=='kimlik');if(s.v||d.some(v=>v.status==='approved'))return ['ok','Belgesi doğrulandı'];if(d.some(v=>v.status==='pending'))return ['','Belge inceleniyor'];return ['warn','Belge yüklenmedi']};

/* ---------------- İlanlarım ---------------- */
function ilanlar(){
  const u=me();const multi=u&&u.account_type!=='bireysel';
  root.innerHTML=`<div class="phead"><h2>${spots.length} ilan</h2><div class="row"><a class="btn y" href="kirala.html">Yeni ilan</a>${multi?'<a class="btn g" href="#hesap">Toplu park yeri ekle</a>':''}</div></div>
  ${spots.length?`<div class="spotgrid">${spots.map(s=>{const [dc,dl]=docState(s);const pend=books.filter(b=>b.spot_id===s.id&&isPending(b)).length;
    return `<article class="scard" data-id="${s.id}">
      <div class="sthumb">${s.photos&&s.photos[0]?`<img src="${esc(s.photos[0])}" alt="">`:'<span>P</span>'}<span class="tag ${s.active!==false?'ok':''}">${s.active!==false?'Yayında':'Yayında değil'}</span></div>
      <div class="sbody"><h3>${esc(s.n)}</h3><div class="mut small">${esc(s.s)} · ${TYPES[s.t]} · ${s.cap||1} araç</div>
      <div class="small">${fmt(s.h)}/saat · ${fmt(s.d)}/gün${s.m?' · '+fmt(s.m)+'/ay':''}</div>
      <div class="small mut">${esc(PK.availTxt(s))}</div>
      <div class="tags"><span class="tag ${dc}">${dl}</span>${pend?`<a class="tag warn" href="#talepler">${pend} talep bekliyor</a>`:''}</div>
      <label class="switch-row"><input type="checkbox" data-ib="${s.id}" ${s.ib?'checked':''}> <span>${s.ib?'Anında onay açık':'Talepleri ben onaylıyorum'}</span></label>
      <div class="row"><button class="btn g sm" data-edit="${s.id}">Düzenle</button><button class="btn g sm" data-photos="${s.id}">Fotoğraflar (${(s.photos||[]).length})</button><button class="btn g sm" data-cal="${s.id}">Takvim</button><button class="btn g sm" data-act="${s.id}">${s.active!==false?'Yayından kaldır':'Yayına al'}</button></div></div></article>`}).join('')}</div>`
  :empty('Henüz ilanın yok.','Park yerini birkaç dakikada ilan et; müsait saatleri ve onay şeklini sen seç.','<a class="btn y" href="kirala.html">İlk ilanını ver</a>')}`;
  root.onchange=async e=>{const c=e.target.closest('[data-ib]');if(!c)return;const id=+c.dataset.ib||c.dataset.ib;
    try{await API.updateSpot(id,{ib:c.checked});toast(c.checked?'Anında onay açıldı.':'Artık talepleri sen onaylayacaksın.');await refresh()}catch(x){toast(x.message)}};
  root.onclick=async e=>{const t=e.target,id=k=>{const v=t.closest(`[${k}]`).getAttribute(k);return isNaN(+v)?v:+v};
    if(t.closest('[data-edit]'))return editSpot(spots.find(s=>s.id===id('data-edit')));
    if(t.closest('[data-photos]'))return editPhotos(spots.find(s=>s.id===id('data-photos')));
    if(t.closest('[data-cal]')){selSpot=id('data-cal');location.hash='takvim';return}
    if(t.closest('[data-act]')){const s=spots.find(x=>x.id===id('data-act'));try{await API.updateSpot(s.id,{active:s.active===false});toast(s.active===false?'İlan yayında.':'İlan yayından kaldırıldı.');await refresh()}catch(x){toast(x.message)}}}}
function editSpot(s){
  openModal(`<h3 id="mt" style="font-size:22px">İlanı düzenle</h3><form id="ef" novalidate style="display:grid;gap:12px">
    <div><label for="e-n">Başlık</label><input id="e-n" value="${esc(s.n)}" maxlength="80"></div>
    <div class="g2"><div><label for="e-h">Saatlik (₺)</label><input id="e-h" type="number" value="${s.h}"></div><div><label for="e-d">Günlük (₺)</label><input id="e-d" type="number" value="${s.d}"></div><div><label for="e-m">Aylık (₺)</label><input id="e-m" type="number" value="${s.m||0}"></div><div><label for="e-c">Kapasite</label><input id="e-c" type="number" min="1" max="500" value="${s.cap||1}"></div></div>
    <div class="checks">${Object.entries(AM).filter(([k])=>k!=='s').map(([k,v])=>`<label><input type="checkbox" class="e-a" value="${k}" ${s.a.includes(k)?'checked':''}> ${v}</label>`).join('')}</div>
    <div><label for="e-addr">Açık adres</label><input id="e-addr" value="${esc(s.addr||'')}" maxlength="200"></div>
    <div><label for="e-ins">Giriş talimatı</label><input id="e-ins" value="${esc(s.ins||'')}" maxlength="300"></div>
    <p class="err" id="e-err"></p><div class="row"><button class="btn y">Kaydet</button><button class="btn g" type="button" data-close>Vazgeç</button></div></form>`,true);
  $('#ef').onsubmit=async e=>{e.preventDefault();const h=+$('#e-h').value,d=+$('#e-d').value,m=+$('#e-m').value||0,cap=+$('#e-c').value,n=$('#e-n').value.trim();
    const err=n.length<5?'Başlık en az 5 karakter olmalı.':h<10?'Saatlik fiyat en az 10 ₺.':d<h?'Günlük fiyat saatlikten düşük olamaz.':!(cap>=1&&cap<=500)?'Kapasite 1–500 arası olmalı.':'';
    if(err)return $('#e-err').textContent=err;
    try{await API.updateSpot(s.id,{n,h,d,m,cap,a:$$('.e-a').filter(c=>c.checked).map(c=>c.value).concat(s.a.includes('s')?['s']:[]),addr:$('#e-addr').value.trim(),ins:$('#e-ins').value.trim()});closeModal();toast('İlan güncellendi.');await refresh()}catch(x){$('#e-err').textContent=x.message}}}
function editPhotos(s){let ph=(s.photos||[]).slice();
  const draw=()=>{$('#pg').innerHTML=ph.map((u,i)=>`<div class="ph"><img src="${esc(u)}" alt="Fotoğraf ${i+1}"><button type="button" class="ph-x" data-i="${i}" aria-label="Kaldır">×</button>${i?`<button type="button" class="ph-c btnlike" data-cover="${i}">Kapak yap</button>`:'<span class="ph-c">Kapak</span>'}</div>`).join('')||'<p class="mut">Henüz fotoğraf yok.</p>';$('#pa').hidden=ph.length>=6};
  openModal(`<h3 id="mt" style="font-size:22px">Fotoğraflar</h3><p class="mut" style="margin:0">Giriş kapısını, park yerini ve varsa numarasını gösteren fotoğraflar ekle. En fazla 6.</p>
    <div class="ph-grid" id="pg"></div><input type="file" id="pf" accept="image/jpeg,image/png,image/webp" multiple hidden>
    <p class="err" id="p-err"></p><div class="row"><button class="btn g" type="button" id="pa">Fotoğraf ekle</button><button class="btn y" type="button" id="ps">Kaydet</button><button class="btn g" type="button" data-close>Vazgeç</button></div>`,true);
  draw();$('#pa').onclick=()=>$('#pf').click();
  $('#pf').onchange=async e=>{busy($('#pa'),true,'Yükleniyor…');for(const f of [...e.target.files].slice(0,6-ph.length)){try{ph.push(await API.uploadPhoto(f))}catch(x){$('#p-err').textContent=x.message}}busy($('#pa'),false);e.target.value='';draw()};
  $('#pg').onclick=e=>{const x=e.target.closest('.ph-x'),c=e.target.closest('[data-cover]');if(x){ph.splice(+x.dataset.i,1);draw()}if(c){const i=+c.dataset.cover;ph.unshift(ph.splice(i,1)[0]);draw()}};
  $('#ps').onclick=async()=>{try{await API.updateSpot(s.id,{photos:ph});closeModal();toast('Fotoğraflar kaydedildi.');await refresh()}catch(x){$('#p-err').textContent=x.message}}}

/* ---------------- Talepler ---------------- */
function talepler(){
  const now=Date.now(),F={bekleyen:['Onay bekleyen',b=>isPending(b)],yaklasan:['Yaklaşan',b=>b.status==='paid'&&new Date(b.end)>now],gecmis:['Geçmiş',b=>new Date(b.end)<=now||['rejected','cancelled','failed'].includes(eff(b))||eff(b)==='expired'],tum:['Tümü',()=>true]};
  const list=books.filter(F[bkFilter][1]);
  root.innerHTML=`<div class="phead"><h2>Talepler ve rezervasyonlar</h2>${!LIVE&&spots.length?`<button class="btn g" type="button" id="sim">Simülasyon: örnek talep gelsin</button>`:''}</div>
  <div class="row" role="group" aria-label="Filtre" style="margin-bottom:14px">${Object.entries(F).map(([k,[v,fn]])=>`<button class="chip" type="button" data-f="${k}" aria-pressed="${k===bkFilter}">${v} (${books.filter(fn).length})</button>`).join('')}</div>
  ${!spots.length?empty('Önce bir ilan ver.','Gelen talepler ve rezervasyonlar burada listelenir.','<a class="btn y" href="kirala.html">İlan ver</a>'):list.length?list.map(b=>{const es=eff(b),left=Math.max(0,24-(now-new Date(b.created))/36e5);
    return `<div class="bk"><div><b>${esc(b.contact_name||'Sürücü')}</b> · <span class="mono">${esc(b.plate)}</span> <span class="tag ${es==='paid'?'ok':es==='requested'?'warn':''}">${PK.STATUS[es]||es}</span>
      <div class="small">${esc(spotName(b.spot_id))}</div><div class="mut small">${esc(PK.whenTxt(b.mode,b.start,b.end,String(b.start).slice(0,10)))} · Kod ${esc(b.code)}</div>
      <div class="small">Park ücreti ${fmt(b.amount)} · Sana kalan <b>${fmt(net(b))}</b>${es==='requested'?` · <span class="warn-t">Yanıt için ${Math.ceil(left)} saat</span>`:''}${b.reject_reason&&es==='rejected'?` · Notun: ${esc(b.reject_reason)}`:''}</div></div>
      <div class="acts">${es==='requested'?`<button class="btn y sm" data-ok="${esc(b.id)}">Onayla</button><button class="btn g sm" data-no="${esc(b.id)}">Reddet</button>`:''}${b.contact_phone&&['paid','requested','pending_payment'].includes(es)?`<span class="small mut">${esc(b.contact_phone)}</span>`:''}</div></div>`}).join('')
  :empty('Bu listede kayıt yok.','Yeni bir talep geldiğinde burada görünür'+(LIVE?'.':'; demo modunda üstteki simülasyon butonunu dene.'))}`;
  root.onchange=null;
  root.onclick=async e=>{const t=e.target;
    const f=t.closest('[data-f]');if(f){bkFilter=f.dataset.f;return talepler()}
    if(t.id==='sim'){openModal(`<h3 id="mt" style="font-size:22px">Örnek talep</h3><div><label for="sm-s">Park yeri</label><select id="sm-s">${spotOpts(selSpot)}</select></div><div class="row"><button class="btn y" id="sm-go">Talep oluştur</button><button class="btn g" data-close>Vazgeç</button></div>`,true);
      $('#sm-go').onclick=async()=>{const s=spots.find(x=>String(x.id)===$('#sm-s').value);await API.simulateIncoming(s);closeModal();toast(s.ib?'Anında onaylı bir rezervasyon geldi.':'Yeni bir talep geldi.');bkFilter=s.ib?'yaklasan':'bekleyen';await refresh()};return}
    const ok=t.closest('[data-ok]');if(ok){const b=books.find(x=>String(x.id)===ok.dataset.ok);busy(ok,true);try{await API.respond(b,true);toast(LIVE&&PAY?'Talebi onayladın. Sürücü 12 saat içinde ödemeyi tamamlamalı.':'Talebi onayladın.');await refresh()}catch(x){busy(ok,false);toast(x.message)}return}
    const no=t.closest('[data-no]');if(no){const b=books.find(x=>String(x.id)===no.dataset.no);
      openModal(`<h3 id="mt" style="font-size:22px">Talebi reddet</h3><p class="mut" style="margin:0">${esc(b.contact_name||'Sürücü')} · ${esc(PK.whenTxt(b.mode,b.start,b.end))}</p><div><label for="rj">Sürücüye not (isteğe bağlı)</label><input id="rj" maxlength="200" placeholder="Ör. O saatlerde park yerini kendim kullanacağım."></div><p class="err" id="rj-e"></p><div class="row"><button class="btn y" id="rj-go">Reddet</button><button class="btn g" data-close>Vazgeç</button></div>`,true);
      $('#rj-go').onclick=async()=>{try{await API.respond(b,false,$('#rj').value.trim());closeModal();toast('Talebi reddettin; sürücüden ücret alınmadı.');await refresh()}catch(x){$('#rj-e').textContent=x.message}}}}}

/* ---------------- Müsaitlik takvimi ---------------- */
function takvim(){
  if(!spots.length){root.innerHTML=empty('Önce bir ilan ver.','Müsaitlik takvimi ilan bazında tutulur.','<a class="btn y" href="kirala.html">İlan ver</a>');return}
  const s=spots.find(x=>x.id===selSpot)||spots[0];selSpot=s.id;
  const y=calM.getFullYear(),m=calM.getMonth(),first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),today=new Date();today.setHours(0,0,0,0);
  const dayBlocks=d=>{const a=new Date(y,m,d),b=new Date(y,m,d+1);return (s.blocks||[]).filter(k=>new Date(k.s)<b&&new Date(k.e)>a)};
  const dayBooks=d=>{const a=new Date(y,m,d),b=new Date(y,m,d+1);return books.filter(x=>x.spot_id===s.id&&['paid','requested','pending_payment'].includes(eff(x))&&new Date(x.start)<b&&new Date(x.end)>a)};
  let cells='';for(let i=0;i<start;i++)cells+='<div class="cd pad"></div>';
  for(let d=1;d<=days;d++){const dt0=new Date(y,m,d),wd=(dt0.getDay()+6)%7,off=!s.wk[wd],bl=dayBlocks(d),bk=dayBooks(d),past=dt0<today;
    cells+=`<button type="button" class="cd${off?' off':''}${bl.length?' blk':''}${past?' past':''}" data-day="${d}" ${past?'disabled':''} aria-label="${d} ${first.toLocaleDateString('tr-TR',{month:'long'})}${off?', kapalı gün':''}${bl.length?', kapatılmış':''}${bk.length?', '+bk.length+' rezervasyon':''}"><span>${d}</span>${bk.length?`<i>${bk.length}</i>`:''}</button>`}
  const of=s.of,ot=s.ot==='24:00'?'23:59':s.ot;
  root.innerHTML=`<div class="phead"><h2>Müsaitlik takvimi</h2><div><label for="t-s" class="sr">Park yeri</label><select id="t-s" style="width:auto">${spotOpts(s.id)}</select></div></div>
  <div class="calwrap"><div>
    <div class="calhead"><button class="btn g sm" id="c-prev" aria-label="Önceki ay">‹</button><b>${first.toLocaleDateString('tr-TR',{month:'long',year:'numeric'})}</b><button class="btn g sm" id="c-next" aria-label="Sonraki ay">›</button></div>
    <div class="cal">${DAYS.map(d=>`<div class="cw">${d}</div>`).join('')}${cells}</div>
    <div class="legend2 small"><span><i class="lg off"></i>Kapalı gün</span><span><i class="lg blk"></i>Kapattığın tarih</span><span><i class="lg bk">2</i>Rezervasyon sayısı</span></div>
    <p class="small mut">Bir güne dokunarak tüm günü kapatabilir ya da yeniden açabilirsin.</p>
  </div><div>
    <form id="wf" class="fs" novalidate><legend>Haftalık açık saatler</legend>
      <div class="checks">${DAYS.map((d,i)=>`<label><input type="checkbox" class="w-d" value="${i}" ${s.wk[i]?'checked':''}> ${d}</label>`).join('')}</div>
      <div class="g2"><div><label for="w-of">Açılış</label><input type="time" id="w-of" value="${of}"></div><div><label for="w-ot">Kapanış</label><input type="time" id="w-ot" value="${ot}"></div></div>
      <p class="err" id="w-e"></p><button class="btn y">Saatleri kaydet</button></form>
    <form id="bf" class="fs" novalidate><legend>Saat aralığı kapat</legend>
      <div class="g2"><div><label for="b-s">Başlangıç</label><input type="datetime-local" id="b-s"></div><div><label for="b-e">Bitiş</label><input type="datetime-local" id="b-e"></div></div>
      <div><label for="b-n">Not (yalnızca sen görürsün)</label><input id="b-n" maxlength="80" placeholder="Ör. Misafirim gelecek"></div>
      <p class="err" id="b-er"></p><button class="btn g">Kapat</button></form>
    <h4 style="margin:16px 0 6px">Kapattığın tarihler</h4>
    ${(s.blocks||[]).length?(s.blocks||[]).slice().sort((a,b)=>new Date(a.s)-new Date(b.s)).map(k=>`<div class="blkrow"><span>${dt(k.s)} → ${dt(k.e)}${k.note?` · <span class="mut">${esc(k.note)}</span>`:''}</span><button class="btn g sm" data-del="${esc(k.id)}">Aç</button></div>`).join(''):'<p class="mut small">Kapatılmış tarih yok.</p>'}
  </div></div>`;
  $('#t-s').onchange=e=>{selSpot=isNaN(+e.target.value)?e.target.value:+e.target.value;takvim()};
  $('#c-prev').onclick=()=>{calM=new Date(y,m-1,1);takvim()};$('#c-next').onclick=()=>{calM=new Date(y,m+1,1);takvim()};
  $('#wf').onsubmit=async e=>{e.preventDefault();const wk=$$('.w-d').map(c=>c.checked),a=$('#w-of').value||'00:00',b0=$('#w-ot').value||'23:59',b=b0==='23:59'?'24:00':b0;
    if(!wk.some(Boolean))return $('#w-e').textContent='En az bir gün açık olmalı.';if(b<=a)return $('#w-e').textContent='Kapanış açılıştan sonra olmalı.';
    try{await API.updateSpot(s.id,{wk,of:a,ot:b});toast('Açık saatler kaydedildi.');await refresh()}catch(x){$('#w-e').textContent=x.message}};
  $('#bf').onsubmit=async e=>{e.preventDefault();const a=$('#b-s').value,b=$('#b-e').value;if(!a||!b||new Date(b)<=new Date(a))return $('#b-er').textContent='Geçerli bir başlangıç ve bitiş seç.';
    try{await API.addBlock(s.id,a,b,$('#b-n').value.trim());toast('Bu saatler kapatıldı; yeni rezervasyon alınmaz.');await refresh()}catch(x){$('#b-er').textContent=x.message}};
  root.onclick=async e=>{const dl=e.target.closest('[data-del]');if(dl){try{await API.delBlock(isNaN(+dl.dataset.del)?dl.dataset.del:+dl.dataset.del);toast('Tarih yeniden açıldı.');await refresh()}catch(x){toast(x.message)}return}
    const c=e.target.closest('[data-day]');if(!c)return;const d=+c.dataset.day,a=new Date(y,m,d),b=new Date(y,m,d+1);
    const full=(s.blocks||[]).find(k=>+new Date(k.s)===+a&&+new Date(k.e)===+b);
    try{if(full){await API.delBlock(full.id);toast('Gün yeniden açıldı.')}else{if(dayBlocks(d).length){toast('Bu günde kapattığın saatler var; sağdaki listeden düzenleyebilirsin.');return}await API.addBlock(s.id,a,b,'Tüm gün');toast('Gün kapatıldı.')}await refresh()}catch(x){toast(x.message)}};
  root.onchange=null}

/* ---------------- Kazanç ---------------- */
function kazanc(){
  const now=new Date(),paid=books.filter(b=>b.status==='paid');
  const ym=d=>{const x=new Date(d);return x.getFullYear()===now.getFullYear()&&x.getMonth()===now.getMonth()};
  const sum=a=>a.reduce((t,b)=>t+net(b),0);
  const done=paid.filter(b=>new Date(b.end)<=now),due=done.filter(b=>!b.payout_id),upcoming=paid.filter(b=>new Date(b.end)>now);
  const totalPaid=payouts.reduce((t,p)=>t+(+p.amount),0);
  root.innerHTML=`<div class="phead"><h2>Kazanç</h2>${paid.length?'<button class="btn g" id="csv" type="button">CSV indir</button>':''}</div>
  ${!payAcc?`<div class="note" style="margin-bottom:14px">Kazancını aktarabilmemiz için <a href="#odeme">IBAN bilgini ekle</a>.</div>`:''}
  <div class="tiles">
    <div class="tile"><span>Bu ay hak ettiğin</span><b>${fmt(sum(done.filter(b=>ym(b.end))))}</b></div>
    <div class="tile"><span>Aktarım bekleyen</span><b>${fmt(sum(due))}</b><small>${due.length} rezervasyon</small></div>
    <div class="tile"><span>Yaklaşan</span><b>${fmt(sum(upcoming))}</b><small>${upcoming.length} rezervasyon</small></div>
    <div class="tile"><span>Toplam aktarılan</span><b>${fmt(totalPaid)}</b><small>${payouts.length} aktarım</small></div>
  </div>
  <p class="small mut">Park ücretinden %${Math.round(COM*100)} komisyon düşülür. Biten rezervasyonların tutarı haftalık olarak IBAN'ına aktarılır. Sürücünün ödediği hizmet bedeli ve promosyon indirimleri kazancını etkilemez.</p>
  <h3 style="margin-top:22px">Rezervasyon bazında</h3>
  ${paid.length?`<div class="scroll"><table class="tbl stack"><thead><tr><th>Tarih</th><th>İlan</th><th>Plaka</th><th class="r">Park ücreti</th><th class="r">Komisyon</th><th class="r">Sana kalan</th><th>Durum</th></tr></thead><tbody>
    ${paid.slice().sort((a,b)=>new Date(b.start)-new Date(a.start)).map(b=>`<tr><td class="nw">${dd(b.start)}</td><td>${esc(spotName(b.spot_id))}</td><td class="nw">${esc(b.plate)}</td><td class="r nw">${fmt(b.amount)}</td><td class="r nw">−${fmt(b.amount-net(b))}</td><td class="r nw"><b>${fmt(net(b))}</b></td><td>${b.payout_id?'<span class="tag ok">Aktarıldı</span>':new Date(b.end)<=now?'<span class="tag warn">Aktarım bekliyor</span>':'<span class="tag">Yaklaşan</span>'}</td></tr>`).join('')}
  </tbody></table></div>`:'<p class="mut">Henüz ödenmiş rezervasyon yok.</p>'}
  <h3 style="margin-top:22px">Aktarım geçmişi</h3>
  ${payouts.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Tarih</th><th class="r">Tutar</th><th class="r">Rezervasyon</th><th>IBAN</th><th>Referans</th></tr></thead><tbody>${payouts.map(p=>`<tr><td class="nw">${dd(p.created_at)}</td><td class="r nw"><b>${fmt(p.amount)}</b></td><td class="r">${p.booking_count}</td><td class="nw">${esc(maskIban(p.iban))}</td><td>${esc(p.reference||'')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">Henüz aktarım yapılmadı.</p>'}`;
  root.onclick=e=>{if(e.target.id!=='csv')return;const rows=[['Tarih','Ilan','Plaka','Park ucreti','Komisyon','Sana kalan','Durum']].concat(paid.map(b=>[new Date(b.start).toISOString().slice(0,16),spotName(b.spot_id),b.plate,b.amount.toFixed(2),(b.amount-net(b)).toFixed(2),net(b).toFixed(2),b.payout_id?'Aktarildi':new Date(b.end)<=now?'Aktarim bekliyor':'Yaklasan']));
    const csv='﻿'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='parkist-kazanc.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
  root.onchange=null}

/* ---------------- Ödeme bilgisi ---------------- */
const cleanIban=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const ibanOk=v=>{const s=cleanIban(v);if(!/^TR\d{24}$/.test(s))return false;const r=(s.slice(4)+s.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55);let m=0;for(const ch of r)m=(m*10+ +ch)%97;return m===1};
const fmtIban=v=>cleanIban(v).replace(/(.{4})/g,'$1 ').trim();
const maskIban=v=>{const s=cleanIban(v);return s?s.slice(0,4)+' •••• •••• •••• •••• '+s.slice(-6,-2)+' '+s.slice(-2):'—'};
function odeme(){const u=me();
  root.innerHTML=`<div class="phead"><h2>Ödeme bilgisi</h2></div>
  <div class="hostgrid" style="margin-top:0"><form id="if" class="f" novalidate>
    ${payAcc?`<div class="note">Kayıtlı hesap: <b>${esc(payAcc.holder_name)}</b> · ${esc(maskIban(payAcc.iban))}</div>`:''}
    <div><label for="i-n">Hesap sahibinin adı / unvanı</label><input id="i-n" value="${esc(payAcc?payAcc.holder_name:(u.account_type!=='bireysel'&&u.org_name)||u.name||'')}" maxlength="100" autocomplete="name"></div>
    <div><label for="i-i">IBAN</label><input id="i-i" value="${esc(payAcc?fmtIban(payAcc.iban):'TR')}" inputmode="text" autocomplete="off" spellcheck="false" style="font-variant-numeric:tabular-nums;letter-spacing:.03em"></div>
    <p class="small mut" style="margin:0">Hesap, ilan sahibinin ya da site yönetiminin adına olmalı. Başkası adına hesaba aktarım yapılmaz.</p>
    <p class="err" id="i-e"></p><button class="btn y">${payAcc?'Güncelle':'Kaydet'}</button></form>
    <aside class="panel" style="background:var(--soft)"><h3>Aktarım nasıl işliyor?</h3>
      <ul style="margin:0;padding-left:20px;display:grid;gap:6px"><li>Rezervasyon bitince tutar “aktarım bekleyen” olur.</li><li>Biriken tutar haftada bir IBAN'ına gönderilir.</li><li>Her aktarım Kazanç sekmesinde referansıyla listelenir.</li></ul>
      <p class="small mut" style="margin:0">IBAN bilgin yalnızca sen ve aktarımı yapan yetkili tarafından görülebilir. Ayrıntılar: <a href="kvkk.html">KVKK aydınlatma metni</a>.</p></aside></div>`;
  $('#i-i').oninput=e=>{const p=e.target.selectionStart,l=e.target.value.length;e.target.value=fmtIban(e.target.value);const d=e.target.value.length-l;e.target.setSelectionRange(p+d,p+d)};
  $('#if').onsubmit=async e=>{e.preventDefault();const n=$('#i-n').value.trim(),i=cleanIban($('#i-i').value);
    if(n.length<3)return $('#i-e').textContent='Hesap sahibinin adını gir.';if(!ibanOk(i))return $('#i-e').textContent='IBAN geçerli değil. TR ile başlayan 26 karakterli IBAN\'ını kontrol et.';
    try{await API.savePayoutAccount(n,i);toast('IBAN bilgin kaydedildi.');await refresh()}catch(x){$('#i-e').textContent=x.message}};
  root.onclick=null;root.onchange=null}

/* ---------------- Doğrulama ---------------- */
function dogrulama(){const u=me();
  const row=v=>`<div class="blkrow"><span>${KINDS[v.kind]}${v.spot_id?` · ${esc(spotName(v.spot_id))}`:''}<br><span class="small mut">${dd(v.created_at)}${v.note?' · '+esc(v.note):''}</span></span><span class="tag ${v.status==='approved'?'ok':v.status==='rejected'?'bad':'warn'}">${VST[v.status]}</span></div>`;
  const idDocs=docs.filter(v=>v.kind==='kimlik'),idOk=u.id_verified||idDocs.some(v=>v.status==='approved');
  root.innerHTML=`<div class="phead"><h2>Doğrulama</h2></div>
  <p class="mut" style="max-width:70ch">Belgelerini ekip incelemesi için yükle. Onaylanan ilanlarda sürücüler “Belgesi doğrulandı” etiketini görür. Belgeler gizli tutulur; yalnızca sen ve inceleme ekibi görebilir.${LIVE?'':' Demo modunda belgeler bu tarayıcıda kalır; Yönetici (demo) sekmesinden onaylayabilirsin.'}</p>
  <div class="vgrid">
    <section class="panel"><h3>Kimlik ${idOk?'<span class="tag ok">Onaylandı</span>':idDocs.some(v=>v.status==='pending')?'<span class="tag warn">İnceleniyor</span>':''}</h3>
      <p class="small mut" style="margin:0">Nüfus cüzdanının ya da ehliyetinin ön ve arka yüzü. Site yönetimi hesaplarında yetkili kişinin kimliği.</p>
      ${idOk||idDocs.some(v=>v.status==='pending')?'':`<form class="upf" data-kind="kimlik" novalidate><input type="file" accept="image/jpeg,image/png,application/pdf" aria-label="Kimlik belgesi"><button class="btn y sm">Yükle</button></form>`}
      ${idDocs.map(row).join('')}</section>
    ${spots.map(s=>{const d=docs.filter(v=>v.spot_id===s.id&&v.kind!=='kimlik'),[dc,dl]=docState(s);
      const need=s.t==='site'?['yonetim','tapu','kira']:s.t==='otopark'?['kira','tapu']:['tapu','kira'];
      return `<section class="panel"><h3>${esc(s.n)} <span class="tag ${dc}">${dl}</span></h3>
      <p class="small mut" style="margin:0">${s.t==='site'?'Site yönetiminin onay yazısı ya da yönetim kurulu kararı, ayrıca tapu veya kira sözleşmen.':'Park yerinin sana ait olduğunu ya da kiralama hakkın olduğunu gösteren tapu veya kira sözleşmesi.'}</p>
      ${dc==='ok'||dc===''?'':`<form class="upf" data-spot="${s.id}" novalidate><select aria-label="Belge türü">${need.map(k=>`<option value="${k}">${KINDS[k]}</option>`).join('')}</select><input type="file" accept="image/jpeg,image/png,application/pdf" aria-label="Belge dosyası"><button class="btn y sm">Yükle</button></form>`}
      ${d.map(row).join('')}</section>`}).join('')}
  </div>${!spots.length?'<p class="mut">İlan verdikten sonra her park yeri için belge yükleyebilirsin.</p>':''}`;
  root.onsubmit=async e=>{const f=e.target.closest('.upf');if(!f)return;e.preventDefault();const file=f.querySelector('input[type=file]').files[0];if(!file)return toast('Bir dosya seç.');
    const kind=f.dataset.kind||f.querySelector('select').value,spot=f.dataset.spot?(isNaN(+f.dataset.spot)?f.dataset.spot:+f.dataset.spot):null;const btn=f.querySelector('button');busy(btn,true,'Yükleniyor…');
    try{await API.uploadDoc(kind,spot,file);toast('Belgen incelemeye gönderildi.');await refresh()}catch(x){busy(btn,false);toast(x.message||String(x))}};
  root.onclick=null;root.onchange=null}

/* ---------------- Hesap türü ---------------- */
function hesap(){const u=me(),t=u.account_type||'bireysel';
  root.innerHTML=`<div class="phead"><h2>Hesap türü</h2></div>
  <div class="hostgrid" style="margin-top:0"><form id="af" class="f" novalidate>
    <fieldset class="fs" style="border:0;padding:0;margin:0"><legend class="sr">Hesap türü</legend>
      <label class="radio"><input type="radio" name="at" value="bireysel" ${t==='bireysel'?'checked':''}> <span><b>Bireysel.</b> Kendi garajını ya da park yerini kiralıyorsun.</span></label>
      <label class="radio"><input type="radio" name="at" value="site" ${t==='site'?'checked':''}> <span><b>Site yönetimi.</b> Sitedeki misafir ya da ortak park yerlerini yönetim adına kiralıyorsun.</span></label>
      <label class="radio"><input type="radio" name="at" value="isletme" ${t==='isletme'?'checked':''}> <span><b>İşletme.</b> Otopark işletmesi ya da iş yeri otoparkı.</span></label></fieldset>
    <div id="orgf" ${t==='bireysel'?'hidden':''}><div class="g2"><div><label for="o-n">Site / işletme adı</label><input id="o-n" value="${esc(u.org_name||'')}" maxlength="100"></div><div><label for="o-t">Vergi no (isteğe bağlı)</label><input id="o-t" value="${esc(u.tax_no||'')}" inputmode="numeric" maxlength="11"></div></div></div>
    <p class="err" id="o-e"></p><button class="btn y">Kaydet</button></form>
    <aside class="panel" style="background:var(--soft)"><h3>Birden fazla park yeri</h3><p class="small mut" style="margin:0">Site yönetimi ve işletme hesaplarında tüm park yerlerini tek hesaptan yönetirsin: fiyatları, açık saatleri, gelen talepleri ve kazancı ilan bazında görürsün. Aynı özellikte çok sayıda park yeri için ilanın kapasitesini artırabilir ya da aşağıdan toplu ilan oluşturabilirsin.</p></aside></div>
  ${t!=='bireysel'?`<form id="bulk" class="f" novalidate style="margin-top:20px"><h3>Toplu park yeri ekle</h3>
    ${spots.length?`<div class="g2"><div><label for="bk-s">Ayarları kopyalanacak ilan</label><select id="bk-s">${spotOpts(spots[0].id)}</select></div><div><label for="bk-n">Yeni ilanların adı</label><input id="bk-n" placeholder="Ör. B Blok misafir park yeri" maxlength="60"></div><div><label for="bk-a">İlk numara</label><input id="bk-a" type="number" min="1" value="1"></div><div><label for="bk-c">Kaç park yeri?</label><input id="bk-c" type="number" min="1" max="50" value="5"></div></div>
    <p class="small mut" style="margin:0">Konum, fiyat, açık saatler, onay şekli ve fotoğraflar seçtiğin ilandan kopyalanır. İlanlar “B Blok misafir park yeri 1, 2, 3…” şeklinde adlandırılır.</p><p class="err" id="bk-e"></p><button class="btn b">Park yerlerini oluştur</button>`
    :'<p class="mut">Önce bir ilan ver; ardından onun ayarlarıyla toplu park yeri oluşturabilirsin.</p><a class="btn y" href="kirala.html">İlan ver</a>'}</form>`:''}`;
  root.onchange=e=>{if(e.target.name==='at')$('#orgf').hidden=e.target.value==='bireysel'};
  $('#af').onsubmit=async e=>{e.preventDefault();const at=($('input[name="at"]:checked')||{}).value||'bireysel',on=($('#o-n')||{}).value||'',tx=($('#o-t')||{}).value||'';
    if(at!=='bireysel'&&on.trim().length<3)return $('#o-e').textContent='Site ya da işletme adını gir.';if(tx&&!/^\d{10,11}$/.test(tx))return $('#o-e').textContent='Vergi no 10, TC kimlik no 11 haneli olmalı.';
    await PK.saveProfile({account_type:at,org_name:at==='bireysel'?'':on.trim(),tax_no:at==='bireysel'?'':tx});toast('Hesap türün kaydedildi.');$('#p-sub').textContent=(at!=='bireysel'?on.trim()+' · ':'')+'İlanlarını, gelen talepleri ve kazancını buradan yönet.';hesap()};
  const bf=$('#bulk');if(bf&&spots.length)bf.onsubmit=async e=>{e.preventDefault();const src=spots.find(x=>String(x.id)===$('#bk-s').value),base=$('#bk-n').value.trim(),a=+$('#bk-a').value||1,c=+$('#bk-c').value;
    if(base.length<3)return $('#bk-e').textContent='Bir ad gir.';if(!(c>=1&&c<=50))return $('#bk-e').textContent='1 ile 50 arasında bir sayı gir.';
    const list=Array.from({length:c},(_,i)=>({n:`${base} ${a+i}`.slice(0,80),s:src.s,t:src.t,lat:src.lat,lng:src.lng,a:src.a,h:src.h,d:src.d,m:src.m,cap:1,ins:src.ins,addr:src.addr,tel:src.tel,ib:src.ib,wk:src.wk,of:src.of,ot:src.ot,photos:src.photos||[]}));
    const btn=bf.querySelector('button.b');busy(btn,true,'Oluşturuluyor…');try{await API.addSpots(list);toast(c+' park yeri oluşturuldu.');await load();location.hash='ilanlar'}catch(x){busy(btn,false);$('#bk-e').textContent=x.message}};
  root.onclick=null}

/* ---------------- Yönetici ---------------- */
async function yonetici(){
  root.innerHTML='<p class="mut">Yükleniyor…</p>';
  let pend=[],sum=[];try{[pend,sum]=await Promise.all([API.pendingDocs(),API.payoutSummary()])}catch(x){root.innerHTML=`<p class="err">${esc(x.message)}</p>`;return}
  root.innerHTML=`<div class="phead"><h2>Yönetici</h2></div>${LIVE?'':'<p class="mut">Demo modunda bu sekme, belge onayını ve aktarımı denemen için açık. Canlı modda yalnızca <code>admins</code> tablosundaki kullanıcılar görür.</p>'}
  <h3>İnceleme bekleyen belgeler (${pend.length})</h3>
  ${pend.length?pend.map(v=>`<div class="bk"><div><b>${KINDS[v.kind]}</b><div class="small mut">${v.spot_id?'İlan #'+esc(v.spot_id)+' · ':''}${dd(v.created_at)} · ${esc(String(v.path).split('/').pop())}</div></div><div class="acts"><button class="btn g sm" data-open="${esc(v.id)}">Belgeyi aç</button><button class="btn y sm" data-ap="${esc(v.id)}">Onayla</button><button class="btn g sm" data-rj="${esc(v.id)}">Reddet</button></div></div>`).join(''):'<p class="mut">Bekleyen belge yok.</p>'}
  <h3 style="margin-top:22px">Aktarım bekleyen sahipler</h3>
  ${sum.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Sahip</th><th>Hesap</th><th>IBAN</th><th class="r">Rezervasyon</th><th class="r">Tutar</th><th></th></tr></thead><tbody>${sum.map(r=>`<tr><td>${esc(r.owner_name||'—')}</td><td>${esc(r.holder_name||'—')}</td><td class="nw">${r.iban?esc(fmtIban(r.iban)):'<span class="tag bad">IBAN yok</span>'}</td><td class="r">${r.booking_count}</td><td class="r nw"><b>${fmt(r.amount)}</b></td><td>${r.iban?`<button class="btn y sm" data-pay="${esc(r.owner_id)}">Aktarıldı olarak işaretle</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">Aktarım bekleyen tutar yok. (Yalnızca bitmiş ve ödenmiş rezervasyonlar burada görünür.)</p>'}`;
  root.onclick=async e=>{const t=e.target,g=k=>{const el=t.closest(`[${k}]`);return el&&el.getAttribute(k)};
    const fv=id=>pend.find(v=>String(v.id)===id);
    if(g('data-open')){const v=fv(g('data-open'));try{const url=await API.docURL(v);if(!url)return toast('Demo modunda yalnızca küçük fotoğraflar önizlenir.');if(/\.pdf($|\?)/i.test(v.path)&&LIVE){window.open(url,'_blank','noopener');return}openModal(`<h3 id="mt">${KINDS[v.kind]}</h3><img src="${esc(url)}" alt="Belge" style="max-width:100%;border-radius:8px"><div class="row"><button class="btn g" data-close>Kapat</button></div>`)}catch(x){toast(x.message)}return}
    if(g('data-ap')){try{await API.decideDoc(fv(g('data-ap')),true);toast('Belge onaylandı.');await load();drawTabs();yonetici()}catch(x){toast(x.message)}return}
    if(g('data-rj')){const v=fv(g('data-rj'));openModal(`<h3 id="mt" style="font-size:22px">Belgeyi reddet</h3><div><label for="rn">Sahibe gösterilecek neden</label><input id="rn" maxlength="200" placeholder="Ör. Belge okunmuyor, yeniden yükle."></div><div class="row"><button class="btn y" id="rn-go">Reddet</button><button class="btn g" data-close>Vazgeç</button></div>`,true);
      $('#rn-go').onclick=async()=>{try{await API.decideDoc(v,false,$('#rn').value.trim());closeModal();toast('Belge reddedildi.');await load();drawTabs();yonetici()}catch(x){toast(x.message)}};return}
    if(g('data-pay')){const owner=g('data-pay');openModal(`<h3 id="mt" style="font-size:22px">Aktarımı kaydet</h3><p class="mut" style="margin:0">Bankadan EFT/FAST gönderdikten sonra referansını gir. Bu sahibin bitmiş rezervasyonları “Aktarıldı” olarak işaretlenir.</p><div><label for="pr">Banka referansı</label><input id="pr" maxlength="80" placeholder="Ör. FAST-2026-0001"></div><p class="err" id="pr-e"></p><div class="row"><button class="btn y" id="pr-go">Kaydet</button><button class="btn g" data-close>Vazgeç</button></div>`,true);
      $('#pr-go').onclick=async()=>{const r=$('#pr').value.trim();if(r.length<3)return $('#pr-e').textContent='Referans gir.';try{await API.createPayout(owner,r);closeModal();toast('Aktarım kaydedildi.');await load();yonetici()}catch(x){$('#pr-e').textContent=x.message}}}};
  root.onchange=null;root.onsubmit=null}

/* ---------------- başlat ---------------- */
async function start(){
  if(!me()){root.innerHTML=empty('Sahip paneline girmek için giriş yap.','Telefonuna gelen kodla giriş yapabilirsin.','<button class="btn y" id="pl">Giriş yap</button>');nav.innerHTML='';$('#pl').onclick=()=>PK.openAuth(start);return}
  root.innerHTML='<p class="mut">Yükleniyor…</p>';
  try{await load()}catch(x){root.innerHTML=`<p class="err">Panel yüklenemedi: ${esc(x.message)}</p>`;return}
  const u=me();$('#p-sub').textContent=(u.account_type!=='bireysel'&&u.org_name?u.org_name+' · ':'')+'İlanlarını, gelen talepleri ve kazancını buradan yönet.';
  render()}
addEventListener('hashchange',()=>{if(me())render()});
start();
};
