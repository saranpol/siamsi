#!/usr/bin/env python3
"""build.py <bank.json> — writes bank.js, index.html, s/<no>/index.html (one share page per slip, own OG tags),
sitemap.xml, robots.txt, icon.svg. OG images (og/<no>.jpg, og/home.jpg) come from tools/render_og.mjs."""
import json, os, sys, html, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://siamsi.fa.fan'
bank = json.load(open(sys.argv[1], encoding='utf-8'))
bank.sort(key=lambda d: d['no'])
assert [d['no'] for d in bank] == list(range(1, len(bank) + 1))
V = time.strftime('%Y%m%d%H%M')
import re
def q(x): return re.sub(r"'([^']+)'", r'“\1”', x).replace('"', '”')
for d in bank:
    for k in 't', 'p', 'f', 'k': d[k] = q(d[k])
rows = [[d['cat'], d['t'], d['p'], d['f'], d['k']] for d in bank]
open(os.path.join(ROOT, 'bank.js'), 'w', encoding='utf-8').write('window.BANK=' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n')
tpl = open(os.path.join(ROOT, 'tools', 'template.html'), encoding='utf-8').read()
def page(path, title, desc, img, stick, robots='noindex,follow'):
    url = SITE + path
    out = tpl
    for k, v in {'TITLE': title, 'DESC': desc, 'URL': url, 'IMG': img, 'STICK': stick, 'V': V, 'ROBOTS': robots}.items():
        out = out.replace('{{%s}}' % k, html.escape(str(v), quote=True))
    d = os.path.join(ROOT, path.strip('/'))
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(out)
page('/', 'เซียมซีกู้หน้า ปี 2570: ปีหน้าคุณจะเสียหน้าตอนไหน', 'ใส่ชื่อเล่น เขย่าเซียมซี ได้คำทำนายว่าปี 2570 คุณจะเสียหน้าตอนไหน พร้อมวิธีกู้หน้า (ที่แย่กว่าเดิม) %d ใบไม่ซ้ำ ฟรี ไม่ต้องล็อกอิน' % len(bank), SITE + '/og/home.jpg', '', 'index,follow')
for d in bank:
    p = d['p'].replace('{n}', 'คุณ')
    page('/s/%d/' % d['no'], 'เซียมซีกู้หน้า ใบที่ %d: %s' % (d['no'], d['t']), p + ' · เขย่าเซียมซีกู้หน้าของคุณบ้าง', SITE + '/og/%d.jpg' % d['no'], d['no'])
# Share pages exist for link previews only: noindex, and kept out of the sitemap.
urls = [SITE + '/']
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join('<url><loc>%s</loc></url>\n' % u for u in urls) + '</urlset>\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\nSitemap: %s/sitemap.xml\n' % SITE)
open(os.path.join(ROOT, 'icon.svg'), 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#8E0E16"/><rect x="27" y="6" width="6" height="30" rx="2" fill="#F2C14E"/><rect x="20" y="10" width="5" height="26" rx="2" fill="#E8C27A"/><rect x="36" y="9" width="5" height="27" rx="2" fill="#E8C27A"/><path d="M14 28h36l-4 30H18z" fill="#C8241D" stroke="#F2C14E" stroke-width="3"/></svg>\n')
print('built', len(bank), 'slips, v', V)
