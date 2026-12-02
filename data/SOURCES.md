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
