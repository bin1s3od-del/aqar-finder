"""
يجمع عروض العقارات للبيع (جدة ومكة) من مواقع العقار ويحفظها في data/listings.json
يشتغل على GitHub Actions مجاناً — ما يستهلك أي توكن من Claude.

الطريقة: أغلب مواقع العقار السعودية مبنية بـ Next.js وتحط بيانات العروض كـ JSON
داخل الصفحة (__NEXT_DATA__ أو ld+json). نقرأ هذا الـ JSON ونطلع منه أي كائن شكله "عرض عقاري".
"""
import json, re, time, hashlib, sys, datetime as dt
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "listings.json"
CFG = json.loads((Path(__file__).parent / "sources.json").read_text(encoding="utf-8"))

HEADERS = {
    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    "Accept-Language": "ar,en;q=0.8",
}

# ---------- أدوات ----------
def get(d, *paths):
    """يرجع أول قيمة موجودة من عدة مسارات مثل 'user.phone'"""
    for p in paths:
        cur = d
        for k in p.split("."):
            if isinstance(cur, dict) and k in cur:
                cur = cur[k]
            else:
                cur = None
                break
        if cur not in (None, "", [], {}):
            return cur
    return None

def num(v):
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, dict):
        v = get(v, "value", "amount", "ar", "en")
    if isinstance(v, str):
        v = v.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))
        m = re.search(r"\d[\d,\.]*", v)
        if m:
            try:
                return float(m.group().replace(",", ""))
            except ValueError:
                return None
    return None

def text(v):
    if isinstance(v, dict):
        v = get(v, "ar", "name_ar", "nameAr", "name", "title", "en")
    return str(v).strip() if v not in (None, "") else None

def norm_ar(s):
    s = s or ""
    s = re.sub("[إأآا]", "ا", s)
    return s.replace("ة", "ه").replace("ى", "ي").strip()

