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
LIMIT = 24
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
    if "outfit" in slot.lower() or "outfit" in t: return "Комплекты"
    if "short" in t and "shirt" not in t: return "Шорты"
    if "mask" in t or "balaclava" in t: return "Маски"
    if "glove" in t: return "Перчатки"
    if slot.lower()=="top": return "Верх"
    if slot.lower()=="bottom": return "Брюки"
    if slot.lower() in ("shoe","shoes"): return "Обувь"
    if "eyewear" in t or "glasses" in t: return "Очки"
    if slot.lower()=="hat" or re.search(r"\b(?:hats?|caps?|headwear|beanies|headbands)\b",t): return "Головные уборы"
    if slot.lower() in ("accessory","accessories","watch","jewelry","bag","glasses","mask","earrings"): return "Аксессуары"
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
    h=soup.find("h1")
    if not h: return None
    name=h.get_text(" ",strip=True)
    if not name: return None
    text=soup.get_text("\n",strip=True)
    m=re.search(r"Worn by\s+((?:Jason|Lucia)(?:\s*(?:and|,|&)\s*(?:Jason|Lucia))?)",text,re.I)
    who=sorted({w.lower() for w in re.findall(r"Jason|Lucia",m[1],re.I)}) if m else []
    slotm=re.search(r"(?:^|\n)Slot\s*\n\s*([^\n]+)",text)
    slot=slotm[1].strip() if slotm else ""
    where=soup.find(lambda tag: tag.name in ("h2","h3") and tag.get_text(" ",strip=True).lower()=="where to buy")
    if not where or not who or not slot: return None
    # Prefer the exact breadcrumb type. Do not infer a character or a price.
    typ=""
    for a in soup.select('a[href]'):
        href=a.get("href","")
        if "/types/" in href or "/type/" in href:
            typ=a.get_text(" ",strip=True)
            if typ: break
    stores=[]
    for node in where.next_elements:
        if node is where: continue
        if getattr(node,"name",None) in ("h1","h2","h3"): break
        if getattr(node,"name",None)!="a" or not re.search(r"/stores/[^/]+",node.get("href","")): continue
        store=node.get_text(" ",strip=True)
        if not store: continue
        box=node
        for _ in range(5):
            parent=box.parent
            if not parent or parent.find(["h1","h2","h3"]): break
            if len(parent.select('a[href*="/stores/"]'))>1: break
            box=parent
            lines=list(box.stripped_strings)
            if len(lines)>=4 and any("Cash" in z or "Card" in z for z in lines): break
        lines=list(box.stripped_strings)
        p=next((price(z) for z in lines if price(z) is not None),None)
        type_line=next((z for z in lines if "Cash" in z or "Card" in z),"")
        if not typ and type_line: typ=type_line.split("·")[0].strip()
        region=""
        if type_line and lines.index(type_line)+1<len(lines):
            candidate=lines[lines.index(type_line)+1]
            if not candidate.startswith(("Unlock:","$")): region=candidate
        note=next((z for z in lines if z.startswith("Unlock:") and len(z)>7),"")
        if not note and "Unlock:" in lines and lines.index("Unlock:")+1<len(lines):
            note="Unlock: "+lines[lines.index("Unlock:")+1]
        if not any(x["name"]==store for x in stores):
            stores.append({"name":store,"region":region,"price":p,**({"note":note} if note else {})})
    zone=classify(slot,typ+' '+name)
    if not zone or not stores: return None
    images=[]
    for img in soup.select("img"):
        alt=img.get("alt","")
        if not alt.casefold().startswith(name.casefold()+","): continue
        src=img.get("src") or img.get("data-src") or ""
        src=urljoin(BASE,src)
        if urlsplit(src).hostname!=urlsplit(BASE).hostname or not re.search(r"/frames/[^/]+\.(?:webp|png|jpe?g)$",urlsplit(src).path,re.I): continue
        color=alt[len(name)+1:].strip()
        if color and not any(v["image"]==src for v in images): images.append({"name":color,"image":src})
    if not images: return None
    prices=[x["price"] for x in stores if isinstance(x["price"],int)]
    if not prices: return None
    return {"id":slug,"name":ru_name(name),"en":name,"who":who,"zone":zone,"type":typ or slot,
            "price":min(prices),"stores":stores,"image":images[0]["image"],"variants":images,
            "source":urljoin(BASE,"items/"+slug)}
def main():
    old=read_json(DATA,{"source":urljoin(BASE,"catalogue"),"items":[]})
    current={x["id"]:x for x in old["items"]}
    q=read_json(QUEUE,{"pending":[],"seen":[]})
    pending=set(q["pending"]); seen=set(q["seen"])|set(current)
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
            if urlsplit(url).hostname == urlsplit(BASE).hostname and re.fullmatch(r"/items/[a-z0-9-]+/?", path):
                pending.add(path.strip("/").split("/")[-1])
    except Exception as e:
        print("Sitemap unavailable:",e)
    for category in LISTS:
        try: pending.update(links(get(policy,"catalogue/"+category))-seen)
        except Exception as e: print("Discovery skipped",category,str(e))
    pending-=seen
    added=0
    attempted=0
    skipped=0
    for slug in sorted(pending)[:LIMIT]:
        try:
            attempted+=1
            soup=get(policy,"items/"+slug)
            pending.update(links(soup)-seen)
            item=parse(slug,soup)
            if not item:
                print("Unrecognized card, skipped:",slug)
                skipped+=1
            else:
                current.setdefault(slug,item)
                added+=1
            seen.add(slug); pending.discard(slug)
        except Exception as e:
            print("Fetch failed; leaving queued",slug,str(e))
    if added:
        old["items"]=sorted(current.values(),key=lambda x:x["id"])
        write_json(DATA,old)
    nextq={"pending":sorted(pending-seen),"seen":sorted(seen)}
    if nextq!=q and (nextq["pending"] or added): write_json(QUEUE,nextq)
    print("Added",added,"total",len(current),"queued",len(nextq["pending"]),"attempted",attempted,"unrecognized",skipped)
if __name__=="__main__": main()
