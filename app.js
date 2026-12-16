const DEVS=[
 {n:"الموسى للتطوير العقاري",c:"جدة",p:"الفال ريزدنس · الموسى سدن · خليج أصيل",ph:"920008699",wa:"966500654888",u:"https://almousadev.com/"},
 {n:"كيان النهضة العقارية",c:"جدة",p:"شقق وفلل وأدوار في الأجواد والمنار ومخطط التيسير",ph:"0564364261",wa:"966564364261",u:"https://kayanalnhda.sa/"},
 {n:"مكارم الجود",c:"جدة",p:"شقق تمليك قرب كورنيش الحمراء وجامعة الملك عبدالعزيز",ph:"920034053",wa:"",u:"https://mkarmaljod.com/"},
 {n:"المشاريع الأولى",c:"جدة",p:"روزا فيلا وفلل حي البساتين",ph:"920000389",wa:"966920000389",u:"https://almashria.com/"},
 {n:"مُثل للتطوير العقاري",c:"مكة",p:"مثل 1 الرصيفة · مثل 2 الصفوة · مثل 3 الفيحاء",ph:"920032680",wa:"966920032680",u:"https://muthl.sa/"},
 {n:"دارا للتطوير العقاري",c:"مكة",p:"دارا برايم — شقق على الخارطة",ph:"8003011117",wa:"966125301118",u:"https://daraa.sa/"},
 {n:"سين العقارية",c:"جدة",p:"سين النزهة · زهرة النعيم · سين هايتك · سين ليفان · ماريس",ph:"920031004",wa:"966500157222",u:"https://seen.re/"},
 {n:"شركة أيان العقارية",c:"جدة",p:"أيان رزيدينس — شقق فاخرة في جدة",ph:"920014083",wa:"",u:"https://ayanre.com/"},
 {n:"سهم العقارية",c:"جدة",p:"شقق تمليك في جدة",ph:"0532288223",wa:"966532288223",u:"https://sahmalaqaria.com/"},
 {n:"منازل شامخة للتطوير العقاري",c:"مكة",p:"مشروع مسار · مشروع الأمير (الرصيفة) · مشروع الدرة",ph:"0540540255",wa:"966540540255",u:"https://shamekh200.com/"}
];
const PLATFORMS=[["عقار","sa.aqar.fm"],["حراج","haraj.com.sa"],["بيوت","bayut.sa"],["وصلت","wasalt.sa"],["سكني","sakani.sa"],["مكتمل","muktamel.com"],["امتلاك","imtilak.sa"],["ديل","dealapp.sa"]];
function otherSearch(){
  const t=$("#type").value||"عقار", d=$("#q").value.trim(), c=$("#city").value||"جدة", r=$("#rooms").value;
  const q=`${t} للبيع ${d?("حي "+d+" "):""}${c}${r?(" "+r+" غرف"):""}`;
  return `<div class="others"><div class="ot">ابحث عن «${esc(q)}» في المنصات الثانية:</div><div class="chips">${PLATFORMS.map(([n,h])=>
    `<a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent("site:"+h+" "+q)}">${n}</a>`).join("")}</div></div>`;
}
const $ = s => document.querySelector(s);
const norm = s => (s||"").replace(/[إأآا]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/\s+/g," ").trim();
const fmt = n => n==null ? "—" : Math.round(n).toLocaleString("en-US");
let ALL = [], map, layer, ADVF = "", VIEW = "list";

const ADV = {"وسيط":["broker","⚠️ وسيط"],"مالك":["owner","✓ مالك مباشر"],"مطور":["dev","🏗️ مطور"],"غير معروف":["unk","؟ المعلن غير محدد"]};
const fields = ["q","city","type","rooms","minP","maxP","adv","src","sort","drops"];

// يحفظ آخر بحث
function save(){ const o={}; fields.forEach(f=>{const e=$("#"+f);o[f]=e.type==="checkbox"?e.checked:e.value}); localStorage.f=JSON.stringify(o); }
function load(){ try{const o=JSON.parse(localStorage.f||"{}"); fields.forEach(f=>{if(o[f]!=null){const e=$("#"+f); e.type==="checkbox"?e.checked=o[f]:e.value=o[f]}})}catch{} }

function dropped(x){ const h=x.price_history||[]; return h.length>1 && h[h.length-1].price < h[0].price; }
function age(x){if(!x.posted)return"";const d=Math.floor((Date.now()-new Date(x.posted))/864e5);return ` · 🕒 ${d<1?"اليوم":d<30?"قبل "+d+" يوم":d<365?"قبل "+Math.round(d/30)+" شهر":"قبل سنة+"}`}
function isNew(x){ return x.first_seen && (Date.now()-new Date(x.first_seen))/864e5 < 2; }

