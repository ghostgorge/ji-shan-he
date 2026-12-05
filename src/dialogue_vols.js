// 卷二～卷四的说话人与台词（由 dialogue.js 合并；配音脚本 tools/gen_voices.mjs 也会读到这里）
export const SPEAKERS_VOLS = {
  daughter: { name: '她' },
  daughter_faded: { name: '她' },
  // 卷二
  boatwoman: { name: '摆渡的船娘' },
  silk_girl: { name: '养蚕的姑娘' },
  dyer: { name: '染坊师傅' },
  umbrella_man: { name: '卖伞的老人' },
  storyteller: { name: '评弹先生' },
  old_painter: { name: '老画师' },
  dragon_drummer: { name: '龙舟鼓手' },
  // 卷三
  tea_granny: { name: '采茶阿婆' },
  farmer: { name: '守田的农夫' },
  weaver: { name: '篾匠' },
  postmaster: { name: '老驿丞' },
  caravan_leader: { name: '马锅头' },
  little_monk: { name: '扫叶的小沙弥' },
  herbalist: { name: '采药人' },
  // 卷四
  woodcutter_winter: { name: '老樵夫' },
  messenger_winter: { name: '送信的少年' },
  painter_winter: { name: '哑女' },
  zither_winter: { name: '琴师' },
  scholar_winter: { name: '老先生' },
  granny_winter: { name: '做灯的阿婆' },
  father_winter: { name: '父亲' },
};

