"""
يجمع عروض البيع في جدة ومكة من تطبيق ديل (dealapp.sa) ويحفظها في data/listings.json
يشتغل على GitHub Actions مجاناً — بدون أي توكن.

ديل ينشر صفحاته العامة للبرامج (dealapp.sa/llms.txt) وكل إعلان فيه بيانات منظمة
(schema.org RealEstateListing): السعر، الإحداثيات، رخصة فال، اسم المعلن.
"""
import json, re, time, html, sys, datetime as dt
from pathlib import Path
from urllib.parse import quote
import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "listings.json"
CFG = json.loads((Path(__file__).parent / "sources.json").read_text(encoding="utf-8"))
S = requests.Session()
S.headers.update({"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
                  "Accept-Language": "ar,en;q=0.8"})
DELAY = 2.5

def get(url):
    for attempt in range(4):
        r = S.get(url, timeout=30)
        if r.status_code == 429:  # ديل يطلب نبطئ
            time.sleep(int(r.headers.get("Retry-After", 0) or 0) or 30 * (attempt + 1))
            continue
        r.raise_for_status()
        return r.text
    r.raise_for_status()

def ng_state(h):
    m = re.search(r'<script id="ng-state"[^>]*>(.*?)</script>', h, re.S)
    return json.loads(m.group(1)) if m else {}

def schemas(h):
    return {k: json.loads(v) for k, v in ng_state(h).get("schemaMarkupScripts", {}).items()
            if isinstance(v, str) and v.startswith("{")}

def page_text(h):
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", " | ", t))
    return re.sub(r"(\s*\|\s*)+", " | ", t)

def field(text, label):
    m = re.search(re.escape(label) + r" \| ([^|]+) \|", text)
    return m.group(1).strip() if m else None

def num(s):
    if s is None: return None
    s = str(s).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))
    m = re.search(r"\d[\d,]*\.?\d*", s)
    return float(m.group().replace(",", "")) if m else None

# التحديث السريع (كل ساعة): يوقف أول ما يلقى صفحتين كلها عروض نعرفها، لأن ديل يرتّب الأحدث أول
# التحديث الكامل: مرة باليوم (الساعة 0 UTC) أو لما تشغّله يدوي
import os
QUICK = os.environ.get("FULL") != "1" and dt.datetime.now(dt.timezone.utc).hour != 0

def list_ads(city_slug, known=()):
    ids = []
    stale = 0
    base = f"https://dealapp.sa/ar/{quote('السوق')}/{quote('الاعلانات')}/{quote(city_slug)}/{quote('جميع_العقارات')}/{quote('للبيع')}"
    for p in range(1, CFG.get("max_pages", 80) + 1):
        h = get(base + (f"?page={p}" if p > 1 else ""))
        found = [x for x in dict.fromkeys(re.findall(r"ad-details/(\d+)", h)) if x not in ids]
        if not found:
            if p == 1: print(f"تنبيه: صفحة 1 رجعت بدون إعلانات (الحجم {len(h)} حرف) — غالباً ديل حاجب الطلب مؤقتاً", flush=True)
            break
        ids += found
        if QUICK and known:
            stale = stale + 1 if all(f"deal-{x}" in known for x in found) else 0
            if stale >= 2: break
        time.sleep(DELAY)
    print(f"{city_slug}: {len(ids)} إعلان في {p} صفحة", flush=True)
    return ids

def classify(name, desc):
    """يرجع (النوع، رقم رخصة فال للوساطة إن وُجد). رقم ترخيص الإعلان ما يدل على شي لأنه إلزامي للكل."""
    name, desc = name or "", desc or ""
    blob = name + " " + desc
    fal = None
    m = re.search(r"(?:رخص[هة]\s*)?فال[^0-9]{0,15}(\d{7,12})", desc)
    if m: fal = m.group(1)
    if re.search(r"تطوير|المطور|مطور عقاري|developer", blob, re.I):
        return "مطور", fal
    if re.search(r"من المالك|المالك مباشر|مالك مباشر|بدون وسيط|بدون سعي|لا وسطاء|الوسطاء يمتنعون", blob):
        return "مالك", fal
    if fal or re.search(r"شرك[ةه]|مؤسس[ةه]|مكتب|العقاري|للعقار|عقارات|وسيط|السعي|عمولة\s*\d|\d\s*%\s*سعي", blob):
        return "وسيط", fal
    return "غير معروف", fal