function filtered(){
  const q=norm($("#q").value), c=$("#city").value, t=$("#type").value, r=+$("#rooms").value,
        mn=+$("#minP").value||0, mx=+$("#maxP").value||Infinity, a=$("#adv").value, s=$("#src").value;
  let L = ALL.filter(x =>
    (!q || norm(x.district).includes(q) || norm(x.title).includes(q)) &&
    (!c || x.city===c) &&
    (!t || norm(x.type).includes(norm(t)) || norm(x.title).includes(norm(t))) &&
    (!r || (r===6 ? x.rooms>=6 : x.rooms===r)) &&
    x.price>=mn && x.price<=mx &&
    (!a || (a==="!وسيط" ? x.advertiser_type!=="وسيط" : x.advertiser_type===a)) &&
    (!s || x.source===s) &&
    (!ADVF || x.advertiser===ADVF) &&
    (!+($("#minA")?.value) || x.area>=+$("#minA").value) &&
    (!+($("#maxA")?.value) || x.area<=+$("#maxA").value) &&
    (VIEW!=="fav" || ST.fav[x.id]) &&
    (!$("#drops").checked || dropped(x)));
  const k=$("#sort").value, ppm=x=>x.area?x.price/x.area:Infinity;
  L.sort(k==="pa"?(a,b)=>a.price-b.price : k==="pd"?(a,b)=>b.price-a.price : k==="ppm"?(a,b)=>ppm(a)-ppm(b)
        : (a,b)=>(b.first_seen||"").localeCompare(a.first_seen||""));
  return L;
}

function card(x){
  const [cls,label]=ADV[x.advertiser_type]||ADV["غير معروف"];
  const phone=(x.phone||"").replace(/\D/g,""), intl=phone.replace(/^0/,"966");
  const h=x.price_history||[];
  return `<article class="card" data-id="${x.id}">
    <div class="top"><div class="price">${fmt(x.price)} ﷼</div>${x.area?`<div class="ppm">${fmt(x.price/x.area)} ﷼/م²</div>`:""}</div>
    <div class="title">${x.title||x.type||"عقار"}</div>
    <div class="specs">📍 ${x.city}${x.district?" · حي "+x.district:""} ${x.rooms?` · 🛏 ${x.rooms} غرف`:""}${x.baths?` · 🚿 ${x.baths}`:""}${x.area?` · 📐 ${fmt(x.area)} م²`:""}${age(x)}</div>
    <div class="badges">
      <span class="b src">المصدر: ${x.source}</span>
      <span class="b ${cls}">${label}</span>
      ${isNew(x)?'<span class="b new">جديد</span>':""}
      ${dropped(x)?`<span class="b drop">نزل ${fmt(h[0].price-h[h.length-1].price)} ﷼</span>`:""}
      ${distBadge(x)}${statusBadge(x)}
    </div>
    <div class="who">
      ${x.advertiser?`المعلن: <b>${x.advertiser}</b><br>`:""}
      ${x.developer?`المطور: <b>${x.developer}</b><br>`:""}
      ${x.fal_license?`رخصة فال: ${x.fal_license}<br>`:""}
      ${phone?`الجوال: <b dir="ltr">${x.phone}</b>`:"الجوال: غير ظاهر — افتح الإعلان في الموقع"}
    </div>
    ${x.advertiser_type==="وسيط"?'<div class="warn">تنبيه: هذا العرض من وسيط — غالباً فيه سعي (عمولة) فوق السعر.</div>':""}
    ${toolsHTML(x)}
    <div class="actions">
      ${phone?`<a class="call" href="tel:${phone}">اتصال</a><a class="wa" href="https://wa.me/${intl}" target="_blank">واتساب</a>`:""}
      <a class="open" href="${x.url}" target="_blank" rel="noopener">فتح في ${x.source.split(" ")[0]}</a>
    </div></article>`;
}

function render(){
  save();
  const L=filtered();
  $("#cnt").textContent=`(${L.length})`;
  $("#list").innerHTML = otherSearch() + (L.length ? L.slice(0,300).map(card).join("") : '<div class="empty">ما فيه عروض تطابق بحثك في ديل — جرب المنصات فوق</div>');
  if(map){
    layer.clearLayers();
    const pts=[];
    L.filter(x=>x.lat&&x.lng).forEach(x=>{
      const col={"وسيط":"#dc2626","مالك":"#16a34a","مطور":"#2563eb"}[x.advertiser_type]||"#6b7280";
      window.L.circleMarker([x.lat,x.lng],{radius:9,color:"#fff",weight:2,fillColor:col,fillOpacity:.95})
        .bindPopup(card(x),{maxWidth:300}).addTo(layer);
      pts.push([x.lat,x.lng]);
    });
    if(pts.length) map.fitBounds(pts,{padding:[30,30],maxZoom:15});
  }
}

