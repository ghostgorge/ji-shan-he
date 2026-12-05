// 故事主线、风物志（传统文化知识）、风之短签。

// ---------------------------------------------------------------- 明线：寄往海边的书，共七折
// 每一折对应一位画中人；补全一折，就在手账上盖一枚朱印。
export const CHAPTERS = [
  { id: 'woodcutter', n: '第一折', title: '松林 · 烟斗里的火', goal: '在林间寻回“暮橘”，为樵夫点亮烟斗', where: 'forest',
    who: '拾柴的老樵夫', bio: '六十多岁，守这片松林四十年。嗓子沙哑，话少，心热。只砍枯枝，说林子是借给人的。烟斗是那个小丫头在庙会上给他挑的，他抽了十几年，烟嘴都磨亮了。她每年冬天给他画一张林子的画，今年还没收到。' },
  { id: 'messenger', n: '第二折', title: '河谷 · 被风吹散的信', goal: '在送信少年身旁按 F 召风，把信吹回他怀里', where: 'valley',
    who: '送信的少年', bio: '十四五岁，跑山路送信，急性子，说话像倒豆子。爷爷是山那边古驿的老驿丞。送的第一封信，就是那个七岁小姑娘写给她爹的。梦想是把信送到比海还远的地方。' },
  { id: 'painter', n: '第三折', title: '石桥 · 没有颜色的桥', goal: '把松林里的“松绿”带给桥头写生的哑女', where: 'bridge',
    who: '桥上写生的哑女', bio: '二十出头，生来不会说话，用画说话。天天坐在石桥上画同一座桥，说每天的桥都不一样。是那个小姑娘的第一个画画老师，教她“先看三遍，再画一遍”。' },
  { id: 'scholar', n: '第四折', title: '木亭 · 空白的书页', goal: '采下湖波里的“黛青”，交给晒书的老先生', where: 'lake',
    who: '晒书的老先生', bio: '七十多岁，在村里教了一辈子书，咬文嚼字，开口就念诗。每逢晴天把一箱箱旧书搬到湖边木亭里晒。小姑娘识字是跟他学的，也是他书里的一张插画，让她想去看看海那边。' },
  { id: 'zither', n: '第五折', title: '水榭 · 断了的一根弦', goal: '在湖边拾得蛙鸣、石泉、风铃三种声音，带给琴师', where: 'waterside',
    who: '断弦的琴师', bio: '三十来岁，温和，说话轻，句子里带着节拍。在湖边水榭里弹琴，说水也会跟着和。她出远门那天，他弹了一曲《阳关三叠》送她，约好她回来时弹欢快的。' },
  { id: 'granny', n: '第六折', title: '村落 · 灯笼上的画', goal: '采下村口枫叶的“朱红”，为阿婆的灯笼补画', where: 'village',
    who: '做灯的阿婆', bio: '七十多岁，村里做灯笼的手艺人，热心肠，爱唠叨，把村里的孩子都当自己的孙子。那丫头是她看着长大的。她走那天，阿婆领着全村人提灯从村口送到渡口。' },
  { id: 'father', n: '第七折', title: '楼阁 · 海边的一盏灯', goal: '登上临海楼阁的露台，为望海的老人点灯', where: 'tower',
    who: '望海的老人', bio: '她的父亲，海边楼阁的守灯人，六十多岁，话很少。会糊灯，也会画灯，画灯总是先落同一笔。几十年来楼阁上的灯没灭过一夜，渔船起雾时都看它回港。女儿出门那天，他给她披上一件赭金色的小斗篷。' },
];

// ---------------------------------------------------------------- 风物志
// img：{ s: 图集路径, c: 列数, r: 行数, f: [列, 行] } 或 { file }
const B = 'assets/build/';
const CX = (name) => ({ file: `${B}cx/${name}.png` });
const SHEET = (s, c, r, f) => ({ s: `${B}${s}`, c, r, f });

export const CATEGORIES = { garden: '园林与风水', craft: '器物与习俗', fair: '庙会与戏曲', water: '水乡风物', mountain: '山居秋事', winter: '冬至与年俗', motif: '纹样', life: '生灵', plant: '草木' };

