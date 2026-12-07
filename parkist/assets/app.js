/* Parkist — ortak site mantığı.
   config.js'teki Supabase değerleri doluysa CANLI mod (gerçek hesaplar, ilanlar, rezervasyonlar),
   boşsa DEMO modu (her şey bu tarayıcıda). */
(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('tr-TR',{maximumFractionDigits:0}).format(Math.round(n))+' ₺';
const norm=s=>String(s).toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFD').replace(/[̀-ͯ]/g,'');
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad=n=>String(n).padStart(2,'0');
const ldt=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dfmt=v=>new Date(v).toLocaleString('tr-TR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const page=document.body.dataset.page;
let toastT;function toast(m){const t=$('#toast');if(!t)return;t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),4200)}

/* ---------- config ---------- */
const CFG=window.PARKIST_CONFIG||{};
const LIVE=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey&&window.supabase);
const sb=LIVE?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey):null;
const PAY=LIVE&&CFG.payments==='iyzico';
const D=window.PARKIST_DATA;const AM=D.AM,TYPES=D.TYPES,INS=D.INS;
const PROMOS={ILKPARK:10};   // yalnızca ekranda göstermek için; canlı modda kod sunucuda doğrulanır

/* ---------- geo ---------- */
const km=(a,b,c,d)=>{const R=6371,r=x=>x*Math.PI/180,dl=r(c-a),dn=r(d-b),h=Math.sin(dl/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const SEM=D.SEMTLER;
const nearSem=(lat,lng)=>Object.entries(SEM).sort((x,y)=>km(lat,lng,x[1][0],x[1][1])-km(lat,lng,y[1][0],y[1][1]))[0][0];
const DEST=[...Object.entries(SEM).map(([n,[lat,lng]])=>({n,g:'Semtler',lat,lng,r:2.5})),
 ...D.VENUES.map(([n,lat,lng])=>({n,g:'Stadyum ve etkinlik alanları',lat,lng,r:1.6})),
 ...D.AIRPORTS.map(([n,lat,lng])=>({n,g:'Havalimanları',lat,lng,r:6,air:1})),
 ...D.POPULAR.map(([n,lat,lng])=>({n,g:'Popüler noktalar',lat,lng,r:1.6}))].map((d,i)=>({...d,id:i}));
const destByName=n=>DEST.find(d=>d.n===n)||DEST.find(d=>norm(d.n)===norm(n||''))||null;
const wkArr=w=>(w||'1111111').split('').map(c=>c==='1');
const demoSpots=()=>D.SPOTS.map((r,i)=>{const o=r[9]||{};return {id:i+1,n:r[0],lat:r[1],lng:r[2],t:r[3],a:r[4].split(' ').filter(Boolean),h:r[5],d:r[6],m:r[7],cap:r[8],s:nearSem(r[1],r[2]),ib:o.ib!==false,wk:wkArr(o.w),of:o.f||'00:00',ot:o.t||'24:00',v:!!o.v,photos:[]}});
const demoBlocks=()=>store.get('parkist.blocks',[]);
const hm=x=>pad(x.getHours())+':'+pad(x.getMinutes());
const DAYS=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
function closedReason(s,t1,t2,mode){const a=new Date(t1),b=new Date(t2);
  if((s.blocks||[]).some(k=>new Date(k.s)<b&&new Date(k.e)>a))return 'Sahibi bu tarihleri kapattı.';
  if(mode==='m')return null;
  const last=new Date(+b-1000);for(let d=new Date(a.getFullYear(),a.getMonth(),a.getDate());d<=last;d.setDate(d.getDate()+1)){if(!s.wk[(d.getDay()+6)%7])return 'Bu günlerde kapalı.'}
  if(s.of!=='00:00'||s.ot!=='24:00'){if(a.toDateString()!==last.toDateString())return 'Yalnızca gün içinde kiralanıyor.';if(hm(a)<s.of||(s.ot!=='24:00'&&hm(b)>s.ot))return s.of+'–'+s.ot+' arasında açık.'}
  return null}
const availTxt=s=>{const days=s.wk.every(Boolean)?'Her gün':s.wk.map((o,i)=>o?DAYS[i]:null).filter(Boolean).join(', ');return days+(s.of==='00:00'&&s.ot==='24:00'?', 24 saat':', '+s.of+'–'+s.ot)};

/* ---------- search state ---------- */
const n0=new Date();n0.setMinutes(n0.getMinutes()>30?60:30,0,0);
const st={mode:'h',dest:null,t1:ldt(n0),t2:ldt(new Date(+n0+3*36e5)),m1:ldt(n0).slice(0,10),sort:'rec',f:{},hl:null,detail:null};
(()=>{const q=new URLSearchParams(location.search);const last=store.get('parkist.search',null);
  if(last&&!q.has('yer')){if(new Date(last.t1)>new Date()){st.t1=last.t1;st.t2=last.t2}st.mode=last.mode||'h';st.dest=destByName(last.dest)}
  if(q.has('yer'))st.dest=destByName(q.get('yer'));if(q.get('mod')==='m')st.mode='m';else if(q.has('mod'))st.mode='h';
  if(q.get('giris')&&!isNaN(new Date(q.get('giris'))))st.t1=q.get('giris');if(q.get('cikis')&&!isNaN(new Date(q.get('cikis'))))st.t2=q.get('cikis');
  if(q.get('bas'))st.m1=q.get('bas')})();
const saveSearch=()=>store.set('parkist.search',{mode:st.mode,dest:st.dest?st.dest.n:'',t1:st.t1,t2:st.t2});
const searchURL=(o={})=>{const s={...{mode:st.mode,dest:st.dest&&st.dest.n,t1:st.t1,t2:st.t2,m1:st.m1},...o};const q=new URLSearchParams();if(s.dest)q.set('yer',s.dest);q.set('mod',s.mode);if(s.mode==='m')q.set('bas',s.m1);else{q.set('giris',s.t1);q.set('cikis',s.t2)}return 'ara.html?'+q};
const hours=()=>{const h=(new Date(st.t2)-new Date(st.t1))/36e5;return isFinite(h)&&h>0?h:0};
const priceFor=(s,mode,h)=>{if(mode==='m')return s.m||null;if(!h)return null;const fd=Math.floor(h/24),rem=Math.ceil(h-fd*24-1e-9);return fd*s.d+Math.min(rem*s.h,s.d)};
const cost=s=>priceFor(s,st.mode,hours());
const durTxt=()=>{if(st.mode==='m')return '1 ay';const h=hours();if(!h)return '';const d=Math.floor(h/24),r=Math.ceil(h-d*24-1e-9);return [d?d+' gün':'',r?r+' saat':''].filter(Boolean).join(' ')};
const dist=s=>st.dest?km(s.lat,s.lng,st.dest.lat,st.dest.lng):null;
const distTxt=s=>{const d=dist(s);if(d==null)return s.s;if(st.dest.air&&s.a.includes('s'))return 'Ücretsiz servisle terminale ~10 dk';const w=Math.round(d*12.5)+1;return w<=20?w+' dk yürüme':d.toFixed(1).replace('.',',')+' km uzaklıkta'};
const whenTxt=(mode=st.mode,t1=st.t1,t2=st.t2,m1=st.m1)=>mode==='m'?new Date(m1).toLocaleDateString('tr-TR',{day:'numeric',month:'long'})+' başlangıçlı, 1 ay':dfmt(t1)+' → '+dfmt(t2);

/* ---------- auth / profile ---------- */
let me=null;
const e164=t=>'+90'+t.replace(/\D/g,'').replace(/^0/,'').slice(-10);
const telOk=t=>/^0?5\d{9}$/.test(t.replace(/\D/g,'').replace(/^90/,''));
const mailOk=m=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(m).trim());
const plateOk=p=>/^(0[1-9]|[1-7][0-9]|8[01])\s?[A-ZÇĞİÖŞÜ]{1,3}\s?\d{2,4}$/i.test(String(p).trim());
const localTel=p=>p?'0'+String(p).replace(/\D/g,'').slice(-10):'';
async function loadMe(){
  if(LIVE){const {data:{session}}=await sb.auth.getSession();
    if(session){const u=session.user;const {data:p}=await sb.from('profiles').select('full_name,email,plate,phone,account_type,org_name,tax_no,id_verified').eq('id',u.id).maybeSingle();
      me={id:u.id,phone:u.phone?('+'+String(u.phone).replace(/^\+/,'')):(p&&p.phone)||'',name:(p&&p.full_name)||'',email:(p&&p.email)||'',plate:(p&&p.plate)||'',
        account_type:(p&&p.account_type)||'bireysel',org_name:(p&&p.org_name)||'',tax_no:(p&&p.tax_no)||'',id_verified:!!(p&&p.id_verified)}}else me=null}
  else me=store.get('parkist.user',null);
  setWho()}
async function saveProfile(patch){if(!me)return;Object.assign(me,patch);
  if(LIVE){const {error}=await sb.from('profiles').upsert({id:me.id,full_name:me.name,phone:me.phone,email:me.email||null,plate:me.plate||null,account_type:me.account_type||'bireysel',org_name:me.org_name||null,tax_no:me.tax_no||null,updated_at:new Date().toISOString()});if(error)console.warn(error)}
  else store.set('parkist.user',me);setWho()}
function setWho(){const w=$('#who');if(w){w.textContent=me?(me.name?me.name.split(' ')[0]:'Hesabım'):'Giriş yap';w.setAttribute('aria-label',me?'Hesabım':'Giriş yap')}}

/* ---------- modal ---------- */
const ov=$('#ov'),modal=$('#modal');let lastF=null;
function openModal(h,narrow){lastF=document.activeElement;modal.className='modal'+(narrow?' narrow':'');modal.innerHTML=h;ov.classList.add('open');const f=modal.querySelector('input:not([readonly]),button');f&&f.focus()}
const closeModal=()=>{ov.classList.remove('open');lastF&&lastF.focus&&lastF.focus()};
ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('[data-close]'))closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ov.classList.contains('open'))closeModal()});
const busy=(btn,on,label)=>{if(!btn)return;btn.disabled=on;if(on){btn.dataset.l=btn.textContent;btn.textContent=label||'Bekle…'}else if(btn.dataset.l)btn.textContent=btn.dataset.l};