function initMap(){
  map = L.map("map").setView([21.5,39.5],9);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(map);
  layer = L.layerGroup().addTo(map);
}

document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".tabs button").forEach(x=>x.classList.toggle("on",x===b));
  const v=b.dataset.v, m=v==="map";
  $("#list").hidden=v!=="list"; $("#mapWrap").hidden=!m; $("#dir").hidden=v!=="dir";
  if(v==="dir") renderDir(); else if(v==="list") render();
  if(m){ if(!map) initMap(); setTimeout(()=>{map.invalidateSize(); render();},50); }
});
$("#filters").addEventListener("input",()=>{ADVF="";render();renderDir()});
$("#filters").addEventListener("submit",e=>e.preventDefault());

fetch("data/listings.json?"+Date.now()).then(r=>r.json()).then(d=>{
  ALL=d.listings||[];
  $("#sampleBanner").hidden=!d.sample;
  $("#meta").textContent=`آخر تحديث: ${new Date(d.updated).toLocaleString("ar-SA",{dateStyle:"medium",timeStyle:"short"})} · ${ALL.length} عرض`;
  [...new Set(ALL.map(x=>x.source))].forEach(s=>$("#src").insertAdjacentHTML("beforeend",`<option>${s}</option>`));
  load(); buildAvg(); refresh(); renderDir();
}).catch(()=>{$("#list").innerHTML='<div class="empty">تعذر تحميل البيانات</div>'});

// ---------- دليل التواصل ----------
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function contactBtns(ph,wa){
  const p=(ph||"").replace(/\D/g,""), w=(wa||"").replace(/\D/g,"")||(p.startsWith("05")?"966"+p.slice(1):"");
  return `<div class="actions">${p?`<a class="call" href="tel:${p}">اتصال ${esc(ph)}</a>`:""}${w?`<a class="wa" href="https://wa.me/${w}" target="_blank">واتساب</a>`:""}</div>`;
}
function renderDir(){
  const c=$("#city").value;
  const d=DEVS.filter(x=>!c||x.c===c).map(x=>`<article class="card"><div class="title">${esc(x.n)}</div>
    <div class="specs">📍 ${x.c} · ${esc(x.p)}</div><div class="badges"><span class="b dev">🏗️ مطور</span></div>
    ${contactBtns(x.ph,x.wa)}<div class="actions"><a class="open" href="${x.u}" target="_blank" rel="noopener">موقع المطور</a></div></article>`).join("");
  const m={};
  ALL.filter(x=>x.advertiser&&(!c||x.city===c)).forEach(x=>{const k=x.advertiser.trim();(m[k]??={n:k,t:x.advertiser_type,cnt:0,ph:"",cities:new Set(),src:x.source});m[k].cnt++;m[k].cities.add(x.city);if(x.phone&&!m[k].ph)m[k].ph=x.phone});
  const b=Object.values(m).sort((a,b)=>(!!b.ph-!!a.ph)||b.cnt-a.cnt).map(x=>{const [cls,label]=ADV[x.t]||ADV["غير معروف"];
    return `<article class="card"><div class="top"><div class="title">${esc(x.n)}</div><div class="ppm">${x.cnt} عرض</div></div>
    <div class="badges"><span class="b ${cls}">${label}</span><span class="b src">${esc(x.src)}</span><span class="b">${[...x.cities].join(" · ")}</span></div>
    ${x.ph?contactBtns(x.ph):'<div class="who">الرقم غير منشور — افتح أحد عروضه في الموقع وتواصل من هناك</div>'}
    <div class="actions"><a class="open" href="#" data-adv="${esc(x.n)}">عرض عروضه</a></div></article>`}).join("");
  $("#dir").innerHTML=`<h2 class="sec">المطورين (${DEVS.filter(x=>!c||x.c===c).length})</h2><p class="note">الأرقام مأخوذة من مواقع المطورين الرسمية.</p>${d}
    <h2 class="sec">المعلنين والوسطاء (${Object.keys(m).length})</h2>${b||'<div class="empty">تظهر بعد أول تحديث للعروض</div>'}`;
}
document.addEventListener("click",e=>{const a=e.target.closest("[data-adv]");if(!a)return;e.preventDefault();
  $("#q").value="";["type","rooms","adv","src"].forEach(i=>$("#"+i).value="");ADVF=a.dataset.adv;
  document.querySelector('.tabs button[data-v=list]').click();});