export const LORE = {
  // 园林与风水
  beishan: { cat: 'garden', title: '背山面水', img: CX('taihu'), text: '传统村落选址讲究“负阴抱阳、背山面水”：北面有山挡住冬天的寒风，南面开阔，阳光充足，门前有水滋养田地。这一卷里的村落，正坐在山的怀抱里，面朝湖水。' },
  qujing: { cat: 'garden', title: '曲径通幽', img: CX('stream'), text: '出自唐代常建的诗句“曲径通幽处，禅房花木深”。园林里的小路有意修得曲折，让人走一步换一景，不叫人一眼看尽，越往里走越觉得深远。' },
  jiejing: { cat: 'garden', title: '借景', img: CX('sail_a'), text: '明代造园家计成在《园冶》中说“园林巧于因借”。把园外的远山、湖光、海天“借”到眼前，园子虽小，气象却大。观海台上望见的帆影，就是借来的景。' },
  kuangjing: { cat: 'garden', title: '框景', img: SHEET('props/hex_pavilion.png', 1, 1, [0, 0]), text: '用门洞、窗格、亭柱把风景框起来，像在墙上挂了一幅画。站在亭中往外看，柱与檐就是画框。' },
  zhaobi: { cat: 'garden', title: '照壁', img: SHEET('b2/interact/foldables.png', 2, 5, [1, 1]), text: '照壁是立在院门里外的一堵独立短墙，挡住外人直视院内的目光，也有“挡煞聚气”的寓意。照壁上常画松鹤、花鸟，进门先见一幅画。' },
  tingbu: { cat: 'garden', title: '汀步', img: CX('pebbles_b'), text: '在浅水里放一块块平整的踏石，人踩着石头过溪，叫作“汀步”。它比桥更贴近水面，走过时能看见脚下的游鱼和水草，是园林里亲近水的一种做法。' },
  shuikou: { cat: 'garden', title: '水口', img: CX('stream'), text: '“水口”是村落里水流进出的地方。古人认为来水要曲、去水要缓，常在水口种树、架桥、修亭，把好风水“锁”在村里。' },
  huxin: { cat: 'garden', title: '一池三山', img: CX('stone_lantern'), text: '秦汉以来，皇家园林常在水中筑岛，象征传说中的东海仙山蓬莱、方丈、瀛洲，称作“一池三山”。小小一座湖心岛，也是这个意思。' },
  ting: { cat: 'garden', title: '亭', img: SHEET('props/hex_pavilion.png', 1, 1, [0, 0]), text: '“亭者，停也。”亭是供人停下来歇脚、看景的小建筑，常建在山顶、水边和路口，最能点出一处风景的精神。' },
  xie: { cat: 'garden', title: '榭', img: SHEET('props/water_pavilion.png', 1, 1, [0, 0]), text: '榭是建在水边或伸进水里的敞屋，四面通透，借水面的开阔和倒影取景。夏天坐在榭里，风从水上吹来，格外凉爽。' },
  lou: { cat: 'garden', title: '楼阁', img: SHEET('props/tower.png', 1, 1, [0, 0]), text: '两层以上的建筑称楼阁，用来登高望远。古人爱在临水处建楼，岳阳楼、滕王阁、黄鹤楼都因诗文而闻名。' },
  gongqiao: { cat: 'garden', title: '石拱桥', img: { file: `${B}b3/bridge_full.png` }, text: '石拱桥用拱形把重量分散到两岸，非常坚固。桥洞和水中倒影合成一个圆，古人形容为“虹卧碧波”。隋代的赵州桥至今已有一千四百多年。' },
  taihu: { cat: 'garden', title: '太湖石与叠山', img: CX('taihu'), text: '太湖石产自太湖，以“瘦、皱、漏、透”为美。园林里用石头叠成假山，在方寸之地造出山林的意趣，称作“叠山”。' },
  // 器物与习俗
  denglong: { cat: 'craft', title: '灯笼', img: CX('red_lantern'), text: '红灯笼象征团圆喜庆。元宵节赏灯、挂灯的习俗已流传一千多年，“东风夜放花千树”写的就是灯会的盛景。' },
  fengche: { cat: 'craft', title: '纸风车', img: SHEET('b2/interact/paintables.png', 4, 5, [3, 0]), text: '纸风车是孩子们最爱的玩具，风一吹就转。老北京的庙会上，风车常配着小鼓，寓意“转来好运”。' },
  fengzheng: { cat: 'craft', title: '风筝（纸鸢）', img: SHEET('b2/interact/paintables.png', 4, 5, [1, 1]), text: '风筝古称“纸鸢”。清明前后春风正好，人们放风筝，放高后剪断线，让它带走一年的晦气。' },
  huachuang: { cat: 'craft', title: '花窗', img: SHEET('b2/interact/paintables.png', 4, 5, [1, 3]), text: '园林的墙上常开花窗，用木条或砖瓦拼出图案。隔着花窗看过去，两边的景色若隐若现，叫作“隔而不断”。' },
  zhihe: { cat: 'craft', title: '纸鹤', img: SHEET('b2/interact/paintables.png', 4, 5, [3, 3]), text: '折一只纸鹤，寄托一份心愿。鹤在中国传统中象征长寿与高洁，常与松树一同出现在画里。' },
  lanran: { cat: 'craft', title: '蓝印花布', img: SHEET('b2/interact/paintables.png', 4, 5, [3, 2]), text: '用蓼蓝等植物做染料，在布上刮上防染浆，染好后洗去浆，留下蓝底白花。这是江南民间常见的印染手艺。' },
  hedeng: { cat: 'craft', title: '放河灯', img: SHEET('b2/interact/river_lanterns.png', 4, 5, [1, 0]), text: '中元节和上元节有放河灯的习俗：把点亮的莲花灯放进水里，任它漂远，寄托对亲人的思念和祝福。' },
  piying: { cat: 'craft', title: '皮影戏', img: SHEET('b2/interact/shadow_play.png', 4, 2, [1, 0]), text: '皮影戏用灯光把皮革刻成的人物投在白幕上，艺人一边操纵一边唱，讲出一整个故事。它已有两千多年历史，是人类非物质文化遗产。' },
  guqin: { cat: 'craft', title: '古琴', img: SHEET('b2/items/gifts.png', 4, 2, [3, 0]), text: '古琴有七根弦，又称“瑶琴”，位列“琴棋书画”之首。琴声清淡悠远，古人以琴修身养性，“高山流水”就是关于琴与知音的故事。' },
  wenfang: { cat: 'craft', title: '文房四宝', img: SHEET('b2/items/gifts.png', 4, 2, [2, 0]), text: '笔、墨、纸、砚合称“文房四宝”。毛笔以兽毛为锋，可粗可细，写字作画都离不开它。' },
  shishi: { cat: 'craft', title: '石狮', img: CX('stone_lion'), text: '门前常放一对石狮守护家宅：左边的雄狮脚踩绣球，右边的雌狮护着小狮子，寓意镇宅平安、子孙绵延。' },
  shimo: { cat: 'craft', title: '石磨', img: CX('millstone'), text: '两块圆石相叠，推动上面一扇转动，就能把麦子、黄豆磨成粉浆。石磨是农家每天都离不开的器具。' },
  shuigang: { cat: 'craft', title: '水缸', img: CX('water_jar'), text: '院子里的大水缸可以储水、养鱼、种荷花，旧时也用来防火，称作“太平缸”。' },
  fengling: { cat: 'craft', title: '风铃（檐铃）', img: CX('wind_chime'), text: '挂在屋檐和塔角的铃铛，风过铃响，叮叮当当。古人认为铃声能驱散不祥，也提醒人们风的到来。' },
  tuoyin: { cat: 'craft', title: '拓印', img: SHEET('cx/rubbings.png', 4, 2, [0, 0]), text: '把湿纸覆在碑刻上，用拓包蘸墨轻轻拍打，石上的纹样和文字就“印”到了纸上。拓片是保存碑刻最古老的方法之一。' },
  yinzhang: { cat: 'craft', title: '印章', img: CX('seal_square'), text: '书画作品上的朱红印章，是作者的落款和信物。印章有方有圆，也有葫芦形的“闲章”，刻上一句喜欢的话。' },
  jieqi: { cat: 'craft', title: '二十四节气', img: { file: `${B}b2/concept/solar_qingming.jpg` }, text: '古人根据太阳一年中的位置，把一年分成二十四个节气，用来安排农事和生活。2016 年，二十四节气被列入联合国人类非物质文化遗产名录。' },
  chuiyan: { cat: 'craft', title: '炊烟', img: CX('chimney'), text: '“暖暖远人村，依依墟里烟。”陶渊明笔下的炊烟，是村落里最温暖的风景：有烟，就有人家，就有饭香。' },
  // 纹样（拓印）
  yunwen: { cat: 'motif', title: '云纹', img: SHEET('cx/rubbings.png', 4, 2, [0, 0]), text: '如意的云头一卷一卷，称作“祥云”，寓意吉祥如意、步步高升。' },
  shuibo: { cat: 'motif', title: '水波纹', img: SHEET('cx/rubbings.png', 4, 2, [1, 0]), text: '一层层叠起的水波，象征生生不息、源远流长。' },
  huiwen: { cat: 'motif', title: '回纹', img: SHEET('cx/rubbings.png', 4, 2, [2, 0]), text: '由横竖短线折绕而成，连绵不断，民间叫它“富贵不断头”，常用在门窗和器物的边缘。' },
  lianwen: { cat: 'motif', title: '莲纹', img: SHEET('cx/rubbings.png', 4, 2, [3, 0]), text: '莲花“出淤泥而不染”，象征清廉高洁，也常寓意连年有余。' },
  hewen: { cat: 'motif', title: '鹤纹', img: SHEET('cx/rubbings.png', 4, 2, [0, 1]), text: '仙鹤寓意长寿，与松树相配，便是“松鹤延年”。' },
  songwen: { cat: 'motif', title: '松纹', img: SHEET('cx/rubbings.png', 4, 2, [1, 1]), text: '松树四季常青，与竹、梅并称“岁寒三友”，象征坚贞与长寿。' },
  qiaowen: { cat: 'motif', title: '桥纹', img: SHEET('cx/rubbings.png', 4, 2, [2, 1]), text: '桥连起两岸，寓意沟通、团聚与顺遂。' },
  langhua: { cat: 'motif', title: '海水江崖', img: SHEET('cx/rubbings.png', 4, 2, [3, 1]), text: '海浪拍打山崖，常绣在龙袍下摆，寓意“福山寿海”、江山稳固。' },
  // 生灵
  squirrel: { cat: 'life', title: '松鼠', img: SHEET('cx/creatures_a.png', 4, 5, [0, 0]), text: '松鼠住在松林里，秋天会把松子埋进土里过冬。忘了挖出来的松子，第二年就长成了新的小松树。' },
  egret: { cat: 'life', title: '白鹭', img: SHEET('cx/creatures_a.png', 4, 5, [0, 1]), text: '“两个黄鹂鸣翠柳，一行白鹭上青天。”白鹭常在浅水里单脚站着，等小鱼游过。' },
  cat: { cat: 'life', title: '狸猫', img: SHEET('cx/creatures_a.png', 4, 5, [0, 3]), text: '中国人养猫已有两千多年。宋代诗人陆游养了好几只猫，还写诗说“我与狸奴不出门”。' },
  firefly: { cat: 'life', title: '萤火虫', img: SHEET('cx/creatures_a.png', 4, 5, [0, 4]), text: '晋代车胤家贫，夏夜捉萤火虫装进纱袋照明读书，这就是“囊萤夜读”的故事。' },
  crab: { cat: 'life', title: '螃蟹', img: SHEET('cx/creatures_b.png', 4, 5, [0, 0]), text: '螃蟹横着走路，退潮后的潮池里常能找到它们。秋天“持螯赏菊”，是古人的雅事。' },
  snail: { cat: 'life', title: '蜗牛', img: SHEET('cx/creatures_b.png', 4, 5, [0, 1]), text: '蜗牛背着自己的小屋慢慢走，雨后最常出来。慢一点，也能走到远方。' },
  butterfly: { cat: 'life', title: '蝴蝶', img: SHEET('cx/creatures_b.png', 4, 5, [0, 2]), text: '庄子梦见自己变成蝴蝶，醒来后不知是自己梦见了蝴蝶，还是蝴蝶梦见了自己，这就是“庄周梦蝶”。' },
  koi: { cat: 'life', title: '锦鲤', img: SHEET('cx/creatures_b.png', 4, 5, [0, 3]), text: '鱼与“余”同音，“年年有余”；鲤鱼跃过龙门，便化而为龙，比喻努力后的飞跃。' },
  sparrow: { cat: 'life', title: '麻雀', img: SHEET('cx/creatures_b.png', 4, 5, [0, 4]), text: '麻雀在屋檐下安家，是村落里最常见的邻居，清晨叽叽喳喳，把人叫醒。' },
  // 草木（落叶标本）
  leaf_pine: { cat: 'plant', title: '松针', img: SHEET('cx/leaves.png', 4, 3, [0, 0]), text: '松、竹、梅不怕严寒，合称“岁寒三友”。松针两两成束，冬天也不落。' },
  leaf_maple: { cat: 'plant', title: '枫叶', img: SHEET('cx/leaves.png', 4, 3, [1, 0]), text: '“停车坐爱枫林晚，霜叶红于二月花。”深秋的枫叶被霜一打，红得比春花还艳。' },
  leaf_ginkgo: { cat: 'plant', title: '银杏叶', img: SHEET('cx/leaves.png', 4, 3, [2, 0]), text: '银杏是两亿多年前就有的“活化石”，叶子像一把小扇子，秋天满树金黄。' },
  leaf_willow: { cat: 'plant', title: '柳叶', img: SHEET('cx/leaves.png', 4, 3, [3, 0]), text: '“柳”与“留”同音，古人送别时折柳相赠，表示挽留与思念。' },
  leaf_bamboo: { cat: 'plant', title: '竹叶', img: SHEET('cx/leaves.png', 4, 3, [0, 1]), text: '竹子空心有节，象征虚心与气节。过年时贴“竹报平安”，是报平安的家书。' },
  leaf_peach: { cat: 'plant', title: '桃花瓣', img: SHEET('cx/leaves.png', 4, 3, [1, 1]), text: '陶渊明写的“桃花源”，是一处与世无争的美好地方。“桃之夭夭，灼灼其华”出自《诗经》。' },
  leaf_reed: { cat: 'plant', title: '芦苇穗', img: SHEET('cx/leaves.png', 4, 3, [2, 1]), text: '“蒹葭苍苍，白露为霜。”蒹葭就是芦苇，秋天水边一片银白。' },
  leaf_lotus: { cat: 'plant', title: '莲瓣', img: SHEET('cx/leaves.png', 4, 3, [3, 1]), text: '“接天莲叶无穷碧，映日荷花别样红。”荷花、莲子、莲藕都来自同一株植物。' },
  leaf_seaweed: { cat: 'plant', title: '海藻', img: SHEET('cx/leaves.png', 4, 3, [0, 2]), text: '潮水退去，礁石上留下一缕缕海藻，是海边人家晒干入菜的海味。' },
  leaf_osmanthus: { cat: 'plant', title: '桂花', img: SHEET('cx/leaves.png', 4, 3, [1, 2]), text: '八月桂花香。古人把考中科举称为“蟾宫折桂”，桂花也成了美好前程的象征。' },
  leaf_persimmon: { cat: 'plant', title: '柿叶', img: SHEET('cx/leaves.png', 4, 3, [2, 2]), text: '柿子谐音“事”，“柿柿如意”就是事事如意。古人还用柿叶练字，称作“柿叶临书”。' },
  leaf_buckeye: { cat: 'plant', title: '七叶树叶', img: SHEET('cx/leaves.png', 4, 3, [3, 2]), text: '七叶树一枝长着七片叶子，常种在寺庙里，夏天开出塔一样的白花。' },
  // —— 卷二 · 水乡
  wupeng: { cat: 'water', title: '乌篷船', img: SHEET('b4/ch2/boats.png', 4, 2, [0, 0]), text: '江南水乡的小船，船篷用竹篾编成、刷上黑漆，所以叫“乌篷”。船娘站在船尾用一支长橹摇船，船就在窄窄的河道里轻轻滑过。鲁迅笔下的绍兴，处处都是乌篷船。' },
  shuixiang: { cat: 'water', title: '小桥流水人家', img: { file: `${B}b4/memory/ch2_key.jpg` }, text: '江南水乡“以水为街、以桥为路”：河道穿过镇子，两岸是粉墙黛瓦的人家，家家门口有石阶通到水边。元代马致远写“小桥流水人家”，说的就是这样的景致。' },
  hebutou: { cat: 'water', title: '河埠头', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [0, 3]), text: '从人家门口一级级伸进河里的石台阶叫“河埠头”。早上淘米、洗菜、洗衣，傍晚泊船上岸，邻里在这里碰面聊天，是水乡最热闹的地方。' },
  cansang: { cat: 'water', title: '蚕桑', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [1, 0]), text: '中国是最早养蚕缫丝的国家，传说黄帝的妻子嫘祖教人养蚕。蚕宝宝吃桑叶长大，吐丝结茧；江南人家春天“采桑养蚕”，一年的衣食都靠它。' },
  saosi: { cat: 'water', title: '缫丝', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [3, 0]), text: '把蚕茧放进热水里，找出丝头，几根并成一股，绕到丝车上，叫“缫丝”。一只蚕茧的丝能抽出一千多米长。丝绸由此织成，沿着丝绸之路传到了远方。' },
  zharan: { cat: 'water', title: '扎染', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [2, 1]), text: '把白布用线扎紧、缝起，再放进染缸里，被扎住的地方染不上色，解开后就留下一朵朵白花。扎染古称“绞缬”，每一块布的花纹都不一样。' },
  dianlan: { cat: 'water', title: '靛蓝', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [0, 1]), text: '从蓼蓝、板蓝等植物里提取的蓝色染料叫靛蓝。“青，取之于蓝，而青于蓝”，荀子这句话说的就是靛蓝染布：颜色来自蓝草，却比蓝草更深。' },
  youzhisan: { cat: 'water', title: '油纸伞', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [3, 1]), text: '油纸伞以竹为骨、以皮棉纸为面，刷上桐油防水，伞面常画梅花、山水。“伞”谐音“散”，又因为有多根伞骨，古人也拿它比喻“多子”。' },
  pingtan: { cat: 'water', title: '苏州评弹', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [2, 2]), text: '评弹是评话和弹词的合称：先生们一人或两人，怀抱三弦、琵琶，用吴语说一段、唱一段，一部书能连说好几个月。茶馆里一壶茶、一张票，就能听上一下午。' },
  sanxian: { cat: 'water', title: '三弦', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [2, 2]), text: '三弦琴身方圆、蒙着蟒皮，长柄上只有三根弦，没有品位，靠手指在弦上滑动找音，音色浑厚又带点沙哑，是评弹、大鼓书里离不开的伴奏乐器。' },
  chaguan: { cat: 'water', title: '茶馆', img: { file: `${B}b4/ch2/teahouse.png` }, text: '旧时的茶馆是镇上的“客厅”：早茶谈生意，午后听书，晚上说新闻。一张八仙桌、几只盖碗，人情世故都泡在茶里。' },
  biluochun: { cat: 'water', title: '碧螺春', img: SHEET('b4/ch3/teas.png', 6, 2, [0, 0]), text: '碧螺春产自苏州太湖边的洞庭山，茶叶卷曲如螺、满披白毫，冲泡后“铜丝条，螺旋形，浑身毛，一嫩三鲜”。传说康熙南巡时尝了此茶，赐名“碧螺春”。' },
  dianjing: { cat: 'water', title: '画龙点睛', img: SHEET('b4/ch2/interact_ch2.png', 4, 4, [1, 2]), text: '南朝画家张僧繇在金陵安乐寺的墙上画了四条龙，却不画眼睛，说“点了眼睛，龙就飞走了”。人们不信，他便点了两条，顷刻雷电破壁，两条龙乘云而去。后来用“画龙点睛”比喻关键处的一笔。' },
  wenrenhua: { cat: 'water', title: '文人画', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [3, 2]), text: '文人画讲究“诗书画印”合为一体，不求画得像，而求画出心里的意境。王维“诗中有画，画中有诗”，被后人奉为文人画的始祖。' },
  duanwu: { cat: 'water', title: '端午', img: { file: `${B}b2/concept/solar_duanwu.jpg` }, text: '农历五月初五是端午节。相传爱国诗人屈原在这一天投汨罗江，百姓划船去救、往江里投粽子，后来就有了赛龙舟、吃粽子的习俗。端午节是第一个入选人类非物质文化遗产的中国节日。' },
  longzhou: { cat: 'water', title: '龙舟竞渡', img: SHEET('b4/ch2/dragon_boat.png', 1, 1, [0, 0]), text: '龙舟船头雕着龙头，船身画满鳞片。几十名桨手跟着船头的鼓点齐齐划桨，鼓声越急，船就越快。岸上锣鼓喧天，“龙舟竞渡”是端午最热闹的一幕。' },
  zongzi: { cat: 'water', title: '粽子', img: SHEET('b4/ch2/zongzi_game.png', 4, 1, [3, 0]), text: '用粽叶裹上糯米，包成三角或四角，再用彩线扎紧煮熟，就是粽子。北方爱吃甜的红枣粽，南方爱吃咸的肉粽，“甜咸之争”从古吵到今。' },
  aicao: { cat: 'water', title: '艾草与菖蒲', img: SHEET('b4/ch2/props_water_town.png', 4, 4, [0, 3]), text: '端午时节天气湿热，人们在门口插上艾草和菖蒲。菖蒲的叶子像剑，叫“蒲剑”；艾草气味浓烈，能驱蚊虫。“清明插柳，端午插艾”，是防病健身的老习俗。' },
  wucaisheng: { cat: 'water', title: '五彩绳与香囊', img: SHEET('b4/ch2/duanwu_items.png', 4, 2, [0, 0]), text: '端午给孩子手腕上系五彩丝线，叫“长命缕”，青、红、白、黑、黄五色对应五方，寓意辟邪纳福；胸前再挂一只绣花香囊，里面装着香草。' },
  // —— 卷三 · 山
  liudacha: { cat: 'mountain', title: '六大茶类', img: SHEET('b4/ch3/teas.png', 6, 2, [0, 1]), text: '按制作方法和发酵程度，中国茶分为绿、白、黄、青（乌龙）、红、黑六大类。同一片茶叶，经过杀青、萎凋、揉捻、发酵、干燥的不同组合，就有了六种颜色与滋味。' },
  caicha: { cat: 'mountain', title: '采茶', img: { file: `${B}b4/ch3/tea_pavilion.png` }, text: '清明前后采的“明前茶”最嫩，讲究“一芽一叶”或“一芽两叶”。采茶要用指尖轻轻提起，不能用指甲掐，免得伤了嫩芽。' },
  titian: { cat: 'mountain', title: '梯田', img: SHEET('b4/ch3/terraces.png', 1, 1, [0, 0]), text: '山民在山坡上一层层修出田埂，蓄水种稻，从山脚一直叠到山顶，叫梯田。云南红河的哈尼梯田已经耕作了一千三百多年，是世界文化遗产。' },
  daocaoren: { cat: 'mountain', title: '稻草人', img: SHEET('b4/ch3/interact_ch3.png', 4, 4, [1, 0]), text: '秋天稻子熟了，鸟雀来偷吃，农人就用稻草扎一个人，穿上旧衣、戴上斗笠立在田里，风一吹，衣袖飘动，鸟雀就不敢靠近。' },
  diaojiaolou: { cat: 'mountain', title: '吊脚楼', img: { file: `${B}b4/ch3/stilt_house.png` }, text: '山区人家把房子的前半截用木柱撑在坡上，后半截靠在山上，叫吊脚楼。楼下通风防潮，可以养牲口、堆柴草；楼上住人，推窗就是一片山。' },
  douli: { cat: 'mountain', title: '斗笠蓑衣', img: SHEET('b4/ch3/props_mountain.png', 4, 4, [1, 1]), text: '“青箬笠，绿蓑衣，斜风细雨不须归。”斗笠用竹篾和箬叶编成，蓑衣用棕丝编成，是旧时农人、渔人的雨具。' },
  zhandao: { cat: 'mountain', title: '栈道', img: SHEET('b4/ch3/plank_road.png', 2, 1, [1, 0]), text: '在悬崖上凿孔，插进横木，再铺上木板，就成了栈道。秦汉时“栈道千里，通于蜀汉”；“明修栈道，暗度陈仓”的故事，说的就是这样的路。' },
  chamagudao: { cat: 'mountain', title: '茶马古道', img: SHEET('b4/ch3/horses.png', 4, 3, [0, 0]), text: '茶马古道是西南山区以马帮驮运茶叶、盐巴和布匹的商路，从云南、四川一直通到西藏，再往南亚去。路窄坡陡，全靠骡马一步步踩出来。' },
  mabang: { cat: 'mountain', title: '马帮', img: SHEET('b4/ch3/bells.png', 4, 2, [2, 0]), text: '马帮由“马锅头”带领，头骡挂着大铜铃，远远听见铃声，对面的马帮就知道要让路。几十匹骡马一走就是几个月，风餐露宿，生死相托。' },
  yizhan: { cat: 'mountain', title: '驿站', img: { file: `${B}b4/ch3/post_station.png` }, text: '古代每隔几十里设一个驿站，供传递公文的驿卒换马、歇脚。“一骑红尘妃子笑，无人知是荔枝来”，靠的就是一站接一站的驿马。' },
  hongyan: { cat: 'mountain', title: '鸿雁传书', img: SHEET('b4/ch3/geese.png', 4, 3, [0, 0]), text: '西汉苏武出使匈奴被扣，在北海牧羊十九年。汉使对单于说，天子打猎射下一只大雁，雁足上系着苏武的信。从此“鸿雁”就成了书信的代称。' },
  zhonggu: { cat: 'mountain', title: '晨钟暮鼓', img: SHEET('b4/ch3/bells.png', 4, 2, [0, 0]), text: '寺院里早晨敲钟、傍晚击鼓，报时也提醒人修行。钟声悠长，能传出很远，“姑苏城外寒山寺，夜半钟声到客船”。' },
  yinxing: { cat: 'mountain', title: '寺院银杏', img: SHEET('b4/ch3/props_mountain.png', 4, 4, [1, 2]), text: '银杏是从恐龙时代活下来的古老树种，寿命极长。许多寺院前都有千年银杏，秋天满树金黄，落叶铺满石阶。' },
  yunhai: { cat: 'mountain', title: '云海', img: SHEET('b4/ch3/cloud_sea_front.png', 1, 1, [0, 0]), text: '雨后放晴，山谷里的雾气积在山腰以下，站在山顶往下看，云像海一样翻涌，山峰像海里的岛。黄山、峨眉的云海最有名。' },
  chongyang: { cat: 'mountain', title: '重阳登高', img: SHEET('b4/ch3/props_mountain.png', 4, 4, [0, 3]), text: '农历九月初九是重阳节，人们登高望远、插茱萸、赏菊、饮菊花酒。“遥知兄弟登高处，遍插茱萸少一人。”重阳也是敬老的节日。' },
  zhongqiu: { cat: 'mountain', title: '中秋', img: { file: `${B}b2/concept/solar_zhongqiu.jpg` }, text: '农历八月十五，月亮最圆，象征团圆。人们赏月、拜月、吃月饼，远在他乡的人望着同一轮月亮思念家人。“但愿人长久，千里共婵娟。”' },
  yuebing: { cat: 'mountain', title: '月饼', img: SHEET('b4/ch3/mooncake_game.png', 4, 1, [3, 0]), text: '月饼本是中秋拜月的供品，后来成了团圆的象征。木模上刻着花纹，一压一扣，饼面就印上吉祥图案；“小饼如嚼月，中有酥和饴”，苏东坡也爱吃。' },
  kongmingdeng: { cat: 'mountain', title: '孔明灯', img: SHEET('b4/ch3/interact_ch3.png', 4, 4, [1, 2]), text: '孔明灯用竹篾和纸糊成，底下点火，热气让它升上天。相传是诸葛亮被围时用来传递求救信号的。后来人们在灯上写下心愿，放飞祈福。' },
  tuerye: { cat: 'mountain', title: '兔儿爷', img: SHEET('b4/ch3/mid_autumn_items.png', 4, 2, [0, 0]), text: '兔儿爷是老北京中秋节的泥塑玩具：兔首人身，金盔红袍，有的骑虎、有的骑鹿。传说月宫玉兔曾下凡为百姓治病，人们便塑了它的像来供奉。' },
  guihua: { cat: 'mountain', title: '桂花', img: SHEET('b4/ch3/props_mountain.png', 4, 4, [3, 2]), text: '桂花在中秋前后盛开，香飘十里。传说月亮里有一棵桂树，吴刚每天砍它，砍了又长。“桂子月中落，天香云外飘。”' },
  // —— 卷四 · 归
  dongzhi: { cat: 'winter', title: '冬至', img: { file: `${B}b2/concept/solar_dongzhi.jpg` }, text: '冬至是一年中白天最短、黑夜最长的一天，从这天起白天一天天变长。古人说“冬至大如年”，北方吃饺子，南方吃汤圆，一家人围在一起过节。' },
  jiujiu: { cat: 'winter', title: '九九消寒图', img: { file: `${B}b4/ch4/nine_nine_chart.png` }, text: '从冬至起数九，九九八十一天后春暖花开。人们画一枝素梅，共八十一瓣，每天染红一瓣，花瓣染完，春天就到了，这叫“九九消寒图”。' },
  jiaozi: { cat: 'winter', title: '饺子', img: SHEET('b4/ch4/dumplings_game.png', 4, 1, [3, 0]), text: '饺子形如元宝，寓意招财进宝。传说东汉医圣张仲景在冬至用面皮包着祛寒的药材煮给穷人吃，治好了大家冻伤的耳朵，所以又有“冬至不端饺子碗，冻掉耳朵没人管”的说法。' },
  laba: { cat: 'winter', title: '腊八粥', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [2, 2]), text: '腊月初八喝腊八粥，用米、豆、枣、栗等八样东西熬成。“过了腊八就是年”，腊八一到，家家户户就开始忙年了。' },
  weilu: { cat: 'winter', title: '围炉', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [3, 2]), text: '冬夜里一家人围着炭火盆，烤栗子、煨红薯、温一壶酒。白居易问朋友：“晚来天欲雪，能饮一杯无？”说的就是围炉夜话的暖意。' },
  hanjiang: { cat: 'winter', title: '寒江独钓', img: { file: `${B}b4/ch4/bridge_back_winter.png` }, text: '“千山鸟飞绝，万径人踪灭。孤舟蓑笠翁，独钓寒江雪。”柳宗元用二十个字画出了一幅雪景山水，后来成了画家们反复描绘的题材。' },
  meihua3: { cat: 'winter', title: '梅花三弄', img: { file: `${B}b4/ch4/plum_winter.png` }, text: '《梅花三弄》是古琴名曲，同一段泛音曲调在不同的徽位上重复三次，所以叫“三弄”，借梅花傲雪开放，赞美高洁的品格。' },
  zhuxue: { cat: 'winter', title: '煮雪烹茶', img: { file: `${B}b4/ch4/hex_pavilion_winter.png` }, text: '古人认为雪水清洁轻软，最宜煮茶。《红楼梦》里妙玉用梅花上收的雪水烹茶，是文人雅士冬天最风雅的事。' },
  chunlian: { cat: 'winter', title: '春联', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [0, 0]), text: '春联由古代的“桃符”演变而来：除夕在门两边挂上桃木板驱邪，后来改成在红纸上写对联。上下联字数相等、对仗工整，横批点题。' },
  menshen: { cat: 'winter', title: '门神', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [2, 0]), text: '过年在大门上贴一对门神画，守护家宅平安。最常见的是唐代大将秦琼和尉迟恭，一个白脸、一个黑脸，威风凛凛。' },
  fuzi: { cat: 'winter', title: '福字倒贴', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [1, 0]), text: '过年在门上、窗上贴“福”字。有人故意倒着贴，路过的人说一声“福倒了”，谐音“福到了”，图个好彩头。' },
  nianhua: { cat: 'winter', title: '年画', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [0, 1]), text: '年画是过年贴在屋里的木版画，胖娃娃抱鲤鱼寓意“连年有余”。天津杨柳青、苏州桃花坞、山东潍坊杨家埠的年画最有名。' },
  shousui: { cat: 'winter', title: '守岁', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [1, 1]), text: '除夕夜一家人点着灯烛，通宵不睡，等待新年到来，叫“守岁”。长辈守岁是珍惜光阴，晚辈守岁是为父母祈寿。' },
  yasuiqian: { cat: 'winter', title: '压岁钱', img: SHEET('b4/ch4/new_year_items.png', 4, 4, [0, 3]), text: '年夜饭后，长辈把钱用红纸包好分给孩子，叫压岁钱。“岁”谐音“祟”，压住邪祟，保佑孩子平平安安又长一岁。' },
  nianyefan: { cat: 'winter', title: '年夜饭', img: { file: `${B}b4/ch4/family_table.png` }, text: '除夕的团圆饭是一年里最隆重的一顿饭：鱼（年年有余）、饺子（招财进宝）、年糕（年年高）……无论走多远，人们都想赶回家吃这一顿。' },
  tuanyuan: { cat: 'winter', title: '团圆', img: SHEET('b4/ch4/reunion.png', 4, 4, [0, 2]), text: '中国人最看重团圆：中秋盼月圆，除夕盼人圆。一盏灯、一桌饭、一家人，就是“家”的全部意思。' },
  // 庙会与戏曲（海边庙会）
  miaohui: { cat: 'fair', title: '庙会', img: SHEET('b3/harbor_props.png', 4, 3, [3, 2]), text: '庙会起源于寺庙的祭祀活动，后来渐渐变成了集市：搭台唱戏、舞狮耍龙、摆摊卖小吃和手艺，四乡八邻都来赶会，是老百姓一年里最热闹的日子。' },
  mazu: { cat: 'fair', title: '妈祖信俗', img: { file: `${B}b3/temple_mazu.png` }, text: '妈祖原名林默，是北宋时福建湄洲岛的渔家女，传说她常常救助海上遇险的船只。沿海渔民奉她为海上的守护神，出海前到妈祖庙上香，祈求风平浪静、平安归来。“妈祖信俗”已列入人类非物质文化遗产。' },
  xianglu: { cat: 'fair', title: '香炉与上香', img: { file: `${B}b3/temple_censer.png` }, text: '庙前的三足铜鼎用来插香。上香时双手持香，举至额前，心里默念祝愿，再把香插进炉中。袅袅青烟升起，人们相信心愿会随着香烟传到远方。' },
  jingju: { cat: 'fair', title: '京剧', img: SHEET('b3/opera_dan.png', 4, 2, [1, 1]), text: '京剧形成于清代的北京，融合了徽调、汉调等地方戏，讲究“唱、念、做、打”。角色分生、旦、净、丑四大行当，被誉为“国粹”。' },
  dan: { cat: 'fair', title: '旦角与水袖', img: SHEET('b3/opera_dan.png', 4, 2, [0, 0]), text: '旦是戏里的女性角色，花旦多演活泼的少女。戏服袖口缝着一尺多长的白绸，叫“水袖”，甩、抖、扬、翻，能把喜怒哀乐都舞出来；兰花指一亮，便是一个漂亮的“亮相”。' },
  jing: { cat: 'fair', title: '净角与方步', img: SHEET('b3/opera_jing.png', 4, 2, [0, 1]), text: '净角俗称“花脸”，多演性格鲜明的豪杰、忠臣。他们迈着沉稳的“方步”，捋一把长髯，声音洪亮，一出场就压得住台。' },
  lianpu: { cat: 'fair', title: '脸谱', img: SHEET('b3/opera_masks.png', 4, 2, [1, 0]), text: '戏曲演员在脸上勾画的图案叫脸谱，颜色就是性格：红色忠勇（关羽），黑色刚直（包拯），白色奸诈（曹操），蓝色刚强，黄色骁勇，绿色草莽，金色多是神佛。看一眼脸谱，就知道人物是好是坏。' },
  xitai: { cat: 'fair', title: '古戏台', img: { file: `${B}b3/opera_stage.png` }, text: '旧时的戏台多建在庙前或村口，台口朝着神殿，叫作“酬神戏”，唱给神明也唱给乡亲。台上左边的门叫“出将”，右边的门叫“入相”，演员从这里上下场。' },
  wushi: { cat: 'fair', title: '舞狮', img: SHEET('b3/lion_dance.png', 4, 4, [0, 0]), text: '舞狮由两个人合扮一头狮子，一人舞头，一人舞尾，随着锣鼓腾挪跳跃。狮子在中国是祥瑞之兽，逢年过节舞狮，寓意驱邪纳福、吉祥如意。南方的醒狮尤其讲究眼神与步法。' },
  caiqing: { cat: 'fair', title: '采青', img: SHEET('b3/harbor_props.png', 4, 3, [3, 1]), text: '“采青”是舞狮最精彩的一段：高处挂着一棵青菜，常常配一个红包。狮子试探、惊疑、起身腾跃，把“青”一口叼下，再把菜叶撒向四周。“青”谐音“财”，寓意生财纳福。' },
  luogu: { cat: 'fair', title: '锣鼓点', img: SHEET('b3/harbor_props.png', 4, 3, [0, 2]), text: '舞狮全听鼓点指挥：鼓声缓，狮子就细细打量；鼓点急，狮子就腾跃翻滚。大鼓、铜锣、铜钹一起响起来，整条街都热闹了。' },
  tanghua: { cat: 'fair', title: '糖画', img: SHEET('b3/sugar_paintings.png', 3, 1, [0, 0]), text: '糖画师傅把麦芽糖熬化，用小铜勺舀起糖浆当笔，在石板上一气呵成画出龙、凤、兔子，再粘上竹签。孩子们最爱转盘子，转到什么画什么。' },
  miansu: { cat: 'fair', title: '面塑（捏面人）', img: SHEET('b3/dough_figures.png', 4, 1, [0, 0]), text: '面塑用糯米面和颜料揉成彩色面团，手艺人用小竹刀、小梳子三两下就捏出孙悟空、嫦娥、寿星。它源于古代节令祭祀用的面供，已是国家级非物质文化遗产。' },
  jianzhi: { cat: 'fair', title: '剪纸', img: SHEET('b3/paper_cuts.png', 4, 2, [0, 0]), text: '一把剪刀、一张红纸，就能剪出鱼莲、喜鹊登梅、团花。过年时贴在窗上叫“窗花”。鱼谐音“余”，“连年有余”；喜鹊站在梅枝上，就是“喜上眉梢”。中国剪纸是人类非物质文化遗产。' },
  dengmi: { cat: 'fair', title: '猜灯谜', img: SHEET('b3/riddle_lanterns.png', 3, 1, [0, 0]), text: '把谜语写在纸条上，贴在花灯上供人猜，叫“灯谜”。猜中的人揭下纸条，可以领一份小彩头。元宵节猜灯谜的习俗，从宋代就有了。' },
  tanghulu: { cat: 'fair', title: '糖葫芦', img: SHEET('b3/market_stalls.png', 4, 2, [2, 1]), text: '山楂穿成串，蘸上熬好的冰糖，糖衣一凉就脆亮如玻璃。卖糖葫芦的人扛着插满糖葫芦的草把子走街串巷，远远看去像一棵红果树。' },
  zhongguojie: { cat: 'fair', title: '中国结', img: SHEET('b3/harbor_props.png', 4, 3, [2, 2]), text: '中国结用一根绳子编成，上下左右对称、首尾相连。“结”谐音“吉”，寓意团圆、吉祥，挂在门上、窗边，都是一份好意头。' },
  baozhu: { cat: 'fair', title: '爆竹', img: SHEET('b3/harbor_props.png', 4, 3, [1, 2]), text: '最早的“爆竹”是把竹子丢进火里烧得噼啪作响，用来驱赶传说中的怪兽“年”。有了火药以后，变成了一挂挂红鞭炮。“爆竹声中一岁除”，热闹里藏着辞旧迎新。' },
  jiuqi: { cat: 'fair', title: '酒旗', img: { file: `${B}b3/tavern.png` }, text: '酒旗也叫“酒帘”“望子”，是酒家门前挑出的布招子，远远就能望见。“千里莺啼绿映红，水村山郭酒旗风”，杜牧写的就是江南路边的酒旗。' },
  chaliao: { cat: 'fair', title: '茶寮', img: { file: `${B}b3/tea_stall.png` }, text: '路边用竹木搭起的小茶棚叫茶寮，供赶路人歇脚喝一碗粗茶。中国人喝茶已有几千年，陆羽写了世界上第一部茶书《茶经》，被尊为“茶圣”。' },
  yujia: { cat: 'fair', title: '渔家', img: SHEET('b3/harbor_folk.png', 4, 6, [0, 1]), text: '海边人家靠海吃海：天不亮出海，午后归港，女人在岸上补网、晒鱼干。屋顶压着石块防台风，门口挂着一串串鱼干，渔船的船头常画一对“船眼”，好让船看清航路。' },
  fuchuan: { cat: 'fair', title: '福船', img: SHEET('b3/sails.png', 3, 1, [0, 0]), text: '福船是福建沿海的木帆船，船底尖、吃水深，能在风浪里破浪远航。明代郑和下西洋的宝船，用的就是福船一类的船型。' },
};

