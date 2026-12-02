"""Prepare arcade datasets from an official hanzi-writer-data@2.0.1 npm tarball
and dwyl/english-words words_alpha.txt. See data/SOURCES.md.
Usage: python scripts/prepare_arcade.py /path/to/hanzi.tgz /path/to/words_alpha.txt
No third-party Python packages required.
"""
import json,tarfile,sys,re,math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
words='''画蛇添足 守株待兔 亡羊补牢 井底之蛙 刻舟求剑 掩耳盗铃 狐假虎威 叶公好龙 对牛弹琴 杯弓蛇影 滥竽充数 自相矛盾 买椟还珠 破釜沉舟 卧薪尝胆 望梅止渴 负荆请罪 三顾茅庐 草船借箭 完璧归赵 围魏救赵 纸上谈兵 指鹿为马 画龙点睛 四面楚歌 退避三舍 闻鸡起舞 凿壁偷光 悬梁刺股 囊萤映雪 一鸣惊人 一心一意 一帆风顺 一箭双雕 一举两得 一石二鸟 一日千里 一叶知秋 一目了然 一丝不苟 一言九鼎 七上八下 八仙过海 九牛一毛 十全十美 百发百中 千钧一发 万紫千红 春风得意 春暖花开 鸟语花香 风和日丽 山清水秀 山高水长 湖光山色 花好月圆 车水马龙 人山人海 门庭若市 川流不息 熙熙攘攘 络绎不绝 摩肩接踵 雪中送炭 锦上添花 助人为乐 乐善好施 同舟共济 众志成城 齐心协力 群策群力 风雨同舟 相濡以沫 聚精会神 全神贯注 专心致志 废寝忘食 孜孜不倦 持之以恒 锲而不舍 坚持不懈 水滴石穿 滴水穿石 百折不挠 厚积薄发 迎难而上 恍然大悟 茅塞顿开 豁然开朗 醍醐灌顶 得心应手 心想事成 马到成功 水到渠成 柳暗花明 峰回路转 苦尽甘来 绝处逢生 喜出望外 兴高采烈 欢天喜地 欣喜若狂 喜上眉梢 悲痛欲绝 黯然神伤 肝肠寸断 惊慌失措 手忙脚乱 措手不及 心急如焚 心平气和 泰然自若 从容不迫 临危不惧 镇定自若 宠辱不惊 高瞻远瞩 深谋远虑 未雨绸缪 居安思危 目光短浅 鼠目寸光 坐井观天 夜郎自大 自高自大 目中无人 虚怀若谷 大智若愚 自知之明 不耻下问 温故知新 学以致用 博学多才 才高八斗 学富五车 满腹经纶 妙笔生花 文思泉涌 入木三分 一针见血 开门见山 直言不讳 口蜜腹剑 笑里藏刀 阳奉阴违 表里如一 言行一致 一诺千金 出尔反尔 自欺欺人 欲盖弥彰 弄巧成拙 多此一举 徒劳无功 事半功倍 事倍功半 熟能生巧 举一反三 触类旁通 融会贯通 随机应变 因地制宜 因材施教 循序渐进 积少成多 聚沙成塔 积土成山 沧海桑田 瞬息万变 白云苍狗 变幻莫测 斗转星移 日新月异 万象更新 生机勃勃 朝气蓬勃 欣欣向荣 蒸蒸日上 锦绣前程 前程似锦 青出于蓝 后来居上 海阔天空 海纳百川 气象万千 波澜壮阔 气吞山河 气势磅礴 雷厉风行 风驰电掣 快马加鞭 画饼充饥 拔苗助长 守口如瓶 铁石心肠 眉飞色舞 沉鱼落雁 闭月羞花 鹤立鸡群 龙飞凤舞 虎头蛇尾 兔死狐悲 鸡犬不宁 鸦雀无声 万籁俱寂 走马观花 花言巧语 甜言蜜语'''.split()
emoji={
'画蛇添足':'🐍 ✍️ 🦶','守株待兔':'🌳 ⏳ 🐇','亡羊补牢':'🐑 🏃 🛠️','井底之蛙':'🕳️ 🐸','刻舟求剑':'🚣 📍 🗡️','掩耳盗铃':'🙉 🖐️ 🔔','狐假虎威':'🦊 🐯 👑','对牛弹琴':'🐂 🎹 🎶','杯弓蛇影':'🍷 🏹 🐍 👤','一箭双雕':'🏹 🦅 🦅','一石二鸟':'🪨 🐦 🐦','九牛一毛':'9️⃣ 🐂 1️⃣ 🪶','十全十美':'🔟 ✅ 🔟 🌸','鸟语花香':'🐦 🎶 🌸 👃','花好月圆':'🌸 👍 🌕','车水马龙':'🚗 💧 🐎 🐉','人山人海':'👥 ⛰️ 👥 🌊','雪中送炭':'❄️ 🎁 🔥','画龙点睛':'🐉 🖌️ 👁️','鹤立鸡群':'🦩 🐓 🐓 🐓','虎头蛇尾':'🐯 👤 🐍 🔚','兔死狐悲':'🐇 💀 🦊 😢','鸡犬不宁':'🐓 🐕 ⚡','鸦雀无声':'🐦 🤫 🔇','走马观花':'🐎 👀 🌸','画饼充饥':'🖌️ 🫓 🤤','拔苗助长':'🌱 🤏 ⬆️','守口如瓶':'🤐 🫙','铁石心肠':'🔩 🪨 ❤️','眉飞色舞':'🤨 🪽 💃','龙飞凤舞':'🐉 🪽 🦚 💃','花言巧语':'🌸 🗣️ 💬','一叶知秋':'1️⃣ 🍃 🍂','风雨同舟':'🌬️ 🌧️ 🚣','山清水秀':'⛰️ 💧 🌿','七上八下':'7️⃣ ⬆️ 8️⃣ ⬇️','百发百中':'💯 🏹 🎯','杯水车薪':'🥛 💧 🚗 🪵'}
entries={x['word']:x for x in json.loads((root/'data/idioms.json').read_text())}
words=list(dict.fromkeys(w for w in words if w in entries and len(entries[w]['pinyin'].split())==4))
english='''about above abuse actor acute adapt admit adopt adult after again agent agile agree ahead alarm album alert alike alive allow alone along alter amaze among angel anger angle angry apart apple apply arena argue arise armor array arrow aside asset audio audit avoid awake award aware badly baker basic beach began begin begun being below bench berry birth black blade blame blank blast blaze bleed blend bless blind blink block bloom board boast bonus boost booth bound brain brake brand brass brave bread break breed brick bride brief bring broad broke brown brush build built burst cable camel candy carry carve catch cause chain chair chalk champ charm chart chase cheap check cheek cheer chess chest chief child china choir civil claim class clean clear clerk click cliff climb clock close cloth cloud coach coast color could count court cover crack craft crane crash crawl crazy cream creek crest crime crisp cross crowd crown cruel crush curve cycle daily dairy dance dated dealt death debut decay delay delta dense depth diary digit diner dirty doubt dozen draft drain drama drank drawl drawn dream dress dried drift drill drink drive drown eager early earth eaten eight elder elect elite empty enemy enjoy enter entry equal error essay event every exact exist extra faint fairy faith false fancy fault favor feast fence ferry fetch fever field fiery fifth fifty fight final first flame flash fleet flesh float flood floor flour fluid flute focal focus force forge forth forty forum found frame frank fraud fresh fried front frost fruit fully funny giant given giver glass globe glory glove going grace grade grain grand grant grape graph grasp grass great green greet grief grind gross group grown guard guess guest guide guilt habit happy hardy haven heart heavy hence hobby honey honor horse hotel house human humor hurry ideal image imply inbox index inner input irony issue ivory jelly joint judge juice juicy known label labor large later laugh layer learn least leave legal lemon level light limit linen liver local lodge logic loose lover lower loyal lucky lunar lunch lying magic major maker mango maple march marry match maybe mayor meant medal media mercy merge merit merry metal meter might minor mixed model money month moral motor mount mouse mouth movie music naive nerve never newly night noble noise north novel nurse occur ocean offer often olive onion opera orbit order organ other ought outer owner panel panic paper party pasta patch pause peace peach pearl pedal penny phase phone photo piano piece pilot pitch pixel place plain plane plant plate plaza plead ploty point polar pound power press price pride prime print prior prize proof proud prove pulse pupil queen query quest quick quiet quite quote radar radio rainy raise rally ranch range rapid ratio reach react ready realm rebel refer reign relax relay renew reply reset resin retro rhyme rider ridge rifle right rigid risen river rival roast robin robot rocky roman rough round route royal rural sadly safer saint salad sales salty sandy sauce scale scare scene scent scope score scout screw sense serve seven shade shake shall shame shape share shark sharp sheet shelf shell shift shine shiny shirt shock shoot shore short shout shown sight silly since sixth sixty skill skirt skull slate sleep slice slide slope small smart smile smoke snack snake solar solid solve sorry sound south space spare speak speed spell spend spice split spoke spoon sport spray squad stack staff stage stain stair stake stand stare start state steam steel steep steer stern stick still stock stone stood store storm story stove strip stuck study stuff style sugar suite sunny super surge swear sweep sweet swift swing sword table taken taste teach thank their theme there thick thief thing think third those three threw throw tiger tight timer tired title toast today token tonal topic total touch tough tower trace track trade trail train trait trash treat trend trial tribe trick tried troop truck truly trust truth twice twist uncle under union unity until upper urban usage usual valid value valve video visit vital vivid voice voter waist watch water weary weird whale wheat wheel where which while white whole whose wider width witch woman women world worry worse worst worth would wound wrist write wrong wrote yield young youth zebra'''.split()
english=list(dict.fromkeys(w for w in english if len(w)==5))
valid=set(w.strip().lower() for w in Path(sys.argv[2]).read_text().splitlines() if re.fullmatch('[a-zA-Z]{5}',w.strip()))
english=[w for w in english if w in valid]
assets={'idioms':words,'emoji':{w:v for w,v in emoji.items() if w in entries},'englishAnswers':english,'englishWords':sorted(valid)}
(root/'data/arcade.json').write_text(json.dumps(assets,ensure_ascii=False,separators=(',',':')))
needed=set(''.join(words))
allchars=set(''.join(w for w in entries if len(w)==4))
def sample(points,n=8):
 lengths=[0.]
 for a,b in zip(points,points[1:]):lengths.append(lengths[-1]+math.dist(a,b))
 if not lengths[-1]:return [round(v/10.24) for _ in range(n) for v in points[0]]
 result=[];j=0
 for i in range(n):
  length=lengths[-1]*i/(n-1)
  while j<len(lengths)-2 and lengths[j+1]<length:j+=1
  t=(length-lengths[j])/(lengths[j+1]-lengths[j] or 1)
  result.extend(round((points[j][k]+t*(points[j+1][k]-points[j][k]))/10.24) for k in [0,1])
 return result
