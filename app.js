const $ = s => document.querySelector(s);
const norm = s => (s||"").replace(/[إأآا]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/\s+/g," ").trim();
const fmt = n => n==null ? "—" : Math.round(n).toLocaleString("en-US");
let ALL = [], map, layer;

const ADV = {"وسيط":["broker","⚠️ وسيط"],"مالك":["owner","✓ مالك مباشر"],"مطور":["dev","🏗️ مطور"],"غير معروف":["unk","؟ المعلن غير محدد"]};
const fields = ["q","city","type","rooms","minP","maxP","adv","src","sort","drops"];

// يحفظ آخر بحث
function save(){ const o={}; fields.forEach(f=>{const e=$("#"+f);o[f]=e.type==="checkbox"?e.checked:e.value}); localStorage.f=JSON.stringify(o); }
function load(){ try{const o=JSON.parse(localStorage.f||"{}"); fields.forEach(f=>{if(o[f]!=null){const e=$("#"+f); e.type==="checkbox"?e.checked=o[f]:e.value=o[f]}})}catch{} }

function dropped(x){ const h=x.price_history||[]; return h.length>1 && h[h.length-1].price < h[0].price; }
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
  return `<article class="card">
    <div class="top"><div class="price">${fmt(x.price)} ﷼</div>${x.area?`<div class="ppm">${fmt(x.price/x.area)} ﷼/م²</div>`:""}</div>
    <div class="title">${x.title||x.type||"عقار"}</div>
    <div class="specs">📍 ${x.city}${x.district?" · حي "+x.district:""} ${x.rooms?` · 🛏 ${x.rooms} غرف`:""}${x.baths?` · 🚿 ${x.baths}`:""}${x.area?` · 📐 ${fmt(x.area)} م²`:""}</div>
    <div class="badges">
      <span class="b src">المصدر: ${x.source}</span>
      <span class="b ${cls}">${label}</span>
      ${isNew(x)?'<span class="b new">جديد</span>':""}
      ${dropped(x)?`<span class="b drop">نزل ${fmt(h[0].price-h[h.length-1].price)} ﷼</span>`:""}
    </div>
    <div class="who">
      ${x.advertiser?`المعلن: <b>${x.advertiser}</b><br>`:""}
      ${x.developer?`المطور: <b>${x.developer}</b><br>`:""}
      ${x.fal_license?`رخصة فال: ${x.fal_license}<br>`:""}
      ${phone?`الجوال: <b dir="ltr">${x.phone}</b>`:"الجوال: غير ظاهر — افتح الإعلان في الموقع"}
    </div>
    ${x.advertiser_type==="وسيط"?'<div class="warn">تنبيه: هذا العرض من وسيط — غالباً فيه سعي (عمولة) فوق السعر.</div>':""}
    <div class="actions">
      ${phone?`<a class="call" href="tel:${phone}">اتصال</a><a class="wa" href="https://wa.me/${intl}" target="_blank">واتساب</a>`:""}
      <a class="open" href="${x.url}" target="_blank" rel="noopener">فتح في ${x.source.split(" ")[0]}</a>
    </div></article>`;
}

function render(){
  save();
  const L=filtered();
  $("#cnt").textContent=`(${L.length})`;
  $("#list").innerHTML = L.length ? L.slice(0,300).map(card).join("") : '<div class="empty">ما فيه عروض تطابق بحثك</div>';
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
  const m=b.dataset.v==="map";
  $("#list").hidden=m; $("#mapWrap").hidden=!m;
  if(m){ if(!map) initMap(); setTimeout(()=>{map.invalidateSize(); render();},50); }
});
$("#filters").addEventListener("input",render);
$("#filters").addEventListener("submit",e=>e.preventDefault());

fetch("data/listings.json?"+Date.now()).then(r=>r.json()).then(d=>{
  ALL=d.listings||[];
  $("#sampleBanner").hidden=!d.sample;
  $("#meta").textContent=`آخر تحديث: ${new Date(d.updated).toLocaleString("ar-SA",{dateStyle:"medium",timeStyle:"short"})} · ${ALL.length} عرض`;
  [...new Set(ALL.map(x=>x.source))].forEach(s=>$("#src").insertAdjacentHTML("beforeend",`<option>${s}</option>`));
  load(); render();
}).catch(()=>{$("#list").innerHTML='<div class="empty">تعذر تحميل البيانات</div>'});