// 每种落叶在图集中的位置与名字（与 LORE 的 leaf_* 对应）
// ---------------------------------------------------------------- 庙会小玩意（手账 · 拾遗）
const SUGAR = ['龙', '凤', '兔'], DOUGH = ['孙悟空', '嫦娥', '寿星', '胖娃娃'];
const CUTS = ['鱼与莲', '喜鹊登梅', '蝴蝶', '玉兔', '团花', '窗花四角', '灯笼', '海浪与帆船'];
export const MASKS = [['红', '忠勇'], ['黑', '刚直'], ['白', '奸诈'], ['蓝', '刚强'], ['黄', '骁勇'], ['绿', '草莽'], ['金', '神佛']];
export const FAIR_ITEMS = [
  ...SUGAR.map((n, i) => ({ id: `sugar${i}`, set: 'sugar', name: `糖画${n}`, img: SHEET('b3/sugar_paintings.png', 3, 1, [i, 0]) })),
  ...DOUGH.map((n, i) => ({ id: `dough${i}`, set: 'dough', name: `面人${n}`, img: SHEET('b3/dough_figures.png', 4, 1, [i, 0]) })),
  ...CUTS.map((n, i) => ({ id: `cut${i}`, set: 'cut', name: `剪纸${n}`, img: SHEET('b3/paper_cuts.png', 4, 2, [i % 4, Math.floor(i / 4)]) })),
  ...MASKS.map(([c, m], i) => ({ id: `mask${i}`, set: 'mask', name: `${c}脸 · ${m}`, img: SHEET('b3/opera_masks.png', 4, 2, [(i + 1) % 4, Math.floor((i + 1) / 4)]) })),
];

