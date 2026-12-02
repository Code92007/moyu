"""Rebuild from downloaded upstream JSON. pip install opencc-python-reimplemented==0.1.7
Usage: python scripts/prepare_data.py /path/to/raw
Raw files: idioms.json, tang300.json, song300.json, shuimo.json, qianjia.json.
See data/SOURCES.md for upstream paths and revisions.
"""
import json, re, sys, hashlib
from pathlib import Path
from opencc import OpenCC
cc = OpenCC('t2s')
raw = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / 'data'
def read(name): return json.loads((raw / (name + '.json')).read_text())
def convert(s): return cc.convert(str(s or '')).replace('\\u3000', ' ').strip()
def paragraphs(xs):
    return [re.sub(r'（[^）]*）|\([^)]*\)', '', convert(s)).strip() for s in xs if s.strip()]
idioms = []
seen = set()
for x in read('idioms'):
    word = x['word'].strip()
    if word in seen: continue
    seen.add(word)
    idioms.append({k: str(x.get(k, '')).strip() for k in ['word', 'pinyin', 'explanation', 'derivation', 'example', 'abbreviation']})
poems, seen = [], {}
def add(x, dynasty, collection):
    if x['paragraphs'] and isinstance(x['paragraphs'][0], dict):
        for sub in x['paragraphs']:
            add({**x, 'chapter': x['chapter'] + '·' + sub['subchapter'], 'paragraphs': sub['paragraphs']}, dynasty, collection)
        return
    title = convert(x.get('title') or x.get('chapter') or x.get('rhythmic'))
    author = convert(x.get('author', '佚名'))
    match = re.match(r'[（(](.*?)[）)](.*)', author)
    if match: dynasty, author = match.groups()
    paras = paragraphs(x['paragraphs'])
    key = author + ''.join(re.findall(r'[\u4e00-\u9fff]', ''.join(paras)))
    if key in seen:
        if x.get('prologue'): seen[key]['note'] = convert(x['prologue'])
        return
    poem = dict(id=hashlib.sha1(key.encode()).hexdigest()[:12], title=title, author=author, dynasty=dynasty, paragraphs=paras, collection=collection)
    if x.get('prologue'): poem['note'] = convert(x['prologue'])
    seen[key] = poem
    poems.append(poem)
for group in read('tang300')['content']:
    for x in group['content']: add(x, '唐', '唐诗三百首')
for x in read('song300'): add(x, '宋', '宋词三百首')
for x in read('shuimo'): add(x, '唐', '水墨唐诗')
for group in read('qianjia')['content']:
    for x in group['content']: add(x, '宋', '千家诗')
for name, data in [('idioms', idioms), ('poems', poems)]:
    (out / (name + '.json')).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
    print(name, len(data))
(out / 'meta.json').write_text(json.dumps({'idioms': len(idioms), 'poems': len(poems)}, ensure_ascii=False))