function openAuth(then){
  openModal(`<h3 id="mt" style="font-size:24px">Giriş yap veya kayıt ol</h3>
  <form id="af1" novalidate style="display:grid;gap:12px">
    <div><label for="a-n">Ad soyad</label><input id="a-n" autocomplete="name"></div>
    <div><label for="a-t">Cep telefonu</label><input id="a-t" type="tel" placeholder="05xx xxx xx xx" autocomplete="tel"></div>
    <label class="agree"><input type="checkbox" id="a-k"> <span><a href="kvkk.html" target="_blank">KVKK Aydınlatma Metni</a>'ni okudum. <a href="kullanim-kosullari.html" target="_blank">Kullanım koşullarını</a> kabul ediyorum.</span></label>
    <label class="agree"><input type="checkbox" id="a-i"> <span>Kampanya ve duyurular için SMS ve e-posta almak istiyorum. (İsteğe bağlı)</span></label>
    <p class="err" id="a-err" role="alert"></p>
    <div class="row"><button class="btn y" id="a-go">Doğrulama kodu gönder</button><button class="btn g" type="button" data-close>Vazgeç</button></div>
  </form>`,true);
  $('#af1').onsubmit=async e=>{e.preventDefault();const n=$('#a-n').value.trim(),t=$('#a-t').value.trim(),err=$('#a-err');
    if(n.length<3)return err.textContent='Ad soyad gir.';if(!telOk(t))return err.textContent='Geçerli bir cep telefonu gir.';if(!$('#a-k').checked)return err.textContent='Devam etmek için aydınlatma metnini ve kullanım koşullarını onayla.';
    const phone=e164(t),iys=$('#a-i').checked;let demo=null;busy($('#a-go'),true,'Gönderiliyor…');
    if(LIVE){const {error}=await sb.auth.signInWithOtp({phone});busy($('#a-go'),false);if(error)return err.textContent='Kod gönderilemedi: '+error.message}
    else demo=String(Math.floor(100000+Math.random()*900000));
    step2(n,phone,iys,demo)};
  function step2(n,phone,iys,demo){
    modal.innerHTML=`<h3 id="mt" style="font-size:24px">Kodu gir</h3><p class="mut" style="margin:0">${esc(phone)} numarasına 6 haneli bir kod gönderdik.</p>
    ${demo?`<div class="demo-code">Demo modu: SMS gönderilmez. Kodun <b>${demo}</b></div>`:''}
    <form id="af2" novalidate style="display:grid;gap:12px"><div><label for="a-c">Doğrulama kodu</label><input id="a-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></div>
    <p class="err" id="a-err2" role="alert"></p><div class="row"><button class="btn y" id="a-v">Doğrula</button><button class="btn g" type="button" data-close>Vazgeç</button></div></form>`;
    $('#a-c').focus();
    $('#af2').onsubmit=async e=>{e.preventDefault();const c=$('#a-c').value.trim(),err=$('#a-err2');if(!/^\d{6}$/.test(c))return err.textContent='6 haneli kodu gir.';
      busy($('#a-v'),true,'Doğrulanıyor…');
      if(LIVE){const {error}=await sb.auth.verifyOtp({phone,token:c,type:'sms'});if(error){busy($('#a-v'),false);return err.textContent='Kod hatalı ya da süresi dolmuş.'}await loadMe();await saveProfile({name:me.name||n,phone})}
      else{if(c!==demo){busy($('#a-v'),false);return err.textContent='Kod hatalı.'}me={id:'demo-'+phone.slice(-10),name:n,phone,email:'',plate:''};store.set('parkist.user',me);setWho()}
      store.set('parkist.iys',{optin:iys,date:new Date().toISOString()});
      closeModal();toast('Hoş geldin, '+(me.name||n).split(' ')[0]+'.');then&&then()}}
}
function openAccount(){
  openModal(`<h3 id="mt" style="font-size:24px">Hesabım</h3>
  <form id="pf" novalidate style="display:grid;gap:12px">
    <div><label for="p-n">Ad soyad</label><input id="p-n" value="${esc(me.name)}" autocomplete="name"></div>
    <div><label for="p-t">Cep telefonu</label><input id="p-t" value="${esc(localTel(me.phone))}" readonly></div>
    <div><label for="p-m">E-posta</label><input id="p-m" type="email" value="${esc(me.email)}" autocomplete="email"></div>
    <div><label for="p-p">Kayıtlı plaka</label><input id="p-p" value="${esc(me.plate)}" style="text-transform:uppercase"></div>
    <p class="err" id="p-err" role="alert"></p>
    <div class="row"><button class="btn y">Kaydet</button><a class="btn g" href="rezervasyonlar.html">Rezervasyonlarım</a><a class="btn g" href="panel.html">Sahip paneli</a><button class="btn g" type="button" id="p-out">Çıkış yap</button></div>
  </form>`,true);
  $('#pf').onsubmit=async e=>{e.preventDefault();const n=$('#p-n').value.trim(),m=$('#p-m').value.trim(),p=$('#p-p').value.trim().toUpperCase();
    if(n.length<3)return $('#p-err').textContent='Ad soyad gir.';if(m&&!mailOk(m))return $('#p-err').textContent='Geçerli bir e-posta gir.';if(p&&!plateOk(p))return $('#p-err').textContent='Plakayı 34 ABC 123 biçiminde gir.';
    await saveProfile({name:n,email:m,plate:p});closeModal();toast('Bilgilerin kaydedildi.')};
  $('#p-out').onclick=async()=>{if(LIVE)await sb.auth.signOut();else store.del('parkist.user');me=null;setWho();closeModal();toast('Çıkış yaptın.');if(page==='rezervasyonlar')renderBks()}}

/* ---------- data API ---------- */
const t5=x=>String(x||'').slice(0,5)==='24:00'||String(x||'').startsWith('24')?'24:00':String(x||'00:00').slice(0,5);
const spotFromRow=r=>({id:r.id,n:r.title,lat:r.lat,lng:r.lng,t:r.type,a:r.amenities||[],h:r.price_hour,d:r.price_day,m:r.price_month,cap:r.capacity,s:r.district,
  mine:!!(me&&r.owner_id===me.id),ib:r.instant_book!==false,photos:r.photos||[],wk:(r.weekly&&r.weekly.length===7)?r.weekly:wkArr(),of:t5(r.open_from),ot:t5(r.open_to),v:!!r.verified,
  active:r.active!==false,addr:r.address||'',ins:r.instructions||'',tel:r.contact_phone||''});
const bkView=r=>({approved_at:r.approved_at,reject_reason:r.reject_reason,payout_id:r.payout_id,contact_name:r.contact_name,contact_phone:r.contact_phone,id:r.id,code:r.code,spot_id:r.spot_id,n:r.spot_title,sem:r.spot_district,t:r.spot_type,ins:r.instructions||INS[r.spot_type]||'',addr:r.address||'',mode:r.mode,start:r.starts_at,end:r.ends_at,plate:r.plate,amount:+r.amount,discount:+r.discount,fee:+r.fee,total:+r.total,status:r.status,cancel_fee:r.cancel_fee!=null?+r.cancel_fee:null,created:r.created_at});
const API={
  async spots(){
    const attach=(list,blocks)=>{const by={};blocks.forEach(k=>(by[k.spot_id]=by[k.spot_id]||[]).push({id:k.id,s:k.starts_at,e:k.ends_at}));list.forEach(s=>s.blocks=by[s.id]||[]);return list};
    if(LIVE){const {data,error}=await sb.from('spots').select('id,owner_id,title,district,type,lat,lng,amenities,price_hour,price_day,price_month,capacity,instant_book,photos,weekly,open_from,open_to,verified').eq('active',true).limit(2000);if(error)throw error;
      const {data:bl}=await sb.from('spot_blocks').select('id,spot_id,starts_at,ends_at').gt('ends_at',new Date().toISOString()).limit(5000);
      return attach(data.map(spotFromRow),bl||[])}
    return attach(demoSpots().concat(store.get('parkist.mine',[]).filter(s=>s.active!==false).map(s=>({...s,mine:true}))),demoBlocks())},
  async addSpot(o){
    if(LIVE){const {data,error}=await sb.from('spots').insert({owner_id:me.id,title:o.n,district:o.s,type:o.t,lat:o.lat,lng:o.lng,amenities:o.a,price_hour:o.h,price_day:o.d,price_month:o.m,capacity:o.cap,instructions:o.ins||null,address:o.addr||null,contact_phone:o.tel}).select('id').single();if(error)throw error;return data.id}
    const mine=store.get('parkist.mine',[]);o.id=100000+Date.now()%1e6;mine.push(o);store.set('parkist.mine',mine);return o.id},
  async bookings(){
    if(LIVE){if(!me)return [];const {data,error}=await sb.from('bookings').select('*').eq('user_id',me.id).order('created_at',{ascending:false});if(error)throw error;return data.map(bkView)}
    return store.get('parkist.bookings',[])},
  async book(s,f){
    if(LIVE){const {data,error}=await sb.rpc('create_booking',{p_spot:s.id,p_mode:st.mode,p_start:new Date(st.mode==='m'?st.m1+'T00:00':st.t1).toISOString(),p_end:new Date(st.mode==='m'?st.m1+'T00:00':st.t2).toISOString(),p_plate:f.plate,p_name:f.name,p_email:f.email,p_phone:e164(f.phone),p_promo:f.promo||null});
      if(error)throw new Error(error.message);return bkView(Array.isArray(data)?data[0]:data)}
    if(s.mine)throw new Error('Kendi park yerini ayırtamazsın.');
    const amount=cost(s),pct=PROMOS[(f.promo||'').toUpperCase()]||0,discount=Math.round(amount*pct)/100,fee=Math.round((amount-discount)*D.SERVICE_FEE*100)/100;
    const start=st.mode==='m'?st.m1+'T00:00':st.t1,end=st.mode==='m'?ldt(new Date(new Date(st.m1+'T00:00').setMonth(new Date(st.m1).getMonth()+1))):st.t2;
    const b={id:'b'+Date.now(),code:'PK-'+Math.random().toString(36).slice(2,8).toUpperCase(),spot_id:s.id,n:s.n,sem:s.s,t:s.t,ins:s.ins||INS[s.t],addr:s.addr||'',mode:st.mode,start,end,plate:f.plate,amount,discount,fee,total:amount-discount+fee,status:s.ib?'paid':'requested',cancel_fee:null,created:new Date().toISOString(),approved_at:null};
    const all=store.get('parkist.bookings',[]);all.unshift(b);store.set('parkist.bookings',all);return b},
  async cancel(b){
    if(LIVE){const {data,error}=await sb.rpc('cancel_booking',{p_id:b.id});if(error)throw new Error(error.message);return bkView(Array.isArray(data)?data[0]:data)}
    if(new Date(b.start)<=new Date())throw new Error('Başlamış rezervasyon iptal edilemez.');
    const late=b.mode!=='m'&&(new Date(b.start)-new Date())/36e5<1;const sp=demoSpots().concat(store.get('parkist.mine',[])).find(x=>x.id===b.spot_id);
    const all=store.get('parkist.bookings',[]);const x=all.find(y=>y.id===b.id);x.status='cancelled';x.cancel_fee=late?Math.min(sp?sp.h:0,x.amount):0;store.set('parkist.bookings',all);return x},
  async pay(b){
    const {data,error}=await sb.functions.invoke('iyzico-checkout',{body:{booking_id:b.id}});
    if(error||!data||!data.paymentPageUrl)throw new Error((data&&data.error)||(error&&error.message)||'Ödeme başlatılamadı.');
    location.href=data.paymentPageUrl}
};

