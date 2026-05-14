// 姓名学卦象 — 基于总笔画数计算周易六十四卦
// 总笔画数 mod 64，余数0→64卦

const HEXAGRAMS = {
  1: { name: '乾为天', symbol: '䷀', judgment: '元亨利贞', fortune: '大吉', detail: '天行刚健，自强不息。飞龙在天，利见大人。主事业有成，名利双收。' },
  2: { name: '坤为地', symbol: '䷁', judgment: '元亨利牝马之贞', fortune: '大吉', detail: '地势坤，厚德载物。柔顺守正，包容万物。主家庭和睦，安泰吉祥。' },
  3: { name: '水雷屯', symbol: '䷂', judgment: '元亨利贞，勿用有攸往', fortune: '半吉', detail: '万物始生，艰难创业。宜守不宜进，积蓄力量。主初期困顿，后渐入佳境。' },
  4: { name: '山水蒙', symbol: '䷃', judgment: '亨，匪我求童蒙', fortune: '平', detail: '蒙昧初开，启蒙发智。宜虚心求学，不宜妄动。主学业有成，需耐心引导。' },
  5: { name: '水天需', symbol: '䷄', judgment: '有孚，光亨，贞吉', fortune: '吉', detail: '等待时机，饮食宴乐。时机未至，耐心守候。主顺时而动，终得所愿。' },
  6: { name: '天水讼', symbol: '䷅', judgment: '有孚窒惕，中吉终凶', fortune: '半凶', detail: '争讼不和，宜和解不宜对抗。退一步海阔天空。主口舌是非，慎言慎行。' },
  7: { name: '地水师', symbol: '䷆', judgment: '贞，丈人吉，无咎', fortune: '平', detail: '师出有名，以正治军。宜有统领之才，不可轻举妄动。主组织力强，需德行服众。' },
  8: { name: '水地比', symbol: '䷇', judgment: '吉，原筮元永贞', fortune: '吉', detail: '亲比和谐，众星拱月。人际融洽，得道多助。主人缘甚佳，合作顺利。' },
  9: { name: '风天小畜', symbol: '䷈', judgment: '亨，密云不雨', fortune: '平', detail: '蓄势待发，量变未至质变。宜积小成多，静待时机。主小有成就，需持续积累。' },
  10: { name: '天泽履', symbol: '䷉', judgment: '履虎尾，不咥人，亨', fortune: '吉', detail: '如履薄冰，谨慎行事可化险为夷。主处世稳健，虽险不危。' },
  11: { name: '地天泰', symbol: '䷊', judgment: '小往大来，吉亨', fortune: '大吉', detail: '天地交泰，万物亨通。阴阳和合，事业顺遂。主百事亨通，家和业兴。' },
  12: { name: '天地否', symbol: '䷋', judgment: '否之匪人，不利君子贞', fortune: '凶', detail: '天地不交，闭塞不通。宜退守自保，不宜进取。主时运不济，需隐忍待时。' },
  13: { name: '天火同人', symbol: '䷌', judgment: '同人于野，亨', fortune: '吉', detail: '志同道合，团结协作。同心协力可成大事。主人际广阔，合作共赢。' },
  14: { name: '火天大有', symbol: '䷍', judgment: '元亨', fortune: '大吉', detail: '丰收大有，物阜民丰。事业昌盛，财富聚集。主丰衣足食，富足安康。' },
  15: { name: '地山谦', symbol: '䷎', judgment: '亨，君子有终', fortune: '大吉', detail: '谦虚受益，满招损。谦逊待人，终获善果。主德行高尚，福泽绵长。' },
  16: { name: '雷地豫', symbol: '䷏', judgment: '利建侯行师', fortune: '吉', detail: '愉悦舒畅，顺势而为。宜把握时机，积极行动。主乐观向上，事业顺利。' },
  17: { name: '泽雷随', symbol: '䷐', judgment: '元亨利贞，无咎', fortune: '吉', detail: '随时而动，顺应天时。随和不争，自然得利。主随机应变，顺势而为。' },
  18: { name: '山风蛊', symbol: '䷑', judgment: '元亨，利涉大川', fortune: '平', detail: '积弊需革，拨乱反正。勇于面对问题，革新可获新生。主除旧布新，转危为安。' },
  19: { name: '地泽临', symbol: '䷒', judgment: '元亨利贞，至于八月有凶', fortune: '吉', detail: '居高临下，视察民情。领导有方，事业渐进。主管理得法，需防盛极而衰。' },
  20: { name: '风地观', symbol: '䷓', judgment: '盥而不荐，有孚颙若', fortune: '平', detail: '观察入微，洞悉局势。宜静观其变，谋定后动。主洞察力强，策略得当。' },
  21: { name: '火雷噬嗑', symbol: '䷔', judgment: '亨，利用狱', fortune: '平', detail: '决断是非，明察秋毫。宜果断处理纠纷，公正裁决。主决断力强，公正无私。' },
  22: { name: '山火贲', symbol: '䷕', judgment: '亨，小利有攸往', fortune: '吉', detail: '文饰之美，外在光鲜。宜注重形象，但不可舍本逐末。主仪表堂堂，气质优雅。' },
  23: { name: '山地剥', symbol: '䷖', judgment: '不利有攸往', fortune: '凶', detail: '剥落衰败，小人当道。宜退守隐忍，等待转机。主时运不济，需安分守己。' },
  24: { name: '地雷复', symbol: '䷗', judgment: '亨，出入无疾', fortune: '吉', detail: '一阳来复，万象更新。否极泰来，好运将至。主复兴在望，生机重现。' },
  25: { name: '天雷无妄', symbol: '䷘', judgment: '元亨利贞，其匪正有眚', fortune: '吉', detail: '真实无伪，诚心正意。不妄为则吉祥，妄作则招灾。主真诚待人，顺天应命。' },
  26: { name: '山天大畜', symbol: '䷙', judgment: '利贞，不家食吉', fortune: '吉', detail: '厚积薄发，蓄力待时。宜积蓄能量，以备大用。主底蕴深厚，前程远大。' },
  27: { name: '山雷颐', symbol: '䷚', judgment: '贞吉，观颐自求口实', fortune: '吉', detail: '颐养天年，自食其力。宜保养身心，自力更生。主健康长寿，生活安泰。' },
  28: { name: '泽风大过', symbol: '䷛', judgment: '栋桡，利有攸往', fortune: '半凶', detail: '阳刚过度，物极必反。宜中庸调节，不可偏激。主过犹不及，需平衡调和。' },
  29: { name: '坎为水', symbol: '䷜', judgment: '有孚，维心亨，行有尚', fortune: '半吉', detail: '坎险重重，以诚可渡。处险不惊，持诚可安。主历险克难，终获安泰。' },
  30: { name: '离为火', symbol: '䷝', judgment: '利贞，亨，畜牝牛吉', fortune: '吉', detail: '光明依附，柔顺中正。宜依附正道，柔中带刚。主光明磊落，事业灿烂。' },
  31: { name: '泽山咸', symbol: '䷞', judgment: '亨，利贞，取女吉', fortune: '吉', detail: '感应交融，男女和谐。心灵相通，感情深厚。主婚姻美满，人际关系和谐。' },
  32: { name: '雷风恒', symbol: '䷟', judgment: '亨，无咎，利贞，利有攸往', fortune: '吉', detail: '持之以恒，长久之道。坚守正道可获成功。主婚姻稳固，事业持久。' },
  33: { name: '天山遁', symbol: '䷠', judgment: '亨，小利贞', fortune: '平', detail: '退避三舍，以退为进。适时退让可保平安。主暂时隐退，蓄势待发。' },
  34: { name: '雷天大壮', symbol: '䷡', judgment: '利贞', fortune: '吉', detail: '强盛壮大，不可逞强。力量充沛但宜守正。主事业壮大，需防自负。' },
  35: { name: '火地晋', symbol: '䷢', judgment: '康侯用锡马蕃庶', fortune: '吉', detail: '光明上进，步步高升。仕途顺利，事业晋升。主前途光明，官运亨通。' },
  36: { name: '地火明夷', symbol: '䷣', judgment: '利艰贞', fortune: '半凶', detail: '光明受损，晦暗时期。宜隐忍坚守，静待天明。主处境艰难，需韬光养晦。' },
  37: { name: '风火家人', symbol: '䷤', judgment: '利女贞', fortune: '吉', detail: '齐家治国，家道兴隆。宜修身齐家，和睦相处。主家庭幸福，亲人和睦。' },
  38: { name: '火泽睽', symbol: '䷥', judgment: '小事吉', fortune: '平', detail: '乖离不合，求同存异。宜包容差异，小事可成。主人际需调，大事难合。' },
  39: { name: '水山蹇', symbol: '䷦', judgment: '利西南，不利东北', fortune: '半凶', detail: '艰难险阻，举步维艰。宜求助他人，不可孤行。主困难重重，需贵人相助。' },
  40: { name: '雷水解', symbol: '䷧', judgment: '利西南，无所往', fortune: '吉', detail: '解除困难，化险为夷。困境即将过去，好运将至。主逢凶化吉，困境解除。' },
  41: { name: '山泽损', symbol: '䷨', judgment: '有孚，元吉，无咎', fortune: '平', detail: '损下益上，有舍有得。宜控制欲望，适度取舍。主节制有度，诚信为本。' },
  42: { name: '风雷益', symbol: '䷩', judgment: '利有攸往，利涉大川', fortune: '大吉', detail: '增益助人，利人利己。宜慷慨助人，自然得利。主福泽深厚，助人即助己。' },
  43: { name: '泽天夬', symbol: '䷪', judgment: '扬于王庭，孚号有厉', fortune: '半吉', detail: '决断果敢，当断则断。宜果断处事，不留后患。主决断力强，需防鲁莽。' },
  44: { name: '天风姤', symbol: '䷫', judgment: '女壮，勿用取女', fortune: '平', detail: '不期而遇，邂逅相遇。宜随机应变，顺势而为。主缘分际遇，不可强求。' },
  45: { name: '泽地萃', symbol: '䷬', judgment: '亨，王假有庙', fortune: '吉', detail: '群英荟萃，聚集人才。宜团结协作，共创大业。主人脉广阔，精英汇聚。' },
  46: { name: '地风升', symbol: '䷭', judgment: '元亨，用见大人', fortune: '大吉', detail: '步步高升，蒸蒸日上。事业顺利，官职晋升。主平步青云，前程似锦。' },
  47: { name: '泽水困', symbol: '䷮', judgment: '亨，贞，大人吉', fortune: '半凶', detail: '困顿窘迫，身陷困境。宜坚守正道，等待转机。主暂时困顿，需耐心坚守。' },
  48: { name: '水风井', symbol: '䷯', judgment: '改邑不改井，无丧无得', fortune: '平', detail: '井养不穷，取之不竭。宜修养自身，惠泽他人。主底蕴深厚，稳定可靠。' },
  49: { name: '泽火革', symbol: '䷰', judgment: '已日乃孚，元亨利贞', fortune: '吉', detail: '变革创新，除旧布新。宜把握时机，勇于改变。主推陈出新，焕然一新。' },
  50: { name: '火风鼎', symbol: '䷱', judgment: '元吉，亨', fortune: '大吉', detail: '鼎新革故，稳固基业。宜建立制度，稳固事业。主根基永固，大业可成。' },
  51: { name: '震为雷', symbol: '䷲', judgment: '亨，震来虩虩，笑言哑哑', fortune: '半吉', detail: '震惊百里，处变不惊。临危不乱，可化险为夷。主应变力强，需保持镇定。' },
  52: { name: '艮为山', symbol: '䷳', judgment: '艮其背，不获其身', fortune: '平', detail: '知止不殆，适可而止。宜适时应止，不可强求。主知止有度，内心安宁。' },
  53: { name: '风山渐', symbol: '䷴', judgment: '女归吉，利贞', fortune: '吉', detail: '循序渐进，水到渠成。宜按部就班，不可急进。主稳步发展，婚姻美满。' },
  54: { name: '雷泽归妹', symbol: '䷵', judgment: '征凶，无攸利', fortune: '半凶', detail: '婚嫁之事，宜慎不宜急。感情需谨慎选择。主婚姻需慎，不宜勉强。' },
  55: { name: '雷火丰', symbol: '䷶', judgment: '亨，王假之，勿忧', fortune: '吉', detail: '丰盛满盈，繁荣昌盛。宜享受成果，但需防盛极而衰。主丰衣足食，事业鼎盛。' },
  56: { name: '火山旅', symbol: '䷷', judgment: '小亨，旅贞吉', fortune: '平', detail: '行旅在外，漂泊不定。宜随遇而安，保持柔顺。主变动较多，宜机警应对。' },
  57: { name: '巽为风', symbol: '䷸', judgment: '小亨，利有攸往，利见大人', fortune: '吉', detail: '柔顺谦逊，风行草偃。以柔克刚，以退为进。主顺势而为，柔中带刚。' },
  58: { name: '兑为泽', symbol: '䷹', judgment: '亨，利贞', fortune: '吉', detail: '喜悦和乐，言谈愉快。人际关系和谐，心情舒畅。主口才佳，人际融洽。' },
  59: { name: '风水涣', symbol: '䷺', judgment: '亨，王假有庙', fortune: '平', detail: '涣散分离，宜重新凝聚。团结一致可渡难关。主离散后聚合，需加强凝聚力。' },
  60: { name: '水泽节', symbol: '䷻', judgment: '亨，苦节不可贞', fortune: '平', detail: '节制有度，过犹不及。宜适度约束，不可苛刻。主自律守规，需把握分寸。' },
  61: { name: '风泽中孚', symbol: '䷼', judgment: '豚鱼吉，利涉大川', fortune: '大吉', detail: '诚信感天，豚鱼亦吉。内心诚信则万事可成。主诚信为本，无往不利。' },
  62: { name: '雷山小过', symbol: '䷽', judgment: '亨，利贞，可小事不可大事', fortune: '平', detail: '小有过越，宜小不宜大。小事可为，大事宜慎。主小成可期，大事徐图。' },
  63: { name: '水火既济', symbol: '䷾', judgment: '亨小，利贞，初吉终乱', fortune: '吉', detail: '事已成就，宜守成防变。初时顺利，需防后期松懈。主功成圆满，需持守。' },
  64: { name: '火水未济', symbol: '䷿', judgment: '亨，小狐汔济，濡其尾', fortune: '半吉', detail: '事未完成，尚需努力。不可半途而废，坚持可成。主功败垂成之际，再努一把力。' }
};

export function getHexagram(totalStrokes) {
  const n = ((totalStrokes - 1) % 64) + 1;
  return HEXAGRAMS[n] || HEXAGRAMS[1];
}

export function getHexagramFortune(hexagram) {
  const map = { '大吉': 10, '吉': 6, '半吉': 2, '平': 0, '半凶': -4, '凶': -8 };
  return map[hexagram.fortune] || 0;
}

export function renderHexagramCard(hexagram) {
  return {
    number: Object.keys(HEXAGRAMS).find(k => HEXAGRAMS[k] === hexagram) || 1,
    ...hexagram
  };
}