// ================= أدوات =================
const ST=(()=>{try{return JSON.parse(localStorage.tools||"{}")}catch{return {}}})();
ST.fav??={}; ST.note??={}; ST.status??={}; ST.cmp??=[]; ST.fin??={down:30,rate:5.5,years:25};
const saveST=()=>{try{localStorage.tools=JSON.stringify(ST)}catch{}};
const STATUSES=["","تواصلت","ما رد","موعد زيارة","زرته","مهتم جداً","مستبعد"];
const BYID=id=>ALL.find(x=>x.id===id);

// متوسط سعر المتر لكل حي
let DAVG={};
function buildAvg(){DAVG={};const g={};ALL.forEach(x=>{if(!x.area||x.area<30||!x.district)return;const k=x.city+"|"+x.district+"|"+(x.type||"");(g[k]??=[]).push(x.price/x.area)});
  for(const k in g){const a=g[k].sort((p,q)=>p-q);if(a.length>=3)DAVG[k]={m:a[a.length>>1],n:a.length}}}
function distBadge(x){const d=DAVG[x.city+"|"+x.district+"|"+(x.type||"")];if(!d||!x.area)return"";
  const p=Math.round((x.price/x.area/d.m-1)*100);if(Math.abs(p)<5)return'<span class="b">سعره قريب من متوسط الحي</span>';
  return p<0?`<span class="b cheap">أرخص من متوسط الحي ${-p}%</span>`:`<span class="b pricey">أغلى من متوسط الحي ${p}%</span>`}
function statusBadge(x){const s=ST.status[x.id];return s?`<span class="b st">📌 ${s}</span>`:""}

function cost(x){const comm=x.advertiser_type==="وسيط"?x.price*0.025:0, tax=x.price*0.05;return {comm,tax,total:x.price+comm+tax}}
function loan(P,down,rate,years){const L=P*(1-down/100),r=rate/100/12,n=years*12;return {L,m:r?L*r/(1-(1+r)**-n):L/n,dp:P*down/100}}

function toolsHTML(x){
  const c=cost(x), f=ST.fin, ln=loan(c.total,f.down,f.rate,f.years);
  const txt=encodeURIComponent(`${x.title||"عقار"} — ${fmt(x.price)} ريال\n${x.city}${x.district?" · حي "+x.district:""}${x.rooms?" · "+x.rooms+" غرف":""}${x.area?" · "+fmt(x.area)+" م²":""}\n${x.url}`);
  return `<div class="tools">
    <button class="tb ${ST.fav[x.id]?"on":""}" data-act="fav">${ST.fav[x.id]?"★ محفوظ":"☆ حفظ"}</button>
    <button class="tb ${ST.cmp.includes(x.id)?"on":""}" data-act="cmp">⚖️ قارن</button>
    <button class="tb" data-act="more">💰 التكلفة والتمويل</button>
    <a class="tb" href="https://wa.me/?text=${txt}" target="_blank">📤 مشاركة</a>
  </div>
  <div class="more" hidden>
    <table class="ct"><tr><td>السعر</td><td>${fmt(x.price)} ﷼</td></tr>
    ${c.comm?`<tr><td>السعي 2.5% (وسيط)</td><td>${fmt(c.comm)} ﷼</td></tr>`:""}
    <tr><td>ضريبة التصرفات العقارية 5%</td><td>${fmt(c.tax)} ﷼</td></tr>
    <tr class="tot"><td>التكلفة الكاملة تقريباً</td><td>${fmt(c.total)} ﷼</td></tr></table>
    <div class="fin">
      <label>الدفعة الأولى %<input type="number" data-fin="down" value="${f.down}"></label>
      <label>نسبة الربح السنوية %<input type="number" step="0.1" data-fin="rate" value="${f.rate}"></label>
      <label>المدة بالسنين<input type="number" data-fin="years" value="${f.years}"></label>
    </div>
    <div class="finr">الدفعة الأولى <b>${fmt(ln.dp)} ﷼</b> · التمويل <b>${fmt(ln.L)} ﷼</b><br>القسط الشهري تقريباً <b class="big">${fmt(ln.m)} ﷼</b></div>
    <p class="small">أرقام تقديرية. الضريبة قد لا تنطبق على المسكن الأول المدعوم؛ تأكد من البنك ومن وزارة الإسكان.</p>
  </div>
  <div class="noteRow">
    <select data-act="status">${STATUSES.map(s=>`<option ${ST.status[x.id]===s?"selected":""} value="${s}">${s||"حالة المتابعة…"}</option>`).join("")}</select>
    <input data-act="note" placeholder="📝 ملاحظتك على العرض" value="${esc(ST.note[x.id]||"")}">
  </div>`;
}

