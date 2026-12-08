#!/usr/bin/env python3
"""Incremental wardrobe metadata discovery. Never bypass robots or erase existing items."""
import json, re, time, sys
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from bs4 import BeautifulSoup

BASE = "https://gta6fashion.com/"
AGENT = "ViceRouteCatalog/1.0"
DATA = Path("data/clothes.json")
QUEUE = Path("data/clothes-discovery.json")
LIMIT = 180
SITEMAP_HOSTS = {"gta6fashion.com", "gta6fits.com"}
LISTS = ["tops","bottoms","shoes","accessories","outfits"]
def read_json(path, default):
    try: return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError: return default
def write_json(path, value):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)
def raw(url):
    req = Request(url, headers={"User-Agent": AGENT, "Accept": "text/html, text/plain;q=0.9"})
    with urlopen(req, timeout=20) as resp:
        if urlsplit(resp.geturl()).hostname != urlsplit(BASE).hostname:
            raise ValueError("Unexpected redirect")
        return resp.read(8_000_000).decode("utf-8","replace")
def robots():
    p = RobotFileParser()
    p.parse(raw(urljoin(BASE,"robots.txt")).splitlines())
    return p
def get(p, path):
    url = urljoin(BASE,path)
    if urlsplit(url).hostname != urlsplit(BASE).hostname or not p.can_fetch(AGENT,url):
        raise PermissionError("robots.txt does not permit "+url)
    time.sleep(1.5)
    return BeautifulSoup(raw(url),"html.parser")
def links(soup):
    return {urlsplit(urljoin(BASE,a["href"])).path.strip("/").split("/")[-1]
        for a in soup.select("a[href]")
        if urlsplit(urljoin(BASE,a["href"])).hostname==urlsplit(BASE).hostname
        and re.fullmatch(r"/items/[a-z0-9-]+/?",urlsplit(urljoin(BASE,a["href"])).path)}
def price(s):
    if s.strip().lower()=="free": return 0
    m=re.search(r"\$\s*([\d,]+)(?:\.\d+)?",s)
    return int(m[1].replace(",","")) if m else None
def classify(slot,typ):
    t=typ.lower()
    sl=slot.lower().strip()
    if re.search(r"tattoo|pierc|hair|beard|makeup|nail|beauty|grillz",sl): return None
    if "outfit" in slot.lower() or "outfit" in t: return "Комплекты"
    if "short" in t and "shirt" not in t: return "Шорты"
    if "mask" in t or "balaclava" in t: return "Маски"
    if "glove" in t: return "Перчатки"
    if slot.lower()=="top": return "Верх"
    if slot.lower()=="bottom": return "Брюки"
    if slot.lower() in ("shoe","shoes"): return "Обувь"
    if "eyewear" in t or "glasses" in t: return "Очки"
    if slot.lower()=="hat" or re.search(r"\b(?:hats?|caps?|headwear|beanies|headbands)\b",t): return "Головные уборы"
    if sl in ("accessory","accessories","watch","jewelry","jewellery","bag","glasses","mask","earrings","earring","necklace","bracelet","ring","chain","wrist","neck","wristwear","face","gloves","glove","belt","scarf","bandana","socks"): return "Аксессуары"
    return None
def ru_name(name):
    # Translate garment type, retain brand/model names exactly. Unknown names stay English.
    rules = [
        (r"\bBomber Jacket\b","бомбер"),(r"\bPullover Hoodie\b","худи"),(r"\bZip Neck Sweater\b","свитер с молнией"),
        (r"\bTrack Pants\b","спортивные брюки"),(r"\bTrack Shorts\b","спортивные шорты"),
        (r"\bCrop Top\b","кроп-топ"),(r"\bT-Shirt\b","футболка"),(r"\bHoodie\b","худи"),
        (r"\bBoonie Hat\b","панама"),(r"\bBucket Hat\b","панама"),(r"\bBaseball Cap\b","бейсболка"),
        (r"\bSneakers\b","кроссовки"),(r"\bSunglasses\b","солнцезащитные очки"),(r"\bBandana\b","бандана"),
        (r"\bGloves\b","перчатки"),(r"\bShorts\b","шорты"),(r"\bJeans\b","джинсы"),(r"\bBoots\b","ботинки"),
        (r"\bSlides\b","шлёпанцы"),(r"\bJersey\b","спортивная майка"),(r"\bBeanie\b","шапка"),(r"\bCap\b","кепка")
    ]
    for pattern, ru in rules:
        m=re.search(pattern,name,re.I)
        if m:
            rest=(name[:m.start()]+" "+name[m.end():]).strip()
            return (ru.capitalize()+" "+re.sub(r"\s+"," ",rest)).strip()
    return name