/* ---------- park yeri sahibi API ---------- */
const uid=()=>Math.random().toString(36).slice(2,10);
function resizeImage(file,max=1280,q=.8){return new Promise((res,rej)=>{if(!/^image\//.test(file.type))return rej(new Error('Yalnızca fotoğraf yükleyebilirsin.'));
  const fr=new FileReader();fr.onload=()=>{const img=new Image();img.onload=()=>{const sc=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');
    c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>b?res({blob:b,url:c.toDataURL('image/jpeg',q)}):rej(new Error('Fotoğraf işlenemedi.')),'image/jpeg',q)};img.onerror=()=>rej(new Error('Fotoğraf okunamadı.'));img.src=fr.result};fr.onerror=rej;fr.readAsDataURL(file)})}
const readAsDataURL=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});
const spotToRow=o=>{const r={};const m={n:'title',t:'type',a:'amenities',h:'price_hour',d:'price_day',m:'price_month',cap:'capacity',ins:'instructions',addr:'address',tel:'contact_phone',active:'active',ib:'instant_book',photos:'photos',wk:'weekly',of:'open_from',ot:'open_to'};
  Object.keys(o).forEach(k=>{if(m[k])r[m[k]]=o[k]});return r};
Object.assign(API,{
  async uploadPhoto(file){const {blob,url}=await resizeImage(file);
    if(!LIVE)return url;
    const path=`${me.id}/${Date.now()}-${uid()}.jpg`;const {error}=await sb.storage.from('spot-photos').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;
    return sb.storage.from('spot-photos').getPublicUrl(path).data.publicUrl},
  async mySpots(){
    if(LIVE){const {data,error}=await sb.rpc('my_spots');if(error)throw error;const list=(data||[]).map(r=>({...spotFromRow(r),mine:true}));
      if(list.length){const {data:bl}=await sb.from('spot_blocks').select('id,spot_id,starts_at,ends_at,note').in('spot_id',list.map(s=>s.id)).gt('ends_at',new Date().toISOString());
        list.forEach(s=>s.blocks=(bl||[]).filter(k=>k.spot_id===s.id).map(k=>({id:k.id,s:k.starts_at,e:k.ends_at,note:k.note})))}
      return list}
    const bl=demoBlocks();return store.get('parkist.mine',[]).map(s=>({...s,mine:true,blocks:bl.filter(k=>k.spot_id===s.id).map(k=>({id:k.id,s:k.s,e:k.e,note:k.note}))}))},
  async updateSpot(id,patch){
    if(LIVE){const {error}=await sb.from('spots').update(spotToRow(patch)).eq('id',id);if(error)throw error;return}
    const all=store.get('parkist.mine',[]),x=all.find(s=>s.id===id);if(x)Object.assign(x,patch);store.set('parkist.mine',all)},
  async addSpots(list){
    if(LIVE){const rows=list.map(o=>({owner_id:me.id,title:o.n,district:o.s,type:o.t,lat:o.lat,lng:o.lng,amenities:o.a,price_hour:o.h,price_day:o.d,price_month:o.m,capacity:o.cap,instructions:o.ins||null,address:o.addr||null,contact_phone:o.tel||null,instant_book:o.ib!==false,photos:o.photos||[],weekly:o.wk||wkArr(),open_from:o.of||'00:00',open_to:o.ot||'24:00'}));
      const {error}=await sb.from('spots').insert(rows);if(error)throw error;return}
    const all=store.get('parkist.mine',[]);list.forEach((o,i)=>all.push({...o,id:100000+(Date.now()%1e6)+i,active:true,v:false}));store.set('parkist.mine',all)},
  async addBlock(spot_id,s,e,note){
    if(LIVE){const {error}=await sb.from('spot_blocks').insert({spot_id,starts_at:new Date(s).toISOString(),ends_at:new Date(e).toISOString(),note:note||null});if(error)throw error;return}
    const all=demoBlocks();all.push({id:uid(),spot_id,s:new Date(s).toISOString(),e:new Date(e).toISOString(),note});store.set('parkist.blocks',all)},
  async delBlock(id){
    if(LIVE){const {error}=await sb.from('spot_blocks').delete().eq('id',id);if(error)throw error;return}
    store.set('parkist.blocks',demoBlocks().filter(k=>k.id!==id))},
  async ownerBookings(spotIds){
    if(!spotIds.length)return [];
    if(LIVE){const {data,error}=await sb.from('bookings').select('*').in('spot_id',spotIds).order('starts_at',{ascending:false}).limit(1000);if(error)throw error;return data.map(bkView)}
    return store.get('parkist.incoming',[]).filter(b=>spotIds.includes(b.spot_id))},
  async respond(b,accept,reason){
    if(LIVE){const {data,error}=await sb.rpc('respond_booking',{p_id:b.id,p_accept:accept,p_reason:reason||null});if(error)throw new Error(error.message);return}
    if(Date.now()-new Date(b.created)>864e5)throw new Error('Talebin 24 saatlik yanıt süresi doldu.');
    const all=store.get('parkist.incoming',[]),x=all.find(y=>y.id===b.id);if(accept){x.status='paid';x.approved_at=new Date().toISOString()}else{x.status='rejected';x.reject_reason=reason||''}store.set('parkist.incoming',all)},
  async simulateIncoming(spot){
    const names=[['Zeynep Arslan','34 ZA 2026'],['Burak Şahin','06 BRK 41'],['Elif Koç','34 EK 907'],['Murat Aydın','35 MA 118']],nm=names[Math.floor(Math.random()*names.length)];
    const d=new Date();d.setDate(d.getDate()+1+Math.floor(Math.random()*5));for(let k=0;k<7&&!spot.wk[(d.getDay()+6)%7];k++)d.setDate(d.getDate()+1);d.setHours(Math.max(9,parseInt(spot.of)||9),0,0,0);const e=new Date(+d+3*36e5);
    const amount=priceFor(spot,'h',3),fee=Math.round(amount*D.SERVICE_FEE*100)/100;
    const b={id:'in'+Date.now(),code:'PK-'+uid().slice(0,6).toUpperCase(),spot_id:spot.id,n:spot.n,sem:spot.s,t:spot.t,ins:spot.ins,addr:spot.addr,mode:'h',start:ldt(d),end:ldt(e),plate:nm[1],contact_name:nm[0],contact_phone:'+90532000'+String(Math.floor(1000+Math.random()*8999)),amount,discount:0,fee,total:amount+fee,status:spot.ib?'paid':'requested',created:new Date().toISOString(),approved_at:null,payout_id:null};
    const all=store.get('parkist.incoming',[]);all.unshift(b);store.set('parkist.incoming',all);return b},
  async payoutAccount(){
    if(LIVE){const {data}=await sb.from('payout_accounts').select('holder_name,iban,updated_at').eq('owner_id',me.id).maybeSingle();return data}
    return store.get('parkist.iban',null)},
  async savePayoutAccount(holder_name,iban){
    if(LIVE){const {error}=await sb.from('payout_accounts').upsert({owner_id:me.id,holder_name,iban,updated_at:new Date().toISOString()});if(error)throw error;return}
    store.set('parkist.iban',{holder_name,iban,updated_at:new Date().toISOString()})},
  async payouts(){
    if(LIVE){const {data,error}=await sb.from('payouts').select('*').eq('owner_id',me.id).order('created_at',{ascending:false});if(error)throw error;return data}
    return store.get('parkist.payouts',[])},
  async verifications(){
    if(LIVE){const {data,error}=await sb.from('verifications').select('*').eq('owner_id',me.id).order('created_at',{ascending:false});if(error)throw error;return data}
    return store.get('parkist.docs',[])},
  async uploadDoc(kind,spot_id,file){
    if(file.size>10*1024*1024)throw new Error('Dosya 10 MB\'tan büyük olamaz.');
    if(!/^(image\/(jpeg|png)|application\/pdf)$/.test(file.type))throw new Error('Yalnızca JPG, PNG ya da PDF yükleyebilirsin.');
    if(LIVE){const ext=file.type==='application/pdf'?'pdf':file.type==='image/png'?'png':'jpg',path=`${me.id}/${kind}-${Date.now()}.${ext}`;
      const {error:e1}=await sb.storage.from('verification-docs').upload(path,file,{contentType:file.type});if(e1)throw e1;
      const {error:e2}=await sb.from('verifications').insert({owner_id:me.id,spot_id:spot_id||null,kind,path});if(e2)throw e2;return}
    const all=store.get('parkist.docs',[]);all.unshift({id:uid(),owner_id:me.id,spot_id:spot_id||null,kind,path:file.name,status:'pending',created_at:new Date().toISOString(),preview:file.type.startsWith('image/')&&file.size<400000?await readAsDataURL(file):null});store.set('parkist.docs',all)},
  async docURL(v){if(LIVE){const {data,error}=await sb.storage.from('verification-docs').createSignedUrl(v.path,300);if(error)throw error;return data.signedUrl}return v.preview||null},
  /* yönetici */
  async isAdmin(){if(!LIVE)return true;const {data}=await sb.rpc('is_admin');return !!data},
  async pendingDocs(){
    if(LIVE){const {data,error}=await sb.from('verifications').select('*').eq('status','pending').order('created_at');if(error)throw error;return data}
    return store.get('parkist.docs',[]).filter(v=>v.status==='pending')},
  async decideDoc(v,approve,note){
    if(LIVE){const {error}=await sb.rpc('admin_decide_verification',{p_id:v.id,p_approve:approve,p_note:note||null});if(error)throw new Error(error.message);return}
    const all=store.get('parkist.docs',[]),x=all.find(y=>y.id===v.id);x.status=approve?'approved':'rejected';x.note=note||'';x.decided_at=new Date().toISOString();store.set('parkist.docs',all);
    if(approve&&v.kind==='kimlik'&&me){me.id_verified=true;store.set('parkist.user',me)}
    if(approve&&v.spot_id&&v.kind!=='kimlik'){const mine=store.get('parkist.mine',[]),s=mine.find(y=>y.id===v.spot_id);if(s){s.v=true;store.set('parkist.mine',mine)}}},
  async payoutSummary(){
    if(LIVE){const {data,error}=await sb.rpc('admin_payout_summary');if(error)throw new Error(error.message);return data}
    const due=store.get('parkist.incoming',[]).filter(b=>b.status==='paid'&&new Date(b.end)<new Date()&&!b.payout_id);if(!due.length)return [];
    const ib=store.get('parkist.iban',null);return [{owner_id:me&&me.id,owner_name:me&&me.name,holder_name:ib&&ib.holder_name,iban:ib&&ib.iban,booking_count:due.length,amount:Math.round(due.reduce((t,b)=>t+b.amount*(1-D.COMMISSION),0)*100)/100}]},
  async createPayout(owner,ref){
    if(LIVE){const {error}=await sb.rpc('admin_create_payout',{p_owner:owner,p_reference:ref});if(error)throw new Error(error.message);return}
    const ib=store.get('parkist.iban',null);if(!ib)throw new Error('Bu sahibin IBAN bilgisi yok.');
    const inc=store.get('parkist.incoming',[]),due=inc.filter(b=>b.status==='paid'&&new Date(b.end)<new Date()&&!b.payout_id);if(!due.length)throw new Error('Aktarılacak tutar yok.');
    const p={id:uid(),owner_id:owner,amount:Math.round(due.reduce((t,b)=>t+b.amount*(1-D.COMMISSION),0)*100)/100,booking_count:due.length,iban:ib.iban,reference:ref,created_at:new Date().toISOString()};
    due.forEach(b=>b.payout_id=p.id);store.set('parkist.incoming',inc);const ps=store.get('parkist.payouts',[]);ps.unshift(p);store.set('parkist.payouts',ps)}
});