def ad(ad_id, city):
    url = f"https://dealapp.sa/ar/ad-details/{ad_id}"
    h = get(url)
    sc = next((v for k, v in schemas(h).items() if k.startswith("real-estate-listing")), None)
    if not sc: return None
    text = page_text(h)
    item, offer = sc.get("itemOffered", {}), sc.get("offers", {})
    props = {p.get("name"): p.get("value") for p in item.get("additionalProperty", [])}
    seller = offer.get("seller", {}) or {}
    geo = item.get("geo", {}) or {}
    title = next((v["name"] for k, v in schemas(h).items() if k == "breadcrumb-list-schema"
                  for v in v.get("itemListElement", [])[-1:]), sc.get("name"))
    district = None
    m = re.search(r"في (.+?)، ", title or "")
    if m: district = m.group(1)
    price = num(offer.get("price"))
    if not price or price < 10000: return None
    lic = props.get("licenseNumber")
    desc = sc.get("description", "")
    adv_type, fal = classify(seller.get("name"), desc)
    phone = None
    pm = re.search(r"(?<!\d)(05\d{8}|9665\d{8})(?!\d)", desc.replace(" ", ""))
    if pm: phone = pm.group(1)
    return {
        "id": f"deal-{ad_id}", "source": "ديل (Deal)", "source_key": "deal", "city": city,
        "title": title, "type": props.get("propertyType"), "district": district,
        "price": price, "rooms": num(field(text, "عدد الغرف")), "baths": num(field(text, "عدد دورات المياه")),
        "area": num(field(text, "المساحة")),
        "lat": geo.get("latitude"), "lng": geo.get("longitude"),
        "advertiser_type": adv_type,
        "advertiser": seller.get("name"), "developer": seller.get("name") if adv_type == "مطور" else None,
        "fal_license": fal, "ad_license": lic,
        "phone": phone, "url": url, "posted": sc.get("datePosted"),
    }

def main():
    old = {}
    if OUT.exists():
        try:
            prev = json.loads(OUT.read_text(encoding="utf-8"))
            if not prev.get("sample"): old = {x["id"]: x for x in prev.get("listings", [])}
        except Exception: pass
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes")
    found, report = {}, []
    budget = {"left": CFG.get("max_new_per_run", 300)}
    for c in CFG["cities"]:
        n = skipped = 0
        try:
            ids = list_ads(c["slug"], old)
        except Exception as e:
            report.append(f"ديل {c['name']}: خطأ في القائمة {e}"); continue
        for i in ids:
            o = old.get(f"deal-{i}")
            fresh = o and o.get("fetched", "") > (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=3)).isoformat()
            if o and (fresh or budget["left"] <= 0):
                found[o["id"]] = o; n += 1; continue
            if budget["left"] <= 0:
                skipped += 1; continue
            budget["left"] -= 1
            try:
                rec = ad(i, c["name"])
                if rec: rec["fetched"] = now
                if rec: found[rec["id"]] = rec; n += 1
            except Exception as e:
                report.append(f"إعلان {i}: {e}")
            time.sleep(DELAY)
        report.append(f"✓ ديل - {c['name']}: {n} عرض" + (f" (باقي {skipped} تنجاب في التحديث الجاي)" if skipped else ""))
    print("\n".join(report))
    for id_, rec in found.items():
        o = old.get(id_)
        rec["first_seen"] = o["first_seen"] if o else now
        hist = (o or {}).get("price_history", [])
        if not hist or hist[-1]["price"] != rec["price"]:
            hist = hist + [{"date": now[:10], "price": rec["price"]}]
        rec["price_history"] = hist[-10:]
        rec["last_seen"] = now
    # نخلي العروض القديمة اللي ما انشافت هالمرة لمدة 3 أيام
    # إذا ديل ما رجّع ولا عرض (حجب مؤقت)، نخلي كل العروض السابقة بدل ما تنحذف
    blocked = not any(k for k in found)
    if blocked: report.append("⚠️ ديل ما رجّع عروض هالمرة — خلّينا العروض السابقة كما هي")
    for id_, o in old.items():
        if id_ not in found and (blocked or QUICK or o.get("last_seen", "") > (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=3)).isoformat()):
            found[id_] = o
    # نشيل العروض اللي منشورة من أكثر من max_age_days (افتراضي سنة)
    cut = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=CFG.get("max_age_days", 365))).isoformat()[:10]
    old_n = len(found)
    found = {k: v for k, v in found.items() if not v.get("posted") or v["posted"][:10] >= cut}
    if old_n - len(found): report.append(f"شلنا {old_n - len(found)} عرض أقدم من {CFG.get('max_age_days', 365)} يوم")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = {"updated": now, "sample": False, "count": len(found), "report": report,
            "listings": sorted(found.values(), key=lambda x: x.get("first_seen", ""), reverse=True)}
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"حُفظ {len(found)} عرض")

if __name__ == "__main__":
    main()
