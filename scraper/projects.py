"""يجيب مشاريع المطورين من مواقعهم الرسمية -> data/projects.json"""
import json, re, time, html, urllib.parse
from pathlib import Path
import requests
H = {"User-Agent": "Mozilla/5.0 (aqar-finder; +github pages)", "Accept-Language": "ar"}
DEVS = [
 {"dev":"الموسى للتطوير","city":"جدة","phone":"920008699","wa":"966500654888","base":"https://almousadev.com","lists":["/","/projects"],"pat":r"^/projects/[\w-]+$"},
 {"dev":"كيان النهضة","city":"جدة","phone":"0564364261","wa":"966564364261","base":"https://kayanalnhda.sa","lists":["/","/projects"],"pat":r"/project/\d+$"},
 {"dev":"سين العقارية","city":"جدة","phone":"920031004","wa":"966500157222","base":"https://seen.re","lists":["/","/projects"],"pat":r"^/projects/[\w-]+$"},
 {"dev":"أيان العقارية","city":"جدة","phone":"920014083","wa":"","base":"https://ayanre.com","lists":["/","/ayan-real-estate-projects/"],"pat":r"ayanre\.com/project/[^/]+/?$"},
 {"dev":"دارا","city":"مكة","phone":"8003011117","wa":"966125301118","base":"https://daraa.sa","lists":["/","/projects"],"pat":r"^/projects/\d+$"},
 {"dev":"مُثل","city":"مكة","phone":"920032680","wa":"966920032680","base":"https://muthl.sa","lists":["/"],"pat":r"^muthl-[\w-]+\.html$"},
 {"dev":"مكارم الجود","city":"جدة","phone":"920034053","wa":"","base":"https://mkarmaljod.com","lists":["/projects/"],"pat":r"mkarmaljod\.com/(projects|project)/[^/]+/?$"},
 {"dev":"منازل شامخة","city":"مكة","phone":"0540540255","wa":"966540540255","base":"https://shamekh200.com","lists":["/مشاريع-شامخة/"],"pat":r"shamekh200\.com/مشروع-\d+/?$"},
]
DISTS = ["الشراع","أم الكتاد","البندر","الروضة","الزهراء","السلامة","النعيم","النزهة","الحمراء","الصفا","المروة","الفيصلية","الرحاب","الشاطئ","أبحر","الياقوت","اللؤلؤ","الصواري","الفلاح","الربوة","السامر","الأجواد","التيسير","الحمدانية","البساتين","الياسمين","المحمدية","الخالدية","الرصيفة","الصفوة","الفيحاء","الشوقية","العوالي","الشرائع","النسيم","بطحاء قريش","الزاهر","العزيزية","الكعكية","الحرازات","خليج سلمان","طيبة","السليمانية","النخيل","الريان","الأندلس","المرجان","البشائر","الواحة","الحمراء","السلامة","النهضة","مشرفة"]
def get(u):
    try:
        r = requests.get(u, headers=H, timeout=30)
        return r.content.decode("utf-8","replace") if r.ok else ""
    except Exception: return ""
def meta(h, k):
    m = re.search(r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]+content=["\']([^"\']*)' % k, h) or \
        re.search(r'<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']%s["\']' % k, h)
    return html.unescape(m.group(1)).strip() if m else ""
def text(h):
    h = re.sub(r"(?s)<(script|style)[^>]*>.*?</\1>", " ", h)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h)))
def project(d, url):
    h = get(url)
    if not h: return None
    t = text(h)
    title = meta(h, "og:title") or (re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S) and text(re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S).group(1))) or ""
    title = re.split(r"\s[|\-–]\s", title)[0].strip()
    desc = meta(h, "og:description") or meta(h, "description")
    img = meta(h, "og:image")
    lat = lng = None
    m = re.search(r"(?:q=|@|ll=|query=|destination=)(2[01]\.\d{3,}),\s*(3[89]\.\d{3,})", h) or re.search(r"!3d(2[01]\.\d+)!4d(3[89]\.\d+)", h)
    if m: lat, lng = float(m.group(1)), float(m.group(2))
    mp = re.search(r'href=["\'](https?://(?:maps\.app\.goo\.gl|goo\.gl/maps|(?:www\.)?google\.[a-z.]+/maps|maps\.google\.[a-z.]+)[^"\']*)', h)
    dist = next((x for x in DISTS if x in title + " " + desc), "") or next((x for x in DISTS if "حي " + x in t), "")
    pm = re.search(r"(?:يبدأ|تبدأ|ابتداء|ابتداءً|بسعر|السعر)[^0-9]{0,25}([\d,\.]{5,})", t)
    price = None
    if pm:
        try: price = float(pm.group(1).replace(",", "")); price = price if 50000 < price < 5e7 else None
        except ValueError: pass
    typ = next((k for k in ["فلل","فيلا","شقق","شقة","تاون هاوس","دوبلكس","أدوار","أراضي","أرض"] if k in title + " " + desc + " " + t[:3000]), "")
    status = next((k for k in ["مباع بالكامل","جاهز للإفراغ","جاهز","قيد الإنشاء","على الخارطة","بيع على الخارطة"] if k in t), "")
    if not title or len(title) < 3: return None
    return {"dev": d["dev"], "city": d["city"], "phone": d["phone"], "wa": d["wa"], "title": title, "desc": desc[:300],
            "img": urllib.parse.urljoin(url, img) if img else "", "url": url, "district": dist, "type": typ, "status": status,
            "price_from": price, "lat": lat, "lng": lng, "map": html.unescape(mp.group(1)) if mp else ""}
def main():
    out, rep = [], []
    for d in DEVS:
        links = set()
        for p in d["lists"]:
            h = get(d["base"] + urllib.parse.quote(p, safe="/"))
            for href in re.findall(r'href=["\']([^"\'#]+)', h):
                href = urllib.parse.unquote(html.unescape(href))
                if re.search(d["pat"], href): links.add(urllib.parse.urljoin(d["base"] + "/", href))
            time.sleep(1)
        got = 0
        for u in sorted(links)[:40]:
            p = project(d, u); time.sleep(1)
            if p: out.append(p); got += 1
        rep.append(f"{d['dev']}: {got} مشروع")
        print(rep[-1], flush=True)
    # قيم مكررة لنفس المطور = غالباً من الهيدر/الفوتر مو من المشروع
    from collections import Counter
    for k in ("price_from", "lat"):
        c = Counter((p["dev"], p[k]) for p in out if p[k])
        for p in out:
            if p[k] and c[(p["dev"], p[k])] > 2:
                p[k] = None
                if k == "lat": p["lng"] = None
    seen, uniq = set(), []
    for p in out:
        if p["url"] not in seen: seen.add(p["url"]); uniq.append(p)
    Path("data").mkdir(exist_ok=True)
    Path("data/projects.json").write_text(json.dumps({"updated": time.strftime("%Y-%m-%dT%H:%M+00:00", time.gmtime()), "report": rep, "projects": uniq}, ensure_ascii=False, indent=1), encoding="utf-8")
if __name__ == "__main__": main()