/* ---------- search widget ---------- */
const swHTML=p=>`<div class="sw" data-p="${p}"><div class="tabs2" role="group" aria-label="Park türü"><button type="button" data-mode="h">Saatlik</button><button type="button" data-mode="m">Aylık</button></div>
<form class="swf"><div class="f-dest"><label for="${p}-dest">Nereye gidiyorsun?</label><div class="ac"><input id="${p}-dest" class="sw-dest" autocomplete="off" placeholder="Semt, stadyum, havalimanı…" role="combobox" aria-expanded="false" aria-controls="${p}-list" aria-autocomplete="list"><ul class="sw-list" id="${p}-list" role="listbox" hidden></ul></div></div>
<div class="f-h"><label for="${p}-t1">Giriş</label><input type="datetime-local" id="${p}-t1" class="sw-t1"></div>
<div class="f-h"><label for="${p}-t2">Çıkış</label><input type="datetime-local" id="${p}-t2" class="sw-t2"></div>
<div class="f-m"><label for="${p}-m1">Başlangıç tarihi</label><input type="date" id="${p}-m1" class="sw-m1"></div>
<button class="btn y go">Park yeri bul</button></form></div>`;
function syncSW(){$$('.sw').forEach(w=>{w.dataset.mode=st.mode;w.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===st.mode));
  const d=w.querySelector('.sw-dest');if(document.activeElement!==d)d.value=st.dest?st.dest.n:'';
  w.querySelector('.sw-t1').value=st.t1;w.querySelector('.sw-t2').value=st.t2;w.querySelector('.sw-m1').value=st.m1})}
function showList(inp){const ul=inp.parentNode.querySelector('.sw-list'),q=norm(inp.value.trim());
  const m=DEST.filter(d=>!q||norm(d.n).includes(q)).slice(0,q?10:14);let g='',h=q?'':'<li role="option" data-d="-1">Tüm İstanbul<small>Tüm park yerlerini göster</small></li>';
  m.forEach(d=>{if(d.g!==g){g=d.g;h+=`<li class="grp" role="presentation">${g}</li>`}h+=`<li role="option" data-d="${d.id}">${esc(d.n)}${d.g==='Semtler'?'':'<small>'+nearSem(d.lat,d.lng)+'</small>'}</li>`});
  ul.innerHTML=h||'<li class="grp">Sonuç yok — semt, stadyum ya da havalimanı adı dene</li>';ul.hidden=false;inp.setAttribute('aria-expanded','true')}