// تفاعل الأزرار
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-act]");if(!b||b.tagName==="SELECT"||b.tagName==="INPUT")return;
  const cardEl=b.closest("[data-id]");const id=cardEl?.dataset.id;const a=b.dataset.act;
  if(a==="fav"){ST.fav[id]?delete ST.fav[id]:ST.fav[id]=1;saveST();refresh()}
  else if(a==="cmp"){const i=ST.cmp.indexOf(id);if(i>=0)ST.cmp.splice(i,1);else{if(ST.cmp.length>=3)ST.cmp.shift();ST.cmp.push(id)}saveST();refresh()}
  else if(a==="more"){const m=cardEl.querySelector(".more");m.hidden=!m.hidden}
  else if(a==="cmpclear"){ST.cmp=[];saveST();refresh()}
  else if(a==="cmpshow"){showCompare()}
  else if(a==="close"){$("#modal").hidden=true}
});
document.addEventListener("change",e=>{
  const t=e.target, id=t.closest("[data-id]")?.dataset.id;
  if(t.dataset.act==="status"){t.value?ST.status[id]=t.value:delete ST.status[id];saveST();refresh()}
  if(t.dataset.act==="note"){t.value.trim()?ST.note[id]=t.value.trim():delete ST.note[id];saveST()}
  if(t.dataset.fin){ST.fin[t.dataset.fin]=+t.value||0;saveST();const c=t.closest("[data-id]");const open=true;refresh();
    const n=document.querySelector(`[data-id="${id}"] .more`);if(n&&open)n.hidden=false}
});
document.addEventListener("input",e=>{if(e.target.dataset.act==="note"||e.target.dataset.fin)e.stopPropagation()},true);

function cmpBar(){const n=ST.cmp.length;$("#cmpbar").hidden=!n;
  $("#cmpbar").innerHTML=`<span>⚖️ ${n} للمقارنة</span><button data-act="cmpshow">قارن الحين</button><button data-act="cmpclear" class="ghost">مسح</button>`}
function showCompare(){
  const xs=ST.cmp.map(BYID).filter(Boolean);if(!xs.length)return;
  const rows=[["السعر",x=>fmt(x.price)+" ﷼"],["التكلفة الكاملة",x=>fmt(cost(x).total)+" ﷼"],["القسط الشهري",x=>fmt(loan(cost(x).total,ST.fin.down,ST.fin.rate,ST.fin.years).m)+" ﷼"],
    ["الحي",x=>esc(x.district||"—")],["المدينة",x=>x.city],["النوع",x=>esc(x.type||"—")],["الغرف",x=>x.rooms??"—"],["المساحة",x=>x.area?fmt(x.area)+" م²":"—"],
    ["سعر المتر",x=>x.area?fmt(x.price/x.area)+" ﷼":"—"],["مقارنة بالحي",x=>distBadge(x)||"—"],["المعلن",x=>esc(x.advertiser||"—")+"<br>"+(ADV[x.advertiser_type]||ADV["غير معروف"])[1]],
    ["الجوال",x=>x.phone?`<a href="tel:${x.phone}">${x.phone}</a>`:"—"],["حالتك",x=>ST.status[x.id]||"—"],["ملاحظتك",x=>esc(ST.note[x.id]||"—")],["الإعلان",x=>`<a href="${x.url}" target="_blank">فتح</a>`]];
  $("#modalBody").innerHTML=`<h2>مقارنة العروض</h2><div class="scroll"><table class="cmp"><tr><th></th>${xs.map((x,i)=>`<th>عرض ${i+1}</th>`).join("")}</tr>
    ${rows.map(([k,f])=>`<tr><td>${k}</td>${xs.map(x=>`<td>${f(x)}</td>`).join("")}</tr>`).join("")}</table></div>`;
  $("#modal").hidden=false;
}
function refresh(){buildAvg();render();cmpBar();const fb=document.querySelector('[data-v=fav]');if(fb)fb.textContent=`⭐ المفضلة (${Object.keys(ST.fav).length})`}

// عناصر إضافية تنضاف للصفحة
(function inject(){
  const r=document.createElement("div");r.className="row2b";
  r.innerHTML='<input id="minA" type="number" inputmode="numeric" placeholder="أقل مساحة م²"><input id="maxA" type="number" inputmode="numeric" placeholder="أعلى مساحة م²">';
  $("#filters .row2")?.before(r);
  const tabs=document.querySelector(".tabs");const fb=document.createElement("button");fb.dataset.v="fav";fb.textContent="⭐ المفضلة";
  tabs.insertBefore(fb,tabs.querySelector('[data-v=dir]'));
  fb.onclick=()=>{VIEW="fav";document.querySelectorAll(".tabs button").forEach(x=>x.classList.toggle("on",x===fb));$("#list").hidden=false;$("#mapWrap").hidden=true;$("#dir").hidden=true;render()};
  document.querySelectorAll('.tabs button:not([data-v=fav])').forEach(b=>b.addEventListener("click",()=>{VIEW="list"},true));
  document.body.insertAdjacentHTML("beforeend",'<div id="cmpbar" hidden></div><div id="modal" hidden><div class="mbox"><button class="x" data-act="close">✕</button><div id="modalBody"></div></div></div>');
})();
const _load=load;
setTimeout(()=>{if(ALL.length)refresh()},0);