def extract_json_blobs(html):
    blobs = []
    for m in re.finditer(r'<script[^>]*id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S):
        try: blobs.append(json.loads(m.group(1)))
        except Exception: pass
    for m in re.finditer(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', html, re.S):
        try: blobs.append(json.loads(m.group(1)))
        except Exception: pass
    # Next.js app-router: self.__next_f.push([1,"..."])
    for m in re.finditer(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html, re.S):
        try:
            chunk = json.loads('"' + m.group(1) + '"')
            for j in re.finditer(r'(\{"[^{}]*?"price"[\s\S]*?\})(?=,\{"|\]|$)', chunk):
                try: blobs.append(json.loads(j.group(1)))
                except Exception: pass
        except Exception: pass
    return blobs

PRICE_KEYS = ("price", "priceValue", "total_price", "totalPrice", "offers.price", "amount")

def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values(): yield from walk(v)
    elif isinstance(o, list):
        for v in o: yield from walk(v)

def looks_like_listing(d):
    has_price = get(d, *PRICE_KEYS) is not None
    has_id = get(d, "id", "_id", "listingId", "externalID", "url", "path", "@id") is not None
    has_geo_or_room = get(d, "lat", "latitude", "location.lat", "geography.lat", "geo.latitude",
                          "rooms", "beds", "bedrooms", "numberOfRooms", "area", "size") is not None
    return has_price and has_id and has_geo_or_room

# ---------- تصنيف المعلن ----------
def classify_advertiser(d):
    blob = norm_ar(json.dumps({k: d.get(k) for k in d if not isinstance(d.get(k), (list,))}, ensure_ascii=False)).lower()
    developer = text(get(d, "developer", "developer.name", "developerName", "project.developer.name", "project.developer"))
    license_no = text(get(d, "fal_license", "falLicense", "fal_license_number", "brokerage_license",
                          "license_number", "licenseNumber", "agency.license", "agent.license", "user.fal_license"))
    utype = norm_ar(str(get(d, "user_type", "userType", "advertiser_type", "advertiserType", "user.type",
                            "advertiser.type", "ownerType", "agent.type") or "")).lower()
    is_broker_flag = get(d, "is_broker", "isBroker", "user.is_broker", "is_agent", "isAgent")

    if developer or "developer" in utype or "مطور" in utype:
        return "مطور", developer, license_no
    if is_broker_flag is True or license_no or any(w in utype for w in ("broker", "agent", "agency", "office", "وسيط", "مكتب")) \
            or get(d, "agency", "agency.name", "agent", "office") is not None:
        return "وسيط", developer, license_no
    if any(w in utype for w in ("owner", "مالك")) or is_broker_flag is False:
        return "مالك", developer, license_no
    if "وسيط" in blob or "مكتب عقار" in blob:
        return "وسيط", developer, license_no
    return "غير معروف", developer, license_no

# ---------- تحويل لشكل موحد ----------
def normalize(d, src, page_url):
    price = num(get(d, *PRICE_KEYS))
    if not price or price < 10000:  # يستبعد الإيجار والأرقام الغلط
        return None
    purpose = norm_ar(str(get(d, "purpose", "category_type", "contract_type", "listingType") or "")).lower()
    if any(w in purpose for w in ("rent", "ايجار", "إيجار")):
        return None

    lat = num(get(d, "lat", "latitude", "location.lat", "geography.lat", "geo.latitude", "coordinates.lat"))
    lng = num(get(d, "lng", "lon", "longitude", "location.lng", "location.lon", "geography.lng", "geo.longitude", "coordinates.lng"))
    if lat and lng and not (15 < lat < 33 and 34 < lng < 56):
        lat = lng = None

    url = text(get(d, "url", "share_link", "shareLink", "path", "slug", "@id"))
    if url and url.startswith("/"):
        base = re.match(r"https?://[^/]+", page_url).group()
        url = base + url
    if url and not url.startswith("http"):
        url = None

    adv_type, developer, license_no = classify_advertiser(d)
    rec = {
        "source": src["name"],
        "source_key": src["key"],
        "city": src["city"],
        "title": text(get(d, "title", "name", "headline")),
        "type": text(get(d, "category", "category.name", "type", "propertyType", "property_type", "@type")),
        "district": text(get(d, "district", "district_name", "districtName", "neighborhood", "location.district",
                             "address.district", "address.addressLocality")),
        "price": price,
        "rooms": num(get(d, "rooms", "beds", "bedrooms", "bedroom", "room_count", "numberOfRooms")),
        "baths": num(get(d, "baths", "bathrooms", "wc")),
        "area": num(get(d, "area", "size", "space", "floorSize.value")),
        "lat": lat, "lng": lng,
        "advertiser_type": adv_type,
        "advertiser": text(get(d, "user.name", "advertiser_name", "advertiserName", "agency.name", "agent.name",
                               "contactName", "owner.name", "office.name")),
        "developer": developer,
        "fal_license": license_no,
        "phone": text(get(d, "phone", "phone_number", "mobile", "contact_number", "contactNumber",
                          "user.phone", "agent.phone", "agency.phone", "phoneNumber.mobile")),
        "url": url or page_url,
    }
    key = get(d, "id", "_id", "listingId", "externalID") or url or json.dumps(rec, ensure_ascii=False)
    rec["id"] = src["key"] + "-" + hashlib.md5(str(key).encode()).hexdigest()[:12]
    return rec

# ---------- التشغيل ----------
def scrape():
    found, report = {}, []
    for src in CFG["sources"]:
        if not src.get("enabled", True):
            continue
        n_src = 0
        for page in range(1, CFG.get("max_pages", 3) + 1):
            url = src["url"].replace("{page}", str(page))
            try:
                r = requests.get(url, headers=HEADERS, timeout=30)
                if r.status_code != 200:
                    report.append(f"{src['name']} {src['city']} p{page}: HTTP {r.status_code}")
                    break
                n_page = 0
                for blob in extract_json_blobs(r.text):
                    for d in walk(blob):
                        if looks_like_listing(d):
                            rec = normalize(d, src, url)
                            if rec and rec["id"] not in found:
                                found[rec["id"]] = rec; n_page += 1
                n_src += n_page
                if n_page == 0:
                    break
            except Exception as e:
                report.append(f"{src['name']} {src['city']} p{page}: {e}")
                break
            time.sleep(2)  # احترام للموقع
        report.append(f"✓ {src['name']} - {src['city']}: {n_src} عرض")
    return found, report

def main():
    old = {}
    if OUT.exists():
        try:
            prev = json.loads(OUT.read_text(encoding="utf-8"))
            if not prev.get("sample"):
                old = {x["id"]: x for x in prev.get("listings", [])}
        except Exception:
            pass
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes")
    found, report = scrape()
    print("\n".join(report))

    for id_, rec in found.items():
        o = old.get(id_)
        rec["first_seen"] = o["first_seen"] if o else now
        hist = (o or {}).get("price_history", [])
        if not hist or hist[-1]["price"] != rec["price"]:
            hist = hist + [{"date": now[:10], "price": rec["price"]}]
        rec["price_history"] = hist[-10:]
        rec["last_seen"] = now

    if not found:
        print("ما انجاب أي عرض — نخلي البيانات القديمة كما هي")
        if not OUT.exists():
            OUT.parent.mkdir(parents=True, exist_ok=True)
            OUT.write_text(json.dumps({"updated": now, "sample": False, "count": 0, "report": report, "listings": []},
                                      ensure_ascii=False, indent=1), encoding="utf-8")
        sys.exit(0)

    data = {"updated": now, "sample": False, "count": len(found), "report": report,
            "listings": sorted(found.values(), key=lambda x: x["first_seen"], reverse=True)}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"حُفظ {len(found)} عرض")

if __name__ == "__main__":
    main()