const hideLists=()=>$$('.sw-list').forEach(u=>{u.hidden=true;u.previousElementSibling.setAttribute('aria-expanded','false')});
function choose(id,inp){st.dest=id<0?null:DEST[id];inp.value=st.dest?st.dest.n:'';hideLists()}
function initSearchWidgets(onChange,onSubmit){
  document.addEventListener('click',e=>{
    const mb=e.target.closest('.sw [data-mode]');if(mb){st.mode=mb.dataset.mode;syncSW();onChange&&onChange(true)}
    const li=e.target.closest('.sw-list li[data-d]');if(li){choose(+li.dataset.d,li.closest('.ac').querySelector('.sw-dest'));return}
    if(!e.target.closest('.ac'))hideLists()});
  document.addEventListener('input',e=>{if(e.target.matches('.sw-dest'))showList(e.target)});
  document.addEventListener('focusin',e=>{if(e.target.matches('.sw-dest'))showList(e.target)});
  document.addEventListener('keydown',e=>{if(!e.target.matches('.sw-dest'))return;const ul=e.target.parentNode.querySelector('.sw-list'),o=[...ul.querySelectorAll('li[data-d]')];let i=o.findIndex(x=>x.getAttribute('aria-selected')==='true');
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(ul.hidden)showList(e.target);i=Math.max(0,Math.min(o.length-1,i+(e.key==='ArrowDown'?1:-1)));o.forEach((x,j)=>x.setAttribute('aria-selected',j===i));o[i]&&o[i].scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'&&!ul.hidden&&i>=0){e.preventDefault();choose(+o[i].dataset.d,e.target)}else if(e.key==='Escape')hideLists()});
  document.addEventListener('change',e=>{const t=e.target;if(!t.matches('.sw-t1,.sw-t2,.sw-m1'))return;
    if(t.matches('.sw-t1')){const keep=hours()||3;st.t1=t.value;st.t2=ldt(new Date(+new Date(st.t1)+keep*36e5))}else if(t.matches('.sw-t2'))st.t2=t.value;else st.m1=t.value;
    if(!hours()&&st.mode==='h')toast('Çıkış saati girişten sonra olmalı.');syncSW();onChange&&onChange(false)});
  document.addEventListener('submit',e=>{if(!e.target.matches('.swf'))return;e.preventDefault();const inp=e.target.querySelector('.sw-dest'),v=inp.value.trim();
    if(!v)st.dest=null;else if(!st.dest||st.dest.n!==v){const m=DEST.find(d=>norm(d.n).includes(norm(v)));if(!m){toast('“'+v+'” bulunamadı. Listeden bir yer seç.');showList(inp);return}st.dest=m}
    hideLists();saveSearch();onSubmit()})}

/* ---------- ticket ---------- */
function qr(code){let h=0;for(const ch of code)h=(h*31+ch.charCodeAt(0))>>>0;const N=21;let r='';const rnd=()=>(h=(h*1103515245+12345)>>>0,h>>>16&1);
  const fin=(x,y)=>`<rect x="${x}" y="${y}" width="7" height="7" fill="#0e1a2b"/><rect x="${x+1}" y="${y+1}" width="5" height="5" fill="#fff"/><rect x="${x+2}" y="${y+2}" width="3" height="3" fill="#0e1a2b"/>`;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){if((x<8&&y<8)||(x>12&&y<8)||(x<8&&y>12))continue;if(rnd())r+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}
  return `<svg viewBox="0 0 21 21" aria-label="Giriş karekodu"><g fill="#0e1a2b">${r}</g>${fin(0,0)}${fin(14,0)}${fin(0,14)}</svg>`}
function showTicket(b,fresh){openModal(`<h3 id="mt" style="font-size:26px">${fresh?'Park yerin hazır.':'Park biletin'}</h3>
  <div class="ticket">${qr(b.code)}<div><div class="mut small">Giriş kodu</div><div class="code">${esc(b.code)}</div><div><b>${esc(b.n)}</b></div><div class="mut small">${esc(b.sem)} · ${esc(whenTxt(b.mode,b.start,b.end,String(b.start).slice(0,10)))}</div><div class="small">Plaka: <b>${esc(b.plate)}</b> · Toplam: <b>${fmt(b.total)}</b></div></div></div>
  ${b.addr?`<p style="margin:0"><b>Adres:</b> ${esc(b.addr)}</p>`:''}<p class="mut" style="margin:0">${esc(b.ins)}</p>
  ${LIVE?'':'<p class="small mut" style="margin:0">Demo bileti; gerçek bir otoparkta geçmez.</p>'}
  <div class="row"><button class="btn b" type="button" data-close>Tamam</button>${fresh?'<a class="btn g" href="rezervasyonlar.html">Rezervasyonlarım</a>':''}</div>`,true)}

/* =================== pages =================== */
const USES=[
 {t:'Maç ve konserler',p:'Stadyum ve konser alanlarına yakın park yerleri.',i:'<path d="M3 9c0-2 4-4 9-4s9 2 9 4v6c0 2-4 4-9 4s-9-2-9-4z"/><path d="M3 9c0 2 4 4 9 4s9-2 9-4"/>',l:[['Şükrü Saracoğlu Stadyumu','Şükrü Saracoğlu',18,5],['Tüpraş Stadyumu','Tüpraş Stadyumu',18,5],['RAMS Park','RAMS Park',18,5],['Volkswagen Arena','Volkswagen Arena',19,5]]},
 {t:'Havalimanları',p:'Uzun süreli park, vale ve terminale ücretsiz servis.',i:'<path d="M2 16l20-6-2-2-7 2-5-6H6l3 7-5 1-2-2H1z"/><path d="M3 21h18"/>',l:[['İstanbul Havalimanı (IST)','İstanbul Havalimanı',6,72],['Sabiha Gökçen Havalimanı (SAW)','Sabiha Gökçen',6,72]]},
 {t:'Akşam ve hafta sonu',p:"Beyoğlu, Karaköy ve Kadıköy'de akşam saatleri için park yeri.",i:'<path d="M20 15A8 8 0 1 1 9 4a7 7 0 0 0 11 11z"/>',l:[['Taksim Meydanı','Taksim',20,5],['Kadıköy İskelesi','Kadıköy',20,5],['Galataport','Galataport',19,4]]},
 {t:'İşe gidiş',p:"Levent, Maslak ve Ataşehir'de mesai boyu park.",i:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',l:[['Levent','Levent',8.5,10],['Maslak','Maslak',8.5,10],['Ataşehir','Ataşehir',8.5,10]]},
 {t:'Aylık park',p:'Evine ya da işine yakın sabit park yerini aylık kirala.',i:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',l:[['Maslak','Maslak','m'],['Kadıköy','Kadıköy','m'],['Şişli','Şişli','m']]},
 {t:'Alışveriş ve AVM',p:"AVM'lere yürüme mesafesinde park yeri ayırt.",i:'<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',l:[['Zorlu Center','Zorlu Center',14,3],['Kanyon AVM','Kanyon',14,3],['Bağdat Caddesi','Bağdat Caddesi',13,3]]}];
function useURL(l){if(l[2]==='m')return searchURL({dest:l[0],mode:'m'});const d=new Date();d.setDate(d.getDate()+(d.getHours()>=l[2]?1:0));d.setHours(Math.floor(l[2]),(l[2]%1)*60,0,0);return searchURL({dest:l[0],mode:'h',t1:ldt(d),t2:ldt(new Date(+d+l[3]*36e5))})}

function pageHome(){
  $('#sw-home').innerHTML=swHTML('hs');syncSW();
  initSearchWidgets(null,()=>{location.href=searchURL()});
  $('#uses').innerHTML=USES.map(u=>`<div class="use"><span class="ico"><svg viewBox="0 0 24 24">${u.i}</svg></span><h3>${u.t}</h3><p class="mut" style="margin:0">${u.p}</p><div class="uselinks">${u.l.map(l=>`<a href="${esc(useURL(l))}">${l[1]} →</a>`).join('')}</div></div>`).join('');
  $('#semts').innerHTML=Object.keys(SEM).map(s=>`<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="${esc(searchURL({dest:s}))}">${s}</a>`).join('')}

/* ----- ara ----- */
let SPOTS=[],map=null,markers=new Map(),destMk=null;
const SORTS={rec:'Önerilen',price:'En ucuz',dist:'En yakın'};
function results(){
  const t1=st.mode==='m'?st.m1+'T00:00':st.t1,t2=st.mode==='m'?st.m1+'T23:59':st.t2;let closedN=0;
  let r=SPOTS.filter(s=>{if(cost(s)==null||!Object.keys(st.f).every(k=>!st.f[k]||s.a.includes(k)))return false;if(closedReason(s,t1,t2,st.mode)){closedN++;return false}return true});let far=false;
  if(st.dest){const w=r.filter(s=>dist(s)<=st.dest.r);if(w.length<3){far=true;r=r.sort((a,b)=>dist(a)-dist(b)).slice(0,6)}else r=w}
  const key={price:s=>cost(s),dist:s=>dist(s)??0,rec:s=>cost(s)*(1+(dist(s)??0)/3)}[st.sort==='dist'&&!st.dest?'rec':st.sort];
  return {r:r.sort((a,b)=>key(a)-key(b)),far,closedN}}
function renderRes(fit){
  history.replaceState(null,'',searchURL());
  const {r,far,closedN}=results(),dt=durTxt();
  if(st.detail){const s=SPOTS.find(x=>x.id===st.detail);if(s&&cost(s)!=null){renderDetail(s);drawMap(r.some(x=>x.id===s.id)?r:r.concat(s),fit);return}st.detail=null}
  const walk='<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="m9 21 2-6 3 3v5M7 12l3-4 4 1 3 3M11 15l-1-4"/></svg>';
  $('#respane').innerHTML=`<div class="reshead"><div><h1 style="font-size:24px">${st.dest?esc(st.dest.n)+' yakınında':'İstanbul genelinde'} ${r.length} park yeri</h1><div class="mut small">${esc(whenTxt())}${dt?' · '+dt:''}</div></div>
   <div class="row" role="group" aria-label="Sıralama">${Object.entries(SORTS).filter(([k])=>k!=='dist'||st.dest).map(([k,v])=>`<button class="chip" type="button" data-sort="${k}" aria-pressed="${st.sort===k}">${v}</button>`).join('')}</div>
   <div class="row" role="group" aria-label="Özellikler">${Object.entries(AM).map(([k,v])=>`<button class="chip" type="button" data-am="${k}" aria-pressed="${!!st.f[k]}">${v}</button>`).join('')}</div>
   ${closedN?`<div class="note">${closedN} park yeri seçtiğin saatlerde kapalı olduğu için gösterilmiyor.</div>`:''}
   ${far?'<div class="note">Bu noktanın yakınında 3\'ten az park yeri var; en yakın 6 seçeneği gösteriyoruz.</div>':''}</div>
   <div class="list">${r.length?r.map(s=>`<article class="card${st.hl===s.id?' hl':''}" data-id="${s.id}" tabindex="0" aria-label="${esc(s.n)}">
    <div><h3>${esc(s.n)}</h3><div class="mut small">${esc(s.s)} · ${TYPES[s.t]}</div><div class="dist">${st.dest?walk:''}${esc(distTxt(s))}</div>
    <div class="tags">${s.ib?'<span class="tag ok">Anında onay</span>':'<span class="tag">Sahip onaylar</span>'}${s.v?'<span class="tag ok">Belgesi doğrulandı</span>':''}${s.a.map(a=>`<span class="tag">${AM[a]}</span>`).join('')}${s.mine?'<span class="tag">Senin ilanın</span>':''}</div></div>
    <div class="cside"><div><b>${fmt(cost(s))}</b><div class="mut small nw">${st.mode==='m'?'aylık':'toplam · '+fmt(s.h)+'/sa'}</div></div><button class="btn y sm" type="button" data-book="${s.id}">Ayırt</button></div></article>`).join('')
   :`<div class="empty"><b>Bu aramaya uyan park yeri yok.</b><p class="mut">${st.mode==='m'?'Bu bölgede aylık ilan yok; saatlik aramayı dene.':hours()?'Filtreleri kaldırmayı ya da yakın bir semti dene.':'Çıkış saati girişten sonra olmalı.'}</p><button class="btn g" type="button" id="clr">Filtreleri temizle</button></div>`}</div>
   ${LIVE?'':'<p class="mut small">Örnek ilanlar.</p>'}`;
  drawMap(r,fit)}
function renderDetail(s){const c=cost(s);
  $('#respane').innerHTML=`<div class="detail"><button class="linkbtn" type="button" id="back">← Sonuçlara dön</button>
   ${s.photos&&s.photos.length?`<div class="gal" tabindex="0" aria-label="Fotoğraflar">${s.photos.map((u,i)=>`<img src="${esc(u)}" alt="${esc(s.n)} fotoğraf ${i+1}" loading="lazy">`).join('')}</div>`:''}
   <div><h1 style="font-size:28px">${esc(s.n)}</h1><div class="mut">${esc(s.s)} · ${TYPES[s.t]}${st.dest?' · '+esc(distTxt(s)):''}</div><div class="tags">${s.ib?'<span class="tag ok">Anında onay</span>':'<span class="tag">Sahip onaylar</span>'}${s.v?'<span class="tag ok">Belgesi doğrulandı</span>':''}${s.a.map(a=>`<span class="tag">${AM[a]}</span>`).join('')}</div></div>
   <div class="pricebox"><div class="mut small">${esc(whenTxt())}</div><div class="big">${fmt(c)}</div><div class="mut small">${st.mode==='m'?'Aylık ücret':durTxt()+' · saatlik '+fmt(s.h)+', günlük en fazla '+fmt(s.d)}</div><button class="btn y" type="button" data-book="${s.id}">${s.ib?'Bu park yerini ayırt':'Rezervasyon talebi gönder'}</button>${s.ib?'':'<div class="small mut">Sahip 24 saat içinde yanıt verir. Ödeme yalnızca onaydan sonra alınır.</div>'}</div>
   <section><h4>Müsaitlik</h4><p class="mut" style="margin:0">${esc(availTxt(s))}</p></section>
   <section><h4>Giriş</h4><p class="mut" style="margin:0">${esc(INS[s.t])} Açık adres ve ayrıntılı talimat bilette gösterilir.</p></section>
   <section><h4>Bu park yerinde</h4><ul>${(s.a.length?s.a:['']).map(a=>`<li>${a?AM[a]:'Açık alan, standart araç boyutu'}</li>`).join('')}<li>${s.t==='otopark'?'Giriş-çıkış süre içinde serbest':'Süre içinde tek giriş-çıkış'}</li><li>Kapasite: ${s.cap||1} araç</li></ul></section>
   <section><h4>İptal ve garanti</h4><p class="mut" style="margin:0">${st.mode==='m'?'Aboneliği dönem başlamadan iptal edersen tamamını iade ederiz.':'Giriş saatine 1 saat kalana kadar ücretsiz iptal.'} Yerin hazır değilse ücretini iade ederiz.* <a href="iptal-iade.html">Ayrıntılar</a></p></section></div>`}
function initMap(){
  map=L.map('map',{zoomControl:true,scrollWheelZoom:true}).setView([41.03,29.0],11);
  L.tileLayer(CFG.tileUrl||'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:CFG.tileAttribution||'&copy; OpenStreetMap katkıcıları'}).addTo(map);
  new ResizeObserver(()=>map.invalidateSize()).observe($('#map'))}
function drawMap(r,fit){
  markers.forEach(m=>m.remove());markers.clear();if(destMk){destMk.remove();destMk=null}
  const on=id=>id===st.hl||id===st.detail;
  r.forEach(s=>{const icon=L.divIcon({className:'leaflet-div-icon plain',html:`<div class="lpin${s.mine?' mine':''}${on(s.id)?' on':''}">${fmt(cost(s))}</div>`,iconSize:[0,0]});
    const m=L.marker([s.lat,s.lng],{icon,title:s.n,riseOnHover:true,zIndexOffset:on(s.id)?1000:0}).addTo(map);m.on('click',()=>pinClick(s.id));markers.set(s.id,m)});
  if(st.dest)destMk=L.marker([st.dest.lat,st.dest.lng],{icon:L.divIcon({className:'leaflet-div-icon plain',html:'<div class="ldest"></div>',iconSize:[0,0]}),interactive:false,zIndexOffset:-500}).addTo(map).bindTooltip(esc(st.dest.n),{permanent:true,direction:'top',offset:[0,-12]});
  if(!fit)return;
  if(st.detail){const s=SPOTS.find(x=>x.id===st.detail);if(s){map.setView([s.lat,s.lng],Math.max(map.getZoom(),15),{animate:!reduce});return}}
  const pts=r.map(s=>[s.lat,s.lng]);if(st.dest)pts.push([st.dest.lat,st.dest.lng]);
  if(pts.length)map.fitBounds(L.latLngBounds(pts),{padding:[60,60],maxZoom:16,animate:!reduce})}
function hl(id){if(st.hl===id)return;st.hl=id;markers.forEach((m,k)=>{const el=m.getElement();const o=k===id||k===st.detail;el&&el.querySelector('.lpin').classList.toggle('on',o);m.setZIndexOffset(o?1000:0)});$$('.card').forEach(c=>c.classList.toggle('hl',+c.dataset.id===id))}
function pinClick(id){if(st.detail){st.detail=id;renderRes(true);return}hl(id);const c=$(`.card[data-id="${id}"]`);c&&c.scrollIntoView({block:'nearest',behavior:reduce?'auto':'smooth'})}
async function pageAra(){
  $('#sw-res').innerHTML=swHTML('rs');syncSW();initMap();
  initSearchWidgets(fit=>renderRes(fit),()=>{st.detail=null;renderRes(true)});
  $('#respane').innerHTML='<p class="mut">Park yerleri yükleniyor…</p>';
  try{SPOTS=await API.spots()}catch(e){$('#respane').innerHTML='<div class="empty"><b>Park yerleri yüklenemedi.</b><p class="mut">'+esc(e.message)+'</p></div>';return}
  renderRes(true);
  const rp=$('#respane');
  rp.addEventListener('click',e=>{const t=e.target;
    const b=t.closest('[data-book]');if(b){openCheckout(+b.dataset.book||b.dataset.book);return}
    if(t.closest('#back')){st.detail=null;renderRes(true);return}
    const so=t.closest('[data-sort]');if(so){st.sort=so.dataset.sort;renderRes(false);return}
    const am=t.closest('[data-am]');if(am){st.f[am.dataset.am]=!st.f[am.dataset.am];renderRes(true);return}
    if(t.id==='clr'){st.f={};renderRes(true);return}
    const c=t.closest('.card');if(c){st.detail=+c.dataset.id;st.hl=st.detail;renderRes(true);rp.scrollIntoView({block:'start'})}});
  rp.addEventListener('keydown',e=>{const c=e.target.closest('.card');if(c&&e.key==='Enter'&&e.target===c){st.detail=+c.dataset.id;renderRes(true)}});
  rp.addEventListener('mouseover',e=>{const c=e.target.closest('.card');hl(c?+c.dataset.id:null)})}

function openCheckout(id){
  const s=SPOTS.find(x=>x.id===id||String(x.id)===String(id)),c=s&&cost(s);
  if(c==null){toast('Önce geçerli bir giriş ve çıkış saati seç.');return}
  if(LIVE&&!me){openAuth(()=>openCheckout(id));return}
  let promo='';const when=whenTxt(),dur=durTxt();
  const calc=()=>{const disc=Math.round(c*(PROMOS[promo]||0))/100,fee=(c-disc)*D.SERVICE_FEE;return {disc,fee,tot:c-disc+fee}};
  const sumHTML=()=>{const x=calc();return `<span><b>${esc(s.n)}</b></span><span></span><span class="small mut">${esc(when)}</span><span></span><span>Park ücreti (${dur})</span><span>${fmt(c)}</span>${x.disc?`<span>İndirim (${esc(promo)})</span><span>−${fmt(x.disc)}</span>`:''}<span>Hizmet bedeli (%8)</span><span>${fmt(x.fee)}</span><span class="tot">Toplam</span><span class="tot">${fmt(x.tot)}</span>`};
  const u=me||{};
  openModal(`<div style="display:flex;justify-content:space-between;gap:12px;align-items:start"><h3 id="mt" style="font-size:26px">Rezervasyonu tamamla</h3><button class="btn g sm" type="button" data-close aria-label="Kapat">Kapat</button></div>
  <div class="co"><form id="cof" novalidate>
   <h4>İletişim bilgileri</h4>
   <div><label for="c-n">Ad soyad</label><input id="c-n" autocomplete="name" value="${esc(u.name||'')}"></div>
   <div class="g2"><div><label for="c-m">E-posta</label><input id="c-m" type="email" autocomplete="email" value="${esc(u.email||'')}"></div><div><label for="c-t">Cep telefonu</label><input id="c-t" type="tel" placeholder="05xx xxx xx xx" autocomplete="tel" value="${esc(localTel(u.phone))}" ${LIVE?'readonly':''}></div></div>
   <h4>Araç</h4>
   <div><label for="c-p">Plaka</label><input id="c-p" placeholder="34 ABC 123" style="text-transform:uppercase" value="${esc(u.plate||'')}"></div>
   <h4>Ödeme</h4>
   <div class="paybox">${!s.ib?'Bu park yerinde rezervasyonu sahibi onaylar. Talebin 24 saat içinde yanıtlanır; onaylanırsa ödeme Rezervasyonlarım sayfasında açılır. Şimdi ödeme alınmaz.':PAY?'“Öde ve ayırt”a bastığında iyzico\'nun güvenli ödeme sayfasına yönlendirileceksin. Kart bilgilerini Parkist görmez ve saklamaz.':LIVE?'Ödeme sağlayıcısı henüz bağlı değil (config.js → payments). Rezervasyon test modunda oluşturulur.':'Demo modu: ödeme alınmaz.'}</div>
   <div><label for="c-promo">Promosyon kodu</label><div class="row" style="flex-wrap:nowrap"><input id="c-promo" placeholder="Kodun varsa gir" style="text-transform:uppercase"><button class="btn g" type="button" id="c-apply">Uygula</button></div></div>
   <label class="agree"><input type="checkbox" id="c-ok"> <span><a href="mesafeli-satis.html" target="_blank">Ön bilgilendirme formunu ve mesafeli satış sözleşmesini</a> okudum, onaylıyorum. <a href="iptal-iade.html" target="_blank">İptal ve iade koşulları</a></span></label>
   <p class="err" id="c-err" role="alert"></p>
   <button class="btn y" id="c-go">${s.ib?'Öde ve ayırt':'Talep gönder'} · ${fmt(calc().tot)}</button>
  </form><div class="sumcol"><div class="sum" id="c-sum">${sumHTML()}</div><p class="small mut">${st.mode==='m'?'Aboneliği dönem başlamadan iptal edersen tamamını iade ederiz.':'Giriş saatine 1 saat kalana kadar ücretsiz iptal.'}</p></div></div>`);
  $('#c-apply').onclick=()=>{const v=$('#c-promo').value.trim().toUpperCase();if(PROMOS[v]){promo=v;toast('%'+PROMOS[v]+' indirimi uyguladık.')}else{promo='';toast(v?'Kod geçersiz.':'Kod gir.')}$('#c-sum').innerHTML=sumHTML();$('#c-go').textContent=(s.ib?'Öde ve ayırt':'Talep gönder')+' · '+fmt(calc().tot)};
  $('#cof').onsubmit=async e=>{e.preventDefault();const g=i=>$(i).value.trim(),err=$('#c-err'),plate=g('#c-p').toUpperCase().replace(/\s+/g,' ');
    const msg=g('#c-n').length<3?'Ad soyad gir.':!mailOk(g('#c-m'))?'Geçerli bir e-posta gir.':!telOk(g('#c-t'))?'Geçerli bir cep telefonu gir.':!plateOk(plate)?'Plakayı 34 ABC 123 biçiminde gir.':!$('#c-ok').checked?'Devam etmek için sözleşmeyi onayla.':'';
    if(msg){err.textContent=msg;return}
    busy($('#c-go'),true,'İşleniyor…');
    try{
      if(!LIVE&&!me){me={id:'demo-'+g('#c-t').replace(/\D/g,'').slice(-10),name:g('#c-n'),phone:e164(g('#c-t')),email:g('#c-m'),plate}}
      await saveProfile({name:g('#c-n'),email:g('#c-m'),plate});
      const b=await API.book(s,{name:g('#c-n'),email:g('#c-m'),phone:g('#c-t'),plate,promo});
      if(b.status==='requested'){openModal(`<h3 id="mt" style="font-size:24px">Talebin gönderildi</h3><p style="margin:0">${esc(s.n)} · ${esc(when)}</p><p class="mut" style="margin:0">Park yeri sahibi 24 saat içinde yanıt verecek. Onaylarsa Rezervasyonlarım sayfasından ödemeyi tamamlarsın; reddederse ücret alınmaz.</p><div class="row"><a class="btn y" href="rezervasyonlar.html">Rezervasyonlarım</a><button class="btn g" type="button" data-close>Kapat</button></div>`,true);return}
      if(b.status==='pending_payment'&&PAY){await API.pay(b);return}
      if(b.status==='pending_payment'){closeModal();toast('Rezervasyon oluşturuldu, ödeme bekliyor.');location.href='rezervasyonlar.html';return}
      showTicket(b,true)}
    catch(x){busy($('#c-go'),false);err.textContent=x.message||'Bir hata oluştu.'}}}

/* ----- rezervasyonlar ----- */
const STATUS={paid:'Onaylandı',pending_payment:'Ödeme bekliyor',cancelled:'İptal edildi',refunded:'İade edildi',failed:'Ödeme başarısız',requested:'Sahip onayı bekleniyor',rejected:'Reddedildi',expired:'Süresi doldu'};
const effStatus=b=>b.status==='requested'&&Date.now()-new Date(b.created)>864e5?'expired':b.status;
let BKS=[];
async function renderBks(){const el=$('#bks');
  if(LIVE&&!me){el.innerHTML='<div class="empty" style="margin-top:16px"><b>Rezervasyonlarını görmek için giriş yap.</b><p class="mut">Telefonuna gelen kodla giriş yapabilirsin.</p><button class="btn y" type="button" id="bk-login">Giriş yap</button></div>';$('#bk-login').onclick=()=>openAuth(renderBks);return}
  try{BKS=await API.bookings()}catch(e){el.innerHTML='<p class="err">Rezervasyonlar yüklenemedi: '+esc(e.message)+'</p>';return}
  el.innerHTML=BKS.length?BKS.map((b,i)=>{const es=effStatus(b),act=['paid','pending_payment','requested'].includes(es);
    return `<div class="bk"><div><b>${esc(b.n)}</b> <span class="tag${es==='paid'?' ok':''}">${STATUS[es]||esc(es)}</span>${es==='rejected'&&b.reject_reason?`<div class="small mut">Sahibin notu: ${esc(b.reject_reason)}</div>`:''}<div class="mut small">${esc(b.sem)} · ${esc(whenTxt(b.mode,b.start,b.end,String(b.start).slice(0,10)))}</div><div class="small">Plaka <b>${esc(b.plate)}</b> · Kod <b>${esc(b.code)}</b> · ${fmt(b.total)}${b.status==='cancelled'&&b.cancel_fee?` · İptal kesintisi ${fmt(b.cancel_fee)}`:''}</div></div>
    <div class="acts">${b.status==='paid'?`<button class="btn b sm" type="button" data-tk="${i}">Bileti göster</button>`:''}${b.status==='pending_payment'&&PAY?`<button class="btn y sm" type="button" data-pay="${i}">Ödemeyi tamamla</button>`:''}${act?`<button class="btn g sm" type="button" data-cancel="${i}">İptal et</button>`:''}${!LIVE&&es==='requested'?`<button class="btn g sm" type="button" data-sim="${i}" data-ok="1">Simülasyon: sahip onayladı</button><button class="btn g sm" type="button" data-sim="${i}" data-ok="0">Simülasyon: sahip reddetti</button>`:''}</div></div>`}).join('')
    :'<div class="empty" style="margin-top:16px"><b>Henüz rezervasyonun yok.</b><p class="mut">Ayırttığın park yerlerinin biletleri burada görünür.</p><a class="btn y" href="index.html">Park yeri ara</a></div>'}
function pageRez(){
  $('#bks').addEventListener('click',async e=>{const t=e.target.closest('[data-tk]');if(t){showTicket(BKS[+t.dataset.tk]);return}
    const sm=e.target.closest('[data-sim]');if(sm){const all=store.get('parkist.bookings',[]),x=all.find(y=>y.id===BKS[+sm.dataset.sim].id);if(sm.dataset.ok==='1'){x.status='paid';x.approved_at=new Date().toISOString();toast('Sahip talebini onayladı. Demo modunda ödeme alınmış sayılır.')}else{x.status='rejected';x.reject_reason='O saatlerde park yerini kendim kullanacağım.';toast('Sahip talebini reddetti; ücret alınmadı.')}store.set('parkist.bookings',all);renderBks();return}
    const p=e.target.closest('[data-pay]');if(p){busy(p,true);try{await API.pay(BKS[+p.dataset.pay])}catch(x){busy(p,false);toast(x.message)}return}
    const c=e.target.closest('[data-cancel]');if(!c)return;const b=BKS[+c.dataset.cancel];
    const late=b.status==='paid'&&b.mode!=='m'&&(new Date(b.start)-new Date())/36e5<1;
    openModal(`<h3 id="mt" style="font-size:22px">Rezervasyon iptal edilsin mi?</h3><p style="margin:0">${esc(b.n)} · ${esc(whenTxt(b.mode,b.start,b.end,String(b.start).slice(0,10)))}</p><p class="mut" style="margin:0">${late?'Girişe 1 saatten az kaldığı için ilk saatin ücreti kesilir, kalanını iade ederiz.':(b.status==='paid'?'Ücretsiz iptal süresi içindesin; tamamını iade ederiz.':'Henüz ödeme alınmadı; talebin geri çekilir.')}</p><p class="err" id="x-err"></p><div class="row"><button class="btn y" id="x-go">İptal et</button><button class="btn g" data-close type="button">Vazgeç</button></div>`,true);
    $('#x-go').onclick=async()=>{busy($('#x-go'),true);try{await API.cancel(b);closeModal();toast('Rezervasyonu iptal ettik.');renderBks()}catch(x){busy($('#x-go'),false);$('#x-err').textContent=x.message}}});
  const q=new URLSearchParams(location.search);
  renderBks().then(()=>{if(q.get('odeme')==='ok'){toast('Ödemen alındı. İyi parklar!');const b=BKS.find(x=>x.code===q.get('kod'));b&&showTicket(b,true)}
    else if(q.get('odeme')==='hata')toast('Ödeme tamamlanamadı. Tekrar deneyebilirsin.');
    if(q.has('odeme'))history.replaceState(null,'','rezervasyonlar.html')})}

/* ----- kirala ----- */
function pageKirala(){
  const base=demoSpots();
  const avg=s=>{const r=base.filter(x=>x.s===s);const a=k=>{const v=r.filter(x=>x[k]);return v.length?v.reduce((t,x)=>t+x[k],0)/v.length:0};return r.length?{h:a('h'),d:a('d'),m:a('m')||a('d')*8}:{h:70,d:450,m:4000}};
  const r5=(v,s)=>Math.round(v/s)*s;
  $('#h-sem').innerHTML=Object.keys(SEM).map(s=>`<option>${s}</option>`).join('');
  let pick=null,pmap=null;
  if(window.L){pmap=L.map('pickmap').setView(SEM[$('#h-sem').value],15);L.tileLayer(CFG.tileUrl||'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:CFG.tileAttribution||'&copy; OpenStreetMap'}).addTo(pmap);
    pick=L.marker(SEM[$('#h-sem').value],{draggable:true}).addTo(pmap);
    const info=()=>{const p=pick.getLatLng();$('#pickinfo').textContent=`Seçilen konum: ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)} — işaretçiyi sürükleyerek ya da haritaya dokunarak değiştir.`};
    pmap.on('click',e=>{pick.setLatLng(e.latlng);info()});pick.on('dragend',info);new ResizeObserver(()=>pmap.invalidateSize()).observe($('#pickmap'))}
  function suggest(){const a=avg($('#h-sem').value),t=$('#h-type').value,f=t==='otopark'?1.1:t==='site'?.9:.85;$('#h-h').value=r5(a.h*f,5);$('#h-d').value=r5(a.d*f,10);$('#h-m').value=r5(a.m*f,100);calc()}
  function calc(){const h=+$('#h-h').value||0,hrs=Math.min(24,+$('#h-hrs').value||0),days=Math.min(7,+$('#h-days').value||0),occ=+$('#h-occ').value/100,m=+$('#h-m').value||0;
    $('#occv').textContent=Math.round(occ*100);const used=hrs*days*4.33*occ,gross=used*h,fee=gross*D.COMMISSION;
    $('#earn').textContent=fmt(gross-fee);$('#e-hrs').textContent=Math.round(used)+' saat';$('#e-gross').textContent=fmt(gross);$('#e-fee').textContent='−'+fmt(fee);$('#e-month').textContent=m?fmt(m*(1-D.COMMISSION))+' / ay':'—'}
  ['#h-h','#h-occ','#h-m'].forEach(s=>$(s).addEventListener('input',calc));
  const avail=()=>{const wk=$$('.h-wd').map(c=>c.checked),of=$('#h-of').value||'00:00',ot0=$('#h-ot').value||'23:59',ot=ot0==='23:59'?'24:00':ot0;
    const hrs=Math.max(0,((+ot.slice(0,2))*60+(+ot.slice(3,5))-(+of.slice(0,2))*60-(+of.slice(3,5)))/60);$('#h-hrs').value=hrs;$('#h-days').value=wk.filter(Boolean).length;return {wk,of,ot,hrs}};
  ['#h-of','#h-ot'].forEach(s=>$(s).addEventListener('input',()=>{avail();calc()}));$$('.h-wd').forEach(c=>c.addEventListener('change',()=>{avail();calc()}));
  let photos=[];const phGrid=$('#h-photos');
  const drawPh=()=>{phGrid.innerHTML=photos.map((p,i)=>`<div class="ph"><img src="${p.url}" alt="Fotoğraf ${i+1}"><button type="button" class="ph-x" data-i="${i}" aria-label="Fotoğrafı kaldır">×</button>${i===0?'<span class="ph-c">Kapak</span>':''}</div>`).join('');$('#h-phbtn').hidden=photos.length>=6};
  $('#h-phbtn').onclick=()=>$('#h-ph').click();
  $('#h-ph').onchange=async e=>{for(const f of [...e.target.files].slice(0,6-photos.length)){try{photos.push(await resizeImage(f))}catch(x){toast(x.message)}}e.target.value='';drawPh()};
  phGrid.addEventListener('click',e=>{const b=e.target.closest('.ph-x');if(b){photos.splice(+b.dataset.i,1);drawPh()}});
  $('#h-sem').onchange=()=>{suggest();if(pmap){const c=SEM[$('#h-sem').value];pmap.setView(c,15);pick.setLatLng(c)}};$('#h-type').onchange=suggest;$('#suggest').onclick=suggest;
  const submit=async()=>{const g=s=>$(s).value.trim(),h=+g('#h-h'),d=+g('#h-d'),m=+g('#h-m')||0,cap=Math.max(1,Math.min(500,+g('#h-cap')||1));
    const av=avail();
    const err=g('#h-title').length<5?'İlan başlığı en az 5 karakter olmalı.':g('#h-addr').length<8?'Açık adresi gir.':!av.wk.some(Boolean)?'En az bir gün seç.':av.hrs<=0?'Kapanış saati açılıştan sonra olmalı.':!(h>=10)?'Saatlik fiyat gir (en az 10 ₺).':!(d>=h)?'Günlük fiyat saatlik fiyattan düşük olamaz.':!telOk(g('#h-tel'))?'Geçerli bir cep telefonu gir.':!$('#h-ok').checked?'Kiralama hakkın olduğunu onaylaman gerekiyor.':'';
    $('#h-err').textContent=err;if(err)return;
    if(!me){openAuth(submit);return}
    const p=pick?pick.getLatLng():{lat:SEM[g('#h-sem')][0],lng:SEM[g('#h-sem')][1]};
    const o={n:g('#h-title'),s:g('#h-sem'),t:$('#h-type').value,lat:+p.lat.toFixed(6),lng:+p.lng.toFixed(6),a:['k','ev','g','e'].filter(k=>$('#h-'+k).checked),h,d,m,cap,ins:g('#h-ins'),addr:g('#h-addr'),tel:e164(g('#h-tel')),
      ib:($('input[name="h-ib"]:checked')||{}).value!=='0',wk:av.wk,of:av.of,ot:av.ot,photos:[]};
    const btn=$('#hostf button.b');busy(btn,true,'Yayınlanıyor…');
    try{for(const ph of photos)o.photos.push(LIVE?await API.uploadPhoto(new File([ph.blob],'p.jpg',{type:'image/jpeg'})):ph.url);
      await API.addSpots([o]);toast('İlanın yayında. Belgelerini Sahip panelinden yükleyebilirsin.');setTimeout(()=>{location.href='panel.html#ilanlar'},1100)}
    catch(x){busy(btn,false);$('#h-err').textContent='İlan kaydedilemedi: '+(x.message||x)}};
  $('#hostf').onsubmit=e=>{e.preventDefault();submit()};
  suggest()}

/* ---------- chrome: menu, account, cookies, mode ---------- */
function initChrome(){
  const mb=$('#menu');mb&&(mb.onclick=()=>{const o=document.querySelector('header').classList.toggle('open');mb.setAttribute('aria-expanded',o)});
  const w=$('#who');w&&(w.onclick=()=>me?openAccount():openAuth());
  const badge=$('#modebadge');if(badge){badge.textContent=LIVE?'Canlı mod':'Demo modu';badge.classList.toggle('live',LIVE)}
  const cp=$('#cookieprefs');cp&&cp.addEventListener('click',e=>{e.preventDefault();cookieBanner(true)});
  if(!store.get('parkist.consent',null))cookieBanner(false)}
function cookieBanner(force){
  let el=$('#cookie');if(el)el.remove();const c=store.get('parkist.consent',{analytics:false});
  el=document.createElement('div');el.id='cookie';el.className='cookie';el.setAttribute('role','dialog');el.setAttribute('aria-label','Çerez tercihleri');
  el.innerHTML=`<p>Siteyi çalıştırmak için zorunlu çerezler kullanıyoruz. İzin verirsen siteyi geliştirmek için anonim kullanım ölçümü de yaparız. <a href="cerez-politikasi.html">Çerez politikası</a></p>
  <div class="opts"><label><input type="checkbox" checked disabled> Zorunlu çerezler (her zaman açık)</label><label><input type="checkbox" id="ck-a" ${c.analytics?'checked':''}> Analitik çerezler</label></div>
  <div class="row"><button class="btn y sm" type="button" id="ck-all">Tümünü kabul et</button><button class="btn g sm" type="button" id="ck-save">Seçimi kaydet</button><button class="btn g sm" type="button" id="ck-no">Yalnızca zorunlu</button></div>`;
  document.body.appendChild(el);
  const done=a=>{store.set('parkist.consent',{necessary:true,analytics:a,date:new Date().toISOString()});window.PARKIST_CONSENT={analytics:a};el.remove();if(force)toast('Çerez tercihin kaydedildi.')};
  $('#ck-all').onclick=()=>done(true);$('#ck-no').onclick=()=>done(false);$('#ck-save').onclick=()=>done($('#ck-a').checked)}
window.PARKIST_CONSENT=store.get('parkist.consent',{analytics:false});

/* ---------- boot ---------- */
(async()=>{
  initChrome();
  try{await loadMe()}catch(e){console.warn(e)}
  if(LIVE)sb.auth.onAuthStateChange(()=>{});
  window.PK={$,$$,esc,fmt,store,toast,openModal,closeModal,busy,API,D,AM,TYPES,INS,SEM,LIVE,PAY,openAuth,openAccount,saveProfile,get me(){return me},ldt,dfmt,pad,whenTxt,showTicket,priceFor,availTxt,closedReason,wkArr,DAYS,STATUS,effStatus,telOk,plateOk,mailOk,e164,searchURL};
  const panel=()=>window.PKPanel?window.PKPanel(window.PK):null;
  ({home:pageHome,ara:pageAra,rezervasyonlar:pageRez,kirala:pageKirala,panel}[page]||(()=>{}))();
})();
})();
