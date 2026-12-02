"""Download fixed upstream data revisions. Usage: python scripts/fetch_data.py .cache/raw"""
import sys
import urllib.request
from pathlib import Path
from urllib.parse import quote
out = Path(sys.argv[1] if len(sys.argv)>1 else '.cache/raw')
out.mkdir(parents=True, exist_ok=True)
poetry = 'chinese-poetry/chinese-poetry/b8594f81a89752241442f2ce267d6f66f96704ee/'
files = {
 'idioms': 'pwxcoo/chinese-xinhua/fe6d6c2e8baa82187f4c96bbe042e43f96c05666/data/idiom.json',
 'tang300': poetry+'蒙学/tangshisanbaishou.json',
 'song300': poetry+'宋词/宋词三百首.json',
 'shuimo': poetry+'水墨唐诗/shuimotangshi.json',
 'qianjia': poetry+'蒙学/qianjiashi.json',
}
for name, path in files.items():
    url='https://raw.githubusercontent.com/'+quote(path)
    with urllib.request.urlopen(url, timeout=180) as response:
        data=response.read()
    target=out/(name+'.json')
    target.write_bytes(data)
    print(target, len(data), 'bytes')
