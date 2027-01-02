"""Generate exact photo-content aliases for reference galleries, without changing original assets."""
from collections import defaultdict
from pathlib import Path
from PIL import Image, ImageOps
import hashlib, json
root = Path(__file__).resolve().parents[1]
groups = defaultdict(list)
for path in sorted((root / "assets").rglob("*")):
    if path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}: continue
    rel = path.relative_to(root).as_posix()
    if rel.split("/")[1].startswith("map") or rel.split("/")[1] in {"icons","reference-icons","vendor","fonts"}: continue
    try:
        with Image.open(path) as img:
            im = ImageOps.exif_transpose(img).convert("RGB")
            h = hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()
    except Exception: continue
    groups[h].append(rel)
aliases = {p:"pixel:"+h for h, paths in groups.items() if len(paths)>1 for p in paths}
(root / "data" / "atlas-reference-photo-identities.json").write_text(json.dumps(aliases,ensure_ascii=False,separators=(",",":"))+"\n")
print(len(aliases), "duplicate-content asset paths")
