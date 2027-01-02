#!/usr/bin/env python3
"""Regenerate the independently installable mobile reference entry from classic shell.
The entry uses the same storage origin and sync bridge, but a distinct PWA identity.
No redirect to the classic start_url is permitted. The original manifest is untouched.
"""
from pathlib import Path
base=Path('index.html').read_text(encoding='utf-8')
assert 'vrReferenceMode' in base, 'reference mode must be guarded from classic rendering'
replacements=[
 ('<head><meta charset="utf-8">','<head><meta charset="utf-8"><script>(function(){const u=new URL(location.href);if(u.searchParams.get(\'atlas\')!==\'reference\'){u.searchParams.set(\'atlas\',\'reference\');history.replaceState(history.state,\'\',u.href)}})();</script>'),
 ('content="width=device-width,initial-scale=1"','content="width=device-width,initial-scale=1,viewport-fit=cover"'),
 ('<link rel="manifest" href="manifest-v3.webmanifest">','<link rel="manifest" href="manifest-reference.webmanifest">'),
 ('<meta name="theme-color" content="#09090b">','<meta name="theme-color" content="#2d92ab">'),
 ('<meta name="apple-mobile-web-app-status-bar-style" content="black">','<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'),
 ('<meta name="apple-mobile-web-app-title" content="VICE ROUTE">','<meta name="apple-mobile-web-app-title" content="VICE ROUTE Next">'),
 ('assets/atlas-next-loader.js?v=5','assets/atlas-next-loader.js?v=24'),
 ('assets/atlas-engine.js?v=20261221-gang-frame1','assets/atlas-reference-leaflet.js?v=2'),
 ('assets/atlas-webgl.js?v=20261225-lazy-aerial','assets/atlas-reference-basemap.js?v=3'),
 (''' guide:G,
 // Reuse the exact approved VICE ROUTE icon sources and navigation glyphs.''',''' guide:G,
 syncEngine:()=>cloudSync,
 syncCapture:()=>cloudSync?.capture(),
 achievementIcon,
 // Reuse the exact approved VICE ROUTE icon sources and navigation glyphs.'''),
 ('openLegacy:(kind,id)=>{const u=new URL(location.href);','openLegacy:(kind,id)=>{const u=new URL(\'./\',location.href);')]
for old,new in replacements:
    assert base.count(old)==1, old
    base=base.replace(old,new,1)
Path('reference.html').write_text(base,encoding='utf-8')