// ===== أداة "طلب عميل" + "أسعار الأحياء" =====
const med=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
ST.clients??=[];
function cliForm(c={}){
  const cities=[...new Set(ALL.map(x=>x.city))],types=[...new Set(ALL.map(x=>x.type).filter(Boolean))];
  const dl=[...new Set(ALL.map(x=>x.district).filter(Boolean))].sort();
  $("#modalBody").innerHTML=`<h2>👤 طلب عميل</h2>
  <div class="cf"><input id="cName" placeholder="اسم العميل" value="${esc(c.name||"")}"><input id="cPhone" type="tel" placeholder="جوال العميل 05..." value="${esc(c.phone||"")}">
  <select id="cCity"><option value="">كل المدن</option>${cities.map(x=>`<option ${c.city===x?"selected":""}>${x}</option>`).join("")}</select>
  <input id="cDist" list="dlD" placeholder="الحي (اتركه فاضي = الكل)" value="${esc(c.dist||"")}"><datalist id="dlD">${dl.map(d=>`<option value="${esc(d)}">`).join("")}</datalist>
  <select id="cType"><option value="">أي نوع</option>${types.map(x=>`<option ${c.type===x?"selected":""}>${x}</option>`).join("")}</select>
  <select id="cRooms"><option value="">أي عدد غرف</option>${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${+c.rooms===n?"selected":""}>${n}${n===6?"+":""} غرف</option>`).join("")}</select>
  <input id="cMin" type="number" inputmode="numeric" placeholder="الميزانية من" value="${c.min||""}"><input id="cMax" type="number" inputmode="numeric" placeholder="الميزانية إلى" value="${c.max||""}">
  <input id="cArea" type="number" inputmode="numeric" placeholder="أقل مساحة م²" value="${c.area||""}"></div>
  <button class="go wide" data-act="cfind">🔍 دوّر له</button><div id="cRes"></div>
  ${ST.clients.length?`<h3>عملاء محفوظين</h3>${ST.clients.map((k,i)=>`<div class="cli"><b>${esc(k.name||"بدون اسم")}</b> <small>${esc([k.dist,k.type,k.rooms&&k.rooms+" غرف",k.max&&"≤"+fmt(k.max)].filter(Boolean).join(" · "))}</small><span><button class="tb" data-act="copen" data-i="${i}">فتح</button><button class="tb" data-act="cdel" data-i="${i}">🗑</button></span></div>`).join("")}`:""}`;
  $("#modal").hidden=false;
}
let CRES=[];
function cliRead(){const v=id=>$("#"+id).value.trim();return {name:v("cName"),phone:v("cPhone"),city:v("cCity"),dist:v("cDist"),type:v("cType"),rooms:v("cRooms"),min:+v("cMin")||0,max:+v("cMax")||0,area:+v("cArea")||0}}
function cliFind(){
  const c=cliRead(),d=norm(c.dist);
  const base=ALL.filter(x=>(!c.city||x.city===c.city)&&(!d||norm(x.district).includes(d))&&(!c.type||x.type===c.type));
  CRES=base.filter(x=>(!+c.rooms||(+c.rooms===6?x.rooms>=6:x.rooms===+c.rooms))&&x.price>=c.min&&(!c.max||x.price<=c.max)&&(!c.area||x.area>=c.area))
    .sort((a,b)=>(a.area?a.price/a.area:1e9)-(b.area?b.price/b.area:1e9));
  const pp=base.filter(x=>x.area>=30).map(x=>x.price/x.area),pr=base.map(x=>x.price);
  const near=!CRES.length&&c.max?base.filter(x=>x.price<=c.max*1.15&&x.price>c.max).length:0;
  $("#cRes").innerHTML=`<div class="mkt"><div><small>عروض بالمنطقة</small><b>${base.length}</b></div><div><small>متوسط سعر المتر</small><b>${fmt(med(pp))}</b></div><div><small>أرخص</small><b>${fmt(pr.length?Math.min(...pr):null)}</b></div><div><small>متوسط السعر</small><b>${fmt(med(pr))}</b></div></div>
  <p><b>${CRES.length}</b> عرض يطابق الطلب (مرتبة من الأرخص بالمتر)${near?` — وفيه ${near} عرض لو زاد ميزانيته 15%`:""}</p>
  ${CRES.length?`<label class="all"><input type="checkbox" id="cAll" checked> تحديد الكل</label>`:""}
  ${CRES.slice(0,40).map(x=>{const p=x.area?x.price/x.area:null,m=med(pp);return `<label class="cr"><input type="checkbox" class="cpick" value="${x.id}" checked>
   <span><b>${esc(x.type||"")} ${esc(x.district||"")}</b> — ${fmt(x.price)} ر.س<br><small>${x.rooms?x.rooms+" غرف · ":""}${x.area?fmt(x.area)+" م² · ":""}${p?fmt(p)+" ر.س/م²":""}${p&&m?(p<m?" 🟢 أقل من السوق":" 🔴 أعلى من السوق"):""} · ${esc(x.advertiser_type||"")}${x.phone?" · "+esc(x.phone):""}</small></span><a href="${esc(x.url)}" target="_blank">↗</a></label>`}).join("")}
  ${CRES.length?`<div class="cact"><button class="go" data-act="csend">📲 أرسلها للعميل واتساب</button><button class="tb" data-act="ccopy">📋 نسخ</button><button class="tb" data-act="csave">💾 حفظ العميل</button></div>`:`<button class="tb" data-act="csave">💾 حفظ العميل</button>`}`;
}
function cliMsg(){const ids=[...document.querySelectorAll(".cpick:checked")].map(e=>e.value),c=cliRead();
  return `السلام عليكم${c.name?" "+c.name:""} 👋\nهذي عروض تناسب طلبك:\n\n`+ids.map(BYID).filter(Boolean).map((x,i)=>`${i+1}) ${x.type||""} ${x.district||""} - ${x.city}\n💰 ${fmt(x.price)} ريال${x.area?` | ${fmt(x.area)} م² | ${fmt(x.price/x.area)} ر/م²`:""}${x.rooms?` | ${x.rooms} غرف`:""}\n${x.url}`).join("\n\n")+"\n\nأي عرض يعجبك أرتب لك زيارة 🌹"}
function marketTable(){
  const g={};ALL.forEach(x=>{if(!x.district)return;const k=x.city+"|"+x.district;(g[k]??={c:x.city,d:x.district,n:0,pp:[],pr:[]});g[k].n++;g[k].pr.push(x.price);if(x.area>=30)g[k].pp.push(x.price/x.area)});
  const rows=Object.values(g).filter(r=>r.n>=2).map(r=>({...r,m:med(r.pp),p:med(r.pr)})).sort((a,b)=>(a.m??1e9)-(b.m??1e9));
  $("#modalBody").innerHTML=`<h2>📊 أسعار الأحياء</h2><p class="note">متوسط (وسيط) أسعار العروض المعروضة حالياً — اضغط الحي تشوف عروضه</p><input id="mkF" placeholder="فلتر باسم الحي..."><div class="scroll"><table class="cmp mk"><tr><th>الحي</th><th>عروض</th><th>ر.س/م²</th><th>متوسط السعر</th></tr>
  ${rows.map(r=>`<tr data-act="mkgo" data-d="${esc(r.d)}" data-c="${esc(r.c)}"><td>${esc(r.d)} <small>${esc(r.c)}</small></td><td>${r.n}</td><td>${fmt(r.m)}</td><td>${fmt(r.p)}</td></tr>`).join("")}</table></div>`;
  $("#modal").hidden=false;
}
document.addEventListener("click",e=>{const t=e.target.closest("[data-act]");if(!t)return;const a=t.dataset.act;
  if(a==="client")cliForm();else if(a==="market")marketTable();
  else if(a==="cfind")cliFind();
  else if(a==="csend"){const ph=(cliRead().phone||"").replace(/\D/g,"").replace(/^0/,"966");window.open(`https://wa.me/${ph}?text=${encodeURIComponent(cliMsg())}`)}
  else if(a==="ccopy"){navigator.clipboard?.writeText(cliMsg());t.textContent="✓ انتسخ"}
  else if(a==="csave"){const c=cliRead();const i=ST.clients.findIndex(k=>k.name&&k.name===c.name);i>=0?ST.clients[i]=c:ST.clients.unshift(c);saveST();cliForm(c);cliFind()}
  else if(a==="copen"){const c=ST.clients[+t.dataset.i];cliForm(c);cliFind()}
  else if(a==="cdel"){ST.clients.splice(+t.dataset.i,1);saveST();cliForm()}
  else if(a==="mkgo"){$("#modal").hidden=true;$("#q").value=t.dataset.d;$("#city").value=t.dataset.c;document.querySelector("#filters").requestSubmit?.()||refresh()}
});
document.addEventListener("change",e=>{if(e.target.id==="cAll")document.querySelectorAll(".cpick").forEach(c=>c.checked=e.target.checked)});
document.addEventListener("input",e=>{if(e.target.id==="mkF"){const q=norm(e.target.value);document.querySelectorAll(".mk tr[data-d]").forEach(r=>r.hidden=q&&!norm(r.dataset.d).includes(q))}if(e.target.closest("#modal"))e.stopPropagation()},true);
(function(){const b=document.createElement("div");b.className="qbar";b.innerHTML='<button class="go" data-act="client">👤 طلب عميل</button><button class="tb" data-act="market">📊 أسعار الأحياء</button>';document.querySelector(".tabs").before(b)})();