strokes={"_meta":{"source":"hanzi-writer-data@2.0.1 / Make Me a Hanzi","copyright":"Copyright (C) 1999 Arphic Technology Co., Ltd.","license":"ARPHIC Public License; see ../licenses/ARPHICPL.TXT","modified":"2026-12-03: selected idiom characters, retained target stroke SVG paths, resampled and quantized medians to eight points per stroke for approximate comparison.","warranty":"Provided as is without warranty; freely redistributable under the ARPHIC Public License."}}
with tarfile.open(sys.argv[1]) as tar:
 for member in tar.getmembers():
  name=Path(member.name).name
  if len(name)!=6 or not name.endswith('.json') or name[0] not in allchars:continue
  data=json.load(tar.extractfile(member));char=name[0]
  strokes[char]={'f':[sample(m) for m in data['medians']]}
  if char in needed:strokes[char]['p']=data['strokes']
words=[w for w in words if all(c in strokes and 'p' in strokes[c] for c in w)]
assets['idioms']=words
(root/'data/arcade.json').write_text(json.dumps(assets,ensure_ascii=False,separators=(',',':')))
(root/'data/strokes.json').write_text(json.dumps(strokes,ensure_ascii=False,separators=(',',':')))
print('answer idioms',len(words),'emoji',len(assets['emoji']),'English answers',len(english),'valid English guesses',len(valid),'stroke characters',len(strokes),'paths',sum('p' in x for x in strokes.values()))