// 一物一处：纹样、生灵、草木是拾遗里的“实物”，不在风物志里重复列出（点开拾遗里的物件仍能读到说明）
export const LORE_HIDDEN = ['motif', 'life', 'plant'];
// 风物志按卷分页：每个分类属于哪一卷；COMMON 里的条目放在“通用”
export const CATEGORY_VOL = { garden: 1, craft: 1, fair: 1, water: 2, mountain: 3, winter: 4 };
export const LORE_COMMON = ['yinzhang', 'jieqi', 'tuoyin'];
export const loreVol = (id) => (LORE_COMMON.includes(id) ? 0 : CATEGORY_VOL[LORE[id]?.cat] ?? 0);
// 卷一保留的八种叶子（枫、银杏、桂花、柿叶在卷三）
export const VOL1_LEAVES = ['leaf_pine', 'leaf_willow', 'leaf_bamboo', 'leaf_peach', 'leaf_reed', 'leaf_lotus', 'leaf_seaweed', 'leaf_buckeye'];
export const LEAVES = ['leaf_pine', 'leaf_maple', 'leaf_ginkgo', 'leaf_willow', 'leaf_bamboo', 'leaf_peach', 'leaf_reed', 'leaf_lotus', 'leaf_seaweed', 'leaf_osmanthus', 'leaf_persimmon', 'leaf_buckeye'];
export const RUBBINGS = ['yunwen', 'shuibo', 'huiwen', 'lianwen', 'hewen', 'songwen', 'qiaowen', 'langhua'];

// ---------------------------------------------------------------- 风之短签：集齐七张，拼成一首小诗
export const NOTES = [
  '松间有路，风替我记得',
  '溪水把名字带下了山',
  '桥是两岸伸出的手',
  '湖心一点灯，照见小时候',
  '檐下的铃，替人说想念',
  '灯照白墙，影子都回了家',
  '海那边的帆，在等一盏灯',
];