// ===== مشاريع المطورين (من مواقعهم الرسمية) =====
let PROJ=[];
fetch("data/projects.json?"+Date.now()).then(r=>r.json()).then(d=>{PROJ=d.projects||[];const b=document.querySelector('[data-v=proj]');if(b)b.textContent=`🏗️ المشاريع (${PROJ.length})`}).catch(()=>{});
function renderProj(){
  const q=norm($("#pq").value),c=$("#city").value,s=$("#pst").value,dv=$("#pdev").value;
  const L=PROJ.filter(p=>(!c||p.city===c)&&(!dv||p.dev===dv)&&(!s||(p.status||"").includes(s))&&(!q||norm(p.title+" "+p.district+" "+p.dev+" "+p.type).includes(q)));
  $("#projList").innerHTML=`<p class="note">${L.length} مشروع — البيانات من مواقع المطورين الرسمية، تأكد من التوفر والسعر بالاتصال</p>`+L.map(p=>{
    const mapU=p.lat?`https://maps.google.com/?q=${p.lat},${p.lng}`:p.map||`https://maps.google.com/?q=${encodeURIComponent(p.title+" "+(p.district||"")+" "+p.city)}`;
    const msg=encodeURIComponent(`السلام عليكم، أستفسر عن مشروع ${p.title} — الوحدات المتوفرة والأسعار`);
    return `<div class="card pj">${p.img?`<img loading="lazy" src="${esc(p.img)}" alt="">`:""}<div class="pjb">
    <h3>${esc(p.title)}</h3><div class="badges"><span class="b dev">🏗️ ${esc(p.dev)}</span>${p.status?`<span class="b st">${esc(p.status)}</span>`:""}${p.type?`<span class="b">${esc(p.type)}</span>`:""}</div>
    <div class="meta">📍 ${esc(p.city)}${p.district?" · حي "+esc(p.district):""}${p.price_from?` · يبدأ من <b>${fmt(p.price_from)}</b> ر.س`:""}</div>
    ${p.desc?`<p class="pd">${esc(p.desc)}</p>`:""}
    <div class="tools"><a class="tb" href="tel:${esc(p.phone)}">📞 اتصال</a>${p.wa?`<a class="tb" target="_blank" href="https://wa.me/${esc(p.wa)}?text=${msg}">💬 واتساب</a>`:""}<a class="tb" target="_blank" href="${esc(mapU)}">🗺️ الموقع</a><a class="tb" target="_blank" href="${esc(p.url)}">🔗 صفحة المشروع</a></div></div></div>`}).join("");
}
(function(){
  const tabs=document.querySelector(".tabs"),b=document.createElement("button");b.dataset.v="proj";b.textContent="🏗️ المشاريع";tabs.insertBefore(b,tabs.querySelector('[data-v=dir]'));
  const sec=document.createElement("section");sec.id="proj";sec.hidden=true;
  sec.innerHTML=`<div class="pf"><input id="pq" placeholder="ابحث: حي، مطور، فلل، شقق..."><select id="pdev"><option value="">كل المطورين</option></select><select id="pst"><option value="">كل الحالات</option><option>جاهز</option><option>على الخارطة</option><option>قيد الإنشاء</option><option>مباع</option></select></div><div id="projList"></div>`;
  $("#dir").after(sec);
  document.querySelectorAll(".tabs button").forEach(x=>x.addEventListener("click",()=>{const on=x===b;sec.hidden=!on;if(on){document.querySelectorAll(".tabs button").forEach(y=>y.classList.toggle("on",y===b));["#list","#mapWrap","#dir"].forEach(s=>$(s).hidden=true);
    const sel=$("#pdev");if(sel.options.length<2)[...new Set(PROJ.map(p=>p.dev))].forEach(d=>sel.add(new Option(d,d)));renderProj()}}));
  sec.addEventListener("input",e=>{e.stopPropagation();renderProj()});sec.addEventListener("change",e=>{e.stopPropagation();renderProj()});
})();