def parse(slug,soup):
    info=soup.select_one(".prod-info")
    if not info: return None
    h=info.find("h1")
    who_node=info.select_one(".prod-who")
    if not h or not who_node: return None
    name=h.get_text(" ",strip=True)
    who=sorted({w.lower() for w in re.findall(r"Jason|Lucia",who_node.get_text(" ",strip=True),re.I)})
    specs={}
    for dt in info.select("dl.specs dt"):
        dd=dt.find_next_sibling("dd")
        if dd: specs[dt.get_text(" ",strip=True).lower()]=dd.get_text(" ",strip=True)
    slot=specs.get("slot","")
    typ=""
    for link in info.select(".crumbs a[href]"):
        if "?type=" in link.get("href",""): typ=link.get_text(" ",strip=True)
    zone=classify(slot,typ+" "+name)
    if not name or not who or not zone: return None
    stores=[]
    for li in info.select(".buy li"):
        store=li.select_one(".buy-store")
        pp=li.select_one(".buy-price")
        if not store: continue
        ps=[p.get_text(" ",strip=True) for p in li.select("p") if "buy-unlock" not in p.get("class",[])]
        unlock=li.select_one(".buy-unlock")
        if not typ and ps: typ=ps[0].split("·")[0].strip()
        region=ps[1] if len(ps)>1 else ""
        row={"name":store.get_text(" ",strip=True),"region":region,"price":price(pp.get_text(" ",strip=True)) if pp else None}
        if unlock: row["note"]=unlock.get_text(" ",strip=True)
        if row not in stores: stores.append(row)
    images=[]
    def add_image(src,label):
        src=urljoin(BASE,src or "")
        if urlsplit(src).hostname not in SITEMAP_HOSTS or not re.search(r"/frames/[^/]+\\.(?:webp|png|jpe?g)$",urlsplit(src).path,re.I): return
        if not any(v["image"]==src for v in images):
            images.append({"name":label or "Основной вариант","image":src})
    # Each colour radio has its own exact photo and title, even if the alt is empty.
    for label in info.select("fieldset.colours label"):
        img=label.select_one("img")
        if img: add_image(img.get("src") or img.get("data-src"),label.get("title") or label.get_text(" ",strip=True))
    main=soup.select_one(".prod-media .prod-shot img")
    if main:
        alt=main.get("alt","")
        add_image(main.get("src") or main.get("data-src"),alt[len(name)+1:].strip() if alt.startswith(name+",") else "")
    if not images: return None
    prices=[x["price"] for x in stores if isinstance(x["price"],int)]
    pp=info.select_one(".prod-price")
    cost=min(prices) if prices else price(pp.get_text(" ",strip=True)) if pp else None
    return {"id":slug,"name":ru_name(name),"en":name,"who":who,"zone":zone,"type":typ or slot,
            "price":cost,"stores":stores,"image":images[0]["image"],"variants":images,
            "source":urljoin(BASE,"items/"+slug)}
def main():
    old=read_json(DATA,{"source":urljoin(BASE,"catalogue"),"items":[]})
    current={x["id"]:x for x in old["items"]}
    q=read_json(QUEUE,{"pending":[],"seen":[]})
    pending=set(q.get("pending",[])); seen=set(q.get("seen",[])) if q.get("schema")==2 else set()
    # Recheck previously skipped pages and older items once with the improved parser.
    if q.get("schema")!=2: pending.update(q.get("seen",[])); pending.update(current)
    try: policy=robots()
    except Exception as e:
        print("Source permission could not be verified; preserving catalog:",e)
        return
    # Discover additional item URLs from a permitted sitemap, if provided.
    try:
        sitemap = get(policy,"sitemap.xml")
        for loc in sitemap.find_all("loc"):
            url = loc.get_text(strip=True)
            path = urlsplit(url).path
            if urlsplit(url).hostname in SITEMAP_HOSTS and re.fullmatch(r"/items/[a-z0-9-]+/?", path):
                pending.add(path.strip("/").split("/")[-1])
    except Exception as e:
        print("Sitemap unavailable:",e)
    priority=set()
    for category in LISTS:
        try:
            found=links(get(policy,"catalogue/"+category))-seen
            pending.update(found); priority.update(found)
        except Exception as e: print("Discovery skipped",category,str(e))
    pending-=seen
    added=0
    attempted=0
    skipped=0
    for slug in (sorted(pending & priority)+sorted(pending-priority))[:LIMIT]:
        try:
            attempted+=1
            soup=get(policy,"items/"+slug)
            pending.update(links(soup)-seen)
            item=parse(slug,soup)
            if not item:
                print("Unrecognized card, skipped:",slug)
                skipped+=1
            else:
                previous=current.get(slug)
                if previous and previous.get("name") and previous.get("en")==item["en"] and previous["name"]!=previous["en"]:
                    item["name"]=previous["name"]
                if previous!=item:
                    current[slug]=item
                    added+=1
            seen.add(slug); pending.discard(slug)
        except Exception as e:
            print("Fetch failed; leaving queued",slug,str(e))
    if added:
        old["items"]=sorted(current.values(),key=lambda x:x["id"])
        write_json(DATA,old)
    nextq={"schema":2,"pending":sorted(pending-seen),"seen":sorted(seen)}
    if nextq!=q and (nextq["pending"] or added): write_json(QUEUE,nextq)
    print("Added",added,"total",len(current),"queued",len(nextq["pending"]),"attempted",attempted,"unrecognized",skipped)
if __name__=="__main__": main()
