// Zodiac naming compatibility — traditional Chinese naming conventions
// Each zodiac sign has preferred (宜用) and avoided (忌用) radicals/characters

const ZODIAC_PREFS = {
  鼠: {
    likes: '宀冖穴囗口米豆禾艹申辰',
    likesWhy: '鼠喜洞穴（宀）有庇护，喜五谷（米豆禾）衣食丰足，喜申辰（三合）贵人相扶',
    dislikes: '午马火日灬',
    dislikesWhy: '子午相冲，忌马形；鼠畏光，忌日火旁'
  },
  牛: {
    likes: '艹宀辶酉巳丑车田禾',
    likesWhy: '牛喜草（艹）有食，喜宀辶有歇，喜巳酉丑三合贵人，喜田车耕作',
    dislikes: '未羊月肉忄',
    dislikesWhy: '丑未相冲，忌羊形；牛以草为食，忌肉月旁'
  },
  虎: {
    likes: '山林木王令午戌大',
    likesWhy: '虎为山林之王，喜山木林居所；喜午戌三合，喜王令大字显威',
    dislikes: '申巳猴纟小',
    dislikesWhy: '寅申相冲，忌猴形；寅巳相害，虎威忌小字削弱'
  },
  兔: {
    likes: '艹木禾米亥未卯口宀',
    likesWhy: '兔为食草动物，喜艹木禾；喜亥未三合贵人；喜口宀洞穴',
    dislikes: '酉鸡金鸟日',
    dislikesWhy: '卯酉相冲，忌鸡形；金克木不利兔'
  },
  龙: {
    likes: '氵水雨子申辰王令大',
    likesWhy: '龙喜水（氵雨）兴云布雨；喜子申三合；喜王令大字尊严',
    dislikes: '戌犬犭山丘土',
    dislikesWhy: '辰戌相冲，忌犬形；龙在天不在山，忌土丘压抑'
  },
  蛇: {
    likes: '木艹土田酉丑巳虫',
    likesWhy: '蛇喜草木土田栖息；喜酉丑三合贵人',
    dislikes: '亥猪寅虎氵水火日',
    dislikesWhy: '巳亥相冲，忌猪形；寅巳相害，忌虎形；水火相激不利蛇'
  },
  马: {
    likes: '艹木禾寅午戌辶火',
    likesWhy: '马食草，喜艹木禾；喜寅戌三合；喜辶奔驰；喜火旺运',
    dislikes: '子鼠氵水牛田',
    dislikesWhy: '午子相冲，忌鼠形；水克火不利马；耕田束缚马性'
  },
  羊: {
    likes: '艹木禾卯亥未辶口',
    likesWhy: '羊食草，喜艹木禾；喜卯亥三合贵人；喜辶口安适',
    dislikes: '丑牛犭月肉',
    dislikesWhy: '未丑相冲，忌牛形；羊素食忌肉月旁'
  },
  猴: {
    likes: '木山林王令子辰辶',
    likesWhy: '猴居山林，喜木山；喜子辰三合；喜辶升迁；喜王令显贵',
    dislikes: '寅虎亥豕',
    dislikesWhy: '申寅相冲，忌虎形；申亥相害，忌猪形'
  },
  鸡: {
    likes: '米豆禾艹丑巳酉山',
    likesWhy: '鸡食五谷，喜米豆禾；喜巳丑三合贵人；喜山上高栖',
    dislikes: '卯兔犭犬口',
    dislikesWhy: '酉卯相冲，忌兔形；鸡畏犬口被食'
  },
  狗: {
    likes: '宀冖辶口人寅午戌',
    likesWhy: '狗喜宀辶有家有主；喜寅午三合；喜人口忠诚护主',
    dislikes: '辰龙犭未羊肉月',
    dislikesWhy: '戌辰相冲，忌龙形；狗性忠忌犭旁攻击；忌肉月血腥'
  },
  猪: {
    likes: '米豆禾艹宀冖亥卯未辶',
    likesWhy: '猪喜五谷米豆禾有食；喜亥卯三合贵人；喜宀辶安居',
    dislikes: '巳蛇申示犭',
    dislikesWhy: '亥巳相冲，忌蛇形；申亥相害；忌示（祭祀）犭（攻击）'
  }
};

export function getZodiacPrefs(zodiac) {
  return ZODIAC_PREFS[zodiac] || null;
}

export function checkZodiacChar(zodiac, obj) {
  // obj can be a character string or a character object with radical field
  const char = typeof obj === 'string' ? obj : obj.char;
  const radical = typeof obj === 'object' ? obj.radical : '';
  const prefs = ZODIAC_PREFS[zodiac];
  if (!prefs) return { ok: true, reason: '' };

  // Check using radical field first (more accurate), fall back to char.includes
  const hasRad = (rad) => {
    if (radical && radical === rad) return true;
    if (radical && radical.length > 1 && radical.includes(rad)) return true;
    return char === rad || char.includes(rad);
  };

  for (const rad of prefs.dislikes || '') {
    if (hasRad(rad)) {
      return { ok: false, reason: `生肖${zodiac}忌用含"${rad}"旁的字（${prefs.dislikesWhy}）` };
    }
  }

  const liked = [];
  for (const rad of prefs.likes || '') {
    if (hasRad(rad)) liked.push(rad);
  }
  if (liked.length) {
    return { ok: true, liked: true, reason: `生肖${zodiac}宜用"${liked.join('、')}"旁，${prefs.likesWhy?.split('；')[0] || '吉利'}` };
  }

  return { ok: true, reason: '' };
}

export function getZodiacNamingAdvice(zodiac) {
  const prefs = ZODIAC_PREFS[zodiac];
  if (!prefs) return null;
  return {
    zodiac,
    likes: prefs.likes,
    likesWhy: prefs.likesWhy,
    dislikes: prefs.dislikes,
    dislikesWhy: prefs.dislikesWhy
  };
}