export const DIALOGUES_VOLS = {
  // ================================================================ 卷二 · 盛夏 · 水乡
  // 时间线：她去年开春离家，春末到了水乡，住了一春一夏学画、帮人做活，端午那天坐龙舟离开。
  'v2.open': [['narrator', '纸页落进一条弯弯的河。河面上漂着一盏小小的纸灯，灯芯里还亮着一点火。'], ['traveler', '（这是海边老人画的那盏灯。它好像在等我。）'], ['traveler', '（她去年春天经过这里……这一页，画的是她住过的水乡。）']],
  'v2.lamp': [['narrator', '纸灯轻轻转了个身，往上游飘去。你从灯芯里借来一点火种。'], ['traveler', '（雾这么大，得找人渡我过河。）']],
  // 船娘：二十多岁的年轻女子，爽利热络，说话带点水乡腔
  'boatwoman.ask': [['boatwoman', '哎呀，船头那盏灯灭了。雾这样大，没有灯，船是不敢开的呀。'], ['boatwoman', '撞了桥墩还好说，撞了别人家的菜船，要被骂一整天的。'], ['traveler', '（要是能借一点火来，把船灯点上……）']],
  'boatwoman.thanks': [['traveler', '大姐，这是纸灯里借来的火。'], ['boatwoman', '亮了亮了！你看，雾都让开一条缝。'], ['boatwoman', '开春那会儿，也是这样一个雾天。一个背着画夹的姑娘蹲在渡口，鞋都湿透了，说要往南边去学画。'], ['boatwoman', '我渡她过河，她一路上不说话，光盯着水看。下船的时候，把河上的雾画在了我的船篷上。'], ['boatwoman', '这支橹送你。河道上的路，你自己摇着去吧——走上那边的栈桥就能上船。']],
  'boatwoman.after': [['boatwoman', '摇橹不用使蛮劲，顺着水，一推一拉就走了。'], ['boatwoman', '桥洞底下慢一点，头低一点。']],
  // 养蚕的姑娘：十五六岁，活泼，话多
  'silk_girl.ask': [['silk_girl', '你来得正好！蚕宝宝饿坏了，可匾里的桑叶都是灰的，它们闻一闻就扭头。'], ['silk_girl', '娘说今年的蚕要是养不好，过年就做不成新衣裳了。'], ['traveler', '（园子里的桑树，叶子还绿着吗？）']],
  'silk_girl.thanks': [['traveler', '新摘的桑叶，绿的。'], ['silk_girl', '你听，沙沙沙，沙沙沙，像下小雨一样！'], ['silk_girl', '那个画画的姐姐在我家住过一阵子，她最爱半夜趴在匾边听这个声音。她说，像她家屋檐下的雨。'], ['silk_girl', '她走的时候，我教她编了长命缕，她说要带回去给她爹系上。'], ['silk_girl', '这束五色丝线给你，端午编长命缕用。编的时候心里要想着一个人哦。']],
  'silk_girl.after': [['silk_girl', '一只蚕茧能抽出一千多米长的丝呢，比咱们这条河还长！'], ['silk_girl', '姐姐要是回来，你叫她再来听蚕吃叶子。']],
  // 染坊师傅：四十来岁的汉子，手艺人，话少直爽
  'dyer.ask': [['dyer', '晒布架上的布，白得跟没下过缸一样。缸里的靛蓝也淡得像井水。'], ['dyer', '颜色这东西，一淡就回不来。急人。'], ['traveler', '（染缸边上，也许还剩一点靛蓝。）']],
  'dyer.thanks': [['traveler', '师傅，靛蓝。'], ['dyer', '好颜色。青，取之于蓝，而青于蓝。'], ['dyer', '那丫头在我这儿帮了一个夏天的工。头一回扎染，手指头蓝了半个月，还咧着嘴笑。'], ['dyer', '她说要把这块蓝带回家，画进海里。去吧，这个纹样拿着，染斗篷正好。']],
  'dyer.after': [['dyer', '布要晒透，颜色才吃得牢。'], ['dyer', '风一吹，布就干了。']],
  // 卖伞的老人：七十多岁，白胡子，慢条斯理，念旧
  'umbrella_man.ask': [['umbrella_man', '唉……伞面上的梅花褪喽。'], ['umbrella_man', '我做了一辈子伞，头一回碰上颜色自己跑掉的。这把伞，送不出去喽。'], ['traveler', '（巷口那棵石榴开得正红。）']],
  'umbrella_man.thanks': [['traveler', '老伯，石榴花的红。'], ['umbrella_man', '好，好。梅花又开了。'], ['umbrella_man', '黄梅天那会儿，雨下了一个月。有个姑娘天天在我屋檐下躲雨，一边躲一边画我的伞。'], ['umbrella_man', '我问她画这个做什么。她说，她爹也会做灯，竹骨糊纸，跟做伞一个道理。'], ['umbrella_man', '她走那天，我把最后一把梅花伞给了她。这把，也给你。往后的路上，雨大。']],
  'umbrella_man.after': [['umbrella_man', '伞要常撑开晾一晾，伞骨才不会霉。人也一样，要常出来晒晒太阳。'], ['umbrella_man', '老喽，记性不好。可她画的那把伞，我记得清清楚楚。']],
  // 评弹先生：三十多岁的女先生，端庄，说书腔，带一点吴侬软语
  'storyteller.ask': [['storyteller', '列位看官，今朝这回书，伲是说不下去哉。'], ['storyteller', '三弦少了一个音。书里少了声音，就像人少了魂。'], ['storyteller', '侬去听听水乡的声音：摇橹声、石桥下的雨滴、柳树上的知了。带回来，我把弦续上。']],
  'storyteller.thanks': [['traveler', '橹声、雨滴、蝉鸣，都在这里了。'], ['storyteller', '妙哉。弦续上了，侬听——'], ['storyteller', '且说今年春上，有位姑娘来这镇上学画。夜里想家，就搬张小凳坐在台下，听伲说书，从开篇一直听到落回。'], ['storyteller', '书里的人走了千山万水，最后回了家。她听到这里，眼泪掉在膝盖上，自己还不晓得。'], ['storyteller', '今朝这回书，伲给它起个名字，就叫《姑娘回家》。欲知后事如何——侬自己去看。']],
  'storyteller.after': [['storyteller', '说书讲究“说噱弹唱”，四样少一样，都勿灵光。'], ['storyteller', '侬要是见着那姑娘，替伲带句话：下回书，伲留着位子等她。']],
  // 老画师：八十来岁，文人气，话慢而有分量
  'old_painter.ask': [['old_painter', '这条龙，老夫画了一春一夏，还差两点眼睛。'], ['old_painter', '点睛要用最好的颜色：桑绿、靛蓝、榴红、荷粉，一样都不能少。'], ['old_painter', '颜色不是调出来的，是走出来的。年轻人，替我去走一趟吧。']],
  'old_painter.thanks': [['traveler', '先生，四种颜色都带来了。'], ['old_painter', '……好。点睛的一笔，原来要等一个人带着一路的颜色回来。'], ['old_painter', '她来拜师那天，画的山没有一座站得稳。我说：画山水，心里要先有一个家。'], ['old_painter', '她想了一夜，第二天画了一盏灯，挂在海边的楼阁上。我就知道，这孩子成了。'], ['old_painter', '你替我告诉她：她做到了。这支狼毫笔，送你。']],
  'old_painter.after': [['old_painter', '去河边吧。今天端午，龙舟要开了。'], ['old_painter', '“意在笔先”。先想好了要去哪里，笔下的路才不会歪。']],
  // 龙舟鼓手：三十岁上下的汉子，嗓门大，豪爽
  'dragon_drummer.ask': [['dragon_drummer', '鼓点乱了！鼓点一乱，桨手们你一下我一下，龙舟原地打转！'], ['dragon_drummer', '我这膀子敲得都麻了。兄弟，你来敲一回？'], ['traveler', '（跟着鼓点敲一回，也许就齐了。）']],
  'dragon_drummer.thanks': [['dragon_drummer', '咚、咚、咚——齐了！上船的上船，起桨！'], ['dragon_drummer', '端午那天，那个画画的姑娘就坐在这条船上。她说要顺着河往西走，翻过山，回海边去。'], ['dragon_drummer', '船开的时候她回头看了好久。我敲了一路鼓，送她到河口。']],
  'dragon_drummer.after': [['dragon_drummer', '纸灯跟着龙舟往上游去了，那是去山里的方向。'], ['dragon_drummer', '划龙舟，靠的就是一条心！']],
  'v2.finale': [['narrator', '龙舟破浪而去，纸灯跟在船尾，越飘越远，往西边的山里去了。'], ['traveler', '（她走的，就是这条路。夏天过去，就是秋天了。）']],
  'v2.zongzi': [['storyteller', '端午勿吃粽子，哪能算过节？两片粽叶、一把糯米、一颗红枣、一根彩线——侬来试试看。']],
  // ================================================================ 卷三 · 秋 · 麦田与远山
  'v3.open': [['narrator', '秋雨下了七天。纸灯被浇灭了，书页也湿透了。'], ['traveler', '（入了秋，她走到了山里。这一段路，她走得最苦。）'], ['traveler', '（我得替她把路一段一段找回来。）']],
  // 采茶阿婆：七十岁上下，慈祥，山里口音，爱叮嘱
  'tea_granny.ask': [['tea_granny', '娃儿，雨要下大喽，快到亭子里来。'], ['tea_granny', '你看我这茶篓，采来的芽儿都是灰的，炒不出香来。'], ['traveler', '（茶垄上的嫩芽，绿得发亮。）']],
  'tea_granny.thanks': [['traveler', '阿婆，茶青。'], ['tea_granny', '好芽！一芽一叶，嫩得掐得出水来。'], ['tea_granny', '秋里也是这样的雨，一个浑身湿透的女娃爬上坡来，嘴唇都冻紫了。我给她倒了一碗热茶，她捧着喝，喝着喝着就哭了。'], ['tea_granny', '她说她离家快半年了，想她爹。'], ['tea_granny', '炉子里的火你带上，路上冷。见着她，叫她慢些走，莫要赶。']],
  'tea_granny.after': [['tea_granny', '采茶要用指尖轻轻提，不能掐，掐了芽头就伤了。'], ['tea_granny', '下雨天莫往崖边走，滑。']],
  // 守田的农夫：老汉，朴实，爱说农谚
  'farmer.ask': [['farmer', '麦子熟了，雀儿成群地来偷。'], ['farmer', '我这稻草人光着身子站在那儿，雀儿都不拿它当人看。'], ['traveler', '（找块布头，给稻草人穿上衣裳吧。）']],
  'farmer.thanks': [['traveler', '老伯，花布头。'], ['farmer', '穿上花衣裳，像个人样了！雀儿们，看你们还敢不敢来。'], ['farmer', '那个画画的女娃在田埂上坐了整整一下午，画我这片麦子。'], ['farmer', '她说，风一吹，麦浪一层一层往山脚涌，像海。我说海我没见过，麦子我种了一辈子。她就笑。'], ['farmer', '这顶斗笠你戴上，山里的雨说来就来。']],
  'farmer.after': [['farmer', '白露早，寒露迟，秋分种麦正当时。'], ['farmer', '一年到头，就盼着这几天。']],
  // 篾匠：老手艺人，话少，句子短
  'weaver.ask': [['weaver', '溪沟上的栈桥，桥板断了。'], ['weaver', '老骨头下不去沟了。你年轻，去把桥板铺上。'], ['traveler', '（沟里还立着旧木桩，铺上桥板就能过。）']],
  'weaver.thanks': [['weaver', '铺上了。好。'], ['weaver', '那天那女娃过桥，画夹滑下去，掉进沟里。她趴在桥边哭。'], ['weaver', '我下沟给她捡上来，纸都泡了。她说没事，回家再画。'], ['weaver', '编了个画筒，竹的，装画不怕湿。拿着。']],
  'weaver.after': [['weaver', '篾片要削得匀，编得才密。'], ['weaver', '竹子，越老越韧。']],
  // 老驿丞：老人，端正，讲规矩，念旧；送信少年是他孙子
  'postmaster.ask': [['postmaster', '驿灯灭了。驿灯一灭，赶夜路的人就找不着驿站了。'], ['postmaster', '老朽守了四十年驿站，这灯还从没灭过。'], ['traveler', '（得找到能点灯的火。）']],
  'postmaster.thanks': [['traveler', '老丈，火来了。'], ['postmaster', '灯亮了。好，好。'], ['postmaster', '那夜下着冷雨，一个女娃发着烧倒在门口，背囊里的书全湿了。我提灯出来，守了她一宿。'], ['postmaster', '书一页一页挂在火边烘，颜色还是褪了不少。她醒了以后托我寄一封信，寄往海边。'], ['postmaster', '这封信，盖了驿戳。我孙子在海边那条路上送信，一站接一站，总能送到。']],
  'postmaster.after': [['postmaster', '驿路上的规矩：灯不灭，门不关。'], ['postmaster', '我那孙子跑起路来像阵风。你若见着他，叫他回来过年。']],
  // 马锅头：老汉，江湖气，豪爽
  'caravan_leader.ask': [['caravan_leader', '头马的铜铃哑了！铃不响，山口对面的马帮听不见，两队撞在窄路上，谁也过不去。'], ['caravan_leader', '山上寺里有三样响器：寺钟、石磬、檐角的风铎。你去听一听，把声音给它找回来。']],
  'caravan_leader.thanks': [['caravan_leader', '叮当——响了！好兄弟！'], ['caravan_leader', '那年……不对，就是今年秋天。我们驮着那个病恹恹的女娃翻垭口，她裹在毡子里，一路说胡话。'], ['caravan_leader', '说的都是：要回去给爹点灯，要回去给爹点灯。'], ['caravan_leader', '这串马铃送你。走夜路的时候摇一摇，山里的东西都给你让路。']],
  'caravan_leader.after': [['caravan_leader', '听见铃声，对面的就知道让路了。山里的规矩。'], ['caravan_leader', '茶要往外驮，盐要往里驮，人嘛，要往家里走。']],
  // 扫叶的小沙弥：七八岁的孩子，天真
  'little_monk.ask': [['little_monk', '施主施主，师父说，钟不响，山里的雾就不散。'], ['little_monk', '可我踮着脚敲，它就是不响……是不是我太小了？'], ['traveler', '（钟楼前有三口钟磬，按从低到高的次序敲一遍试试。）']],
  'little_monk.thanks': [['little_monk', '当——当——当——雾散了！'], ['little_monk', '那天早上钟一响，那个姐姐就醒了，烧也退了。'], ['little_monk', '她站在银杏树下面说：不往回走了，往家走。'], ['little_monk', '这片银杏叶给你，夹在书里当书签。师父说，读书要记得读到哪儿了。']],
  'little_monk.after': [['little_monk', '扫完这一地银杏叶，就该打板吃饭了。'], ['little_monk', '我也想去看看海。师父说，等我长大。']],
  // 采药人：二十来岁的年轻女子，温和，懂药
  'herbalist.ask': [['herbalist', '我在找一种叶子，叶背有白毛，煎水能退烧。'], ['herbalist', '那天要是早一点找到，那个姑娘就能少受些罪了。'], ['traveler', '（崖边那丛草药，叶子是灰的。）']],
  'herbalist.thanks': [['herbalist', '就是它。你看，叶背的白毛。'], ['herbalist', '她烧了三天，我守着药罐子熬了三天。她醒来第一句话，问的是她的画。'], ['herbalist', '这包草药你带着。你若见到她，替我说一声：山里的人都记得她。']],
  'herbalist.after': [['herbalist', '采药要留根，明年还会长。'], ['herbalist', '秋天的药最好，根里攒足了一年的气。']],
  'daughter_faded.moon': [['daughter_faded', '……好亮的月亮。'], ['daughter_faded', '离家快半年了。那边，海那边，好像有一盏灯。']],
  'daughter.moon': [['daughter', '是爹的灯。'], ['daughter', '我认得那一笔。小时候他教我画灯，总是先画这一笔。'], ['daughter', '走吧，回家。赶在过年前。']],
  'v3.geese': [['narrator', '雾散了。你把木板一块块铺过山谷。']],
  // ================================================================ 卷四 · 冬 · 归
  'v4.open': [['daughter', '下雪了。'], ['daughter', '去年开春从这条路走出去，一年了。这条路，我画了一整本书，今天才真正走回来。'], ['traveler', '（我陪你走。）']],
  'woodcutter_winter.talk': [['woodcutter_winter', '哟，是你呀，丫头！'], ['woodcutter_winter', '一年不见，瘦了，也黑了。眼睛倒是亮了。'], ['woodcutter_winter', '路上冷，这捆柴带着。到家先把灶生起来，你爹一个人，饭都吃得凑合。']],
  'messenger_winter.talk': [['messenger_winter', '姐姐！姐姐你回来啦！'], ['messenger_winter', '你在山里寄的那封信，我爷爷从驿站转出来，我一站一站跑着送到的！老人家天天捧着看，信纸都摸软了。'], ['messenger_winter', '这一封是他写给你的，我一直揣在怀里，怕淋湿。']],
  'painter_winter.talk': [['narrator', '哑女一见你们就笑了，比了比你们俩的个头，又比了比雪。'], ['narrator', '她把一幅画递过来：雪中的石桥，桥上走着两个人，一大一小。画角写着：一年。']],
  'zither_winter.talk': [['zither_winter', '来，先喝口茶。这是用梅花上的雪煮的，清得很。'], ['zither_winter', '你走的时候，我弹了一曲送你。今天你回来，我再弹一曲接你。'], ['zither_winter', '《梅花三弄》——梅花开三遍，人也该回来了。']],
  'scholar_winter.talk': [['scholar_winter', '回来了？好，好。先生给你写了一副春联，贴到你家门上去。'], ['scholar_winter', '字嘛，不念给你听，你自己读。读书人要自己读。'], ['scholar_winter', '“春水碧于天，画船听雨眠。”你这一年，书里这一页，算是补上了。']],
  'granny_winter.talk': [['granny_winter', '哎哟，我的乖乖，可算回来了！'], ['granny_winter', '灯笼我一路挂到楼阁上，孩子们帮着挂的。他们说，要给回家的人照路。'], ['granny_winter', '快去吧，你爹在上头站了一下午了，嘴上不说，眼睛一直往路口看。']],
  'father_winter.meet': [['father_winter', '……回来啦。'], ['daughter', '爹，我回来了。'], ['father_winter', '瘦了。路上冷不冷？'], ['daughter', '不冷。一路上都有人给我点灯。'], ['father_winter', '灯一直亮着。我就知道，你看得见。']],
  'v4.end': [['daughter', '这本书，最后一页留给我自己画吧。'], ['narrator', '她接过你手里的毛笔，在父亲身边，画上了自己。']],
  'v4.dinner': [['granny_winter', '开饭喽！今年的年夜饭，人最齐。'], ['father_winter', '多吃点。明年开春，想去哪儿画，就去。'], ['daughter', '嗯。画完了，就回来。']],
};
