# 词库来源与处理记录

整理日期：2026-12-03。数据文件与网站一同分发，运行时不请求上游。

## 成语

- 项目：[pwxcoo/chinese-xinhua](https://github.com/pwxcoo/chinese-xinhua)
- 固定提交：`fe6d6c2e8baa82187f4c96bbe042e43f96c05666`
- 文件：`data/idiom.json`
- 实际收录：30,895 则（以当前固定文件实数为准，不沿用上游 README 的历史数量）。
- 保留字段：word、pinyin、explanation、derivation、example、abbreviation。按词目去重，裁去两端空白。不自动编造或修订释义、出处与例句。
- 许可证：[MIT](../licenses/chinese-xinhua-MIT.txt)。上游说明数据由互联网收集整理。

## 诗词

- 项目：[chinese-poetry/chinese-poetry](https://github.com/chinese-poetry/chinese-poetry)
- 固定提交：`b8594f81a89752241442f2ce267d6f66f96704ee`
- 选用文件：`蒙学/tangshisanbaishou.json`、`宋词/宋词三百首.json`、`水墨唐诗/shuimotangshi.json`、`蒙学/qianjiashi.json`。
- 合并并按“作者 + 去标点正文”去重后：905 首。
- 使用 OpenCC 的 `t2s` 转为简体，保留篇名、作者、朝代、正文、文集；有 `prologue` 的条目保留为导读。移除正文中括号内的版本说明，避免把校注识别为诗句。组诗拆分为单篇。文本相同、篇名不同的条目保留首个篇名；不同正文异文可分别存在。
- 许可证：[MIT](../licenses/chinese-poetry-MIT.txt)。

## 重建词库

```sh
python3 -m venv .venv
.venv/bin/pip install opencc-python-reimplemented==0.1.7
.venv/bin/python scripts/fetch_data.py .cache/raw
.venv/bin/python scripts/prepare_data.py .cache/raw
node --test tests/*.test.js
```

下载脚本固定提交版本。繁简转换工具只在整理数据时使用，不进入网站运行环境。应用中的常见说法词表及检索排序代码为本项目编写。


## 猜词与汉字笔画（2026-12-03 新增）

- 玩法灵感：[幽幽子 bot 公开菜单](https://yuukabot.yunmengdu.cn/function/)、[词影规则](https://www.yunmengdu.cn/function/play/ciying)。规则和界面为本站独立实现，不包含 bot 源码、文档原文或图像。
- `arcade.json` 中的 201 则常见成语题池、38 组 Emoji 联想和 716 个英文常见答案由本站筛选整理。释义、出处、例句仍取上述原词库，不补造缺失内容。
- 英文合法猜词来自 [dwyl/english-words](https://github.com/dwyl/english-words) 的 `words_alpha.txt`，固定提交 `20f5cc9b3f0ccc8ce45d814c532b7c2031bba31c`；仅保留五个 ASCII 字母的词，转小写、去重、排序，共 15,921 个。保留 [Unlicense](../licenses/english-words-UNLICENSE.txt)。
- 汉字笔画来自官方 npm 包 [hanzi-writer-data@2.0.1](https://www.npmjs.com/package/hanzi-writer-data/v/2.0.1)，包文件 `https://registry.npmjs.org/hanzi-writer-data/-/hanzi-writer-data-2.0.1.tgz`；上游仓库 [chanind/hanzi-writer-data](https://github.com/chanind/hanzi-writer-data)，下载时仓库提交 `68d10a4b21150cae5e1ebbd223eed289cf32d90c`（包版本与仓库 HEAD 分别记录，不假设等同）。数据源自 [Make Me a Hanzi](https://github.com/skishore/makemeahanzi)，原始字形版权 Copyright (C) 1999 Arphic Technology Co., Ltd.。
- `strokes.json` 为 2026-12-03 转换结果：为四字成语用字选取 4,519 字的笔画中线，各笔按弧长重采样 8 个点并量化；为常见题池的 495 个字保留原 SVG 笔画路径。按中线形状与位置的平均距离近似比较，不等同于 bot 的算法或笔顺识别。转换说明也放在数据文件 `_meta` 中。
- 字形 / 笔画数据和转换结果整体遵循 [ARPHIC Public License](../licenses/ARPHICPL.TXT)，按原样提供且不附担保，可在同许可下自由获取、修改和再分发。完整修改文件随仓库公开，保留未改动许可证；独立游戏逻辑不是该字形数据的派生文件。

重建新增游戏数据（只需 Python 标准库）：

```sh
python3 scripts/prepare_arcade.py /path/to/hanzi-writer-data-2.0.1.tgz /path/to/words_alpha.txt
node --test tests/*.test.js
```

网站仅在进入字词游乐场时加载额外题池与笔画文件。
