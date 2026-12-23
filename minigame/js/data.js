/* 由 tools/build-minigame.js 从 js/data.js 复制，请改源文件 */
/* 西游八十一难塔防 · 数据表：法宝（防御塔）、妖怪、八十一难关卡 */
(function (root) {
  'use strict';

  /* 法宝 / 神通（防御塔）
     range 单位：格；dmg 单次伤害；cd 攻击间隔（秒） */
  const TOWERS = [
    {
      id: 'bang', tag: '近战快打', name: '金箍棒', glyph: '棒', owner: '孙悟空', cost: 60,
      range: 1.7, dmg: 16, cd: 0.5, kind: 'melee', color: '#e0a526',
      desc: '近身快打，单体伤害，价廉物美。'
    },
    {
      id: 'pa', tag: '横扫一片', name: '九齿钉钯', glyph: '钯', owner: '猪八戒', cost: 95,
      range: 1.5, dmg: 14, cd: 1.15, kind: 'sweep', color: '#b9773f',
      desc: '一钯横扫，范围内所有妖怪同时受伤。'
    },
    {
      id: 'shan', tag: '群体减速', name: '芭蕉扇', glyph: '扇', owner: '铁扇公主', cost: 110,
      range: 2.6, dmg: 7, cd: 1.5, kind: 'gust', color: '#4fa58a',
      splash: 1.25, slow: 0.45, slowDur: 2.2,
      desc: '阴风一片，群体减速四成半，伤害低。'
    },
    {
      id: 'huo', tag: '溅射灼烧', name: '三昧真火', glyph: '火', owner: '红孩儿', cost: 140,
      range: 2.5, dmg: 12, cd: 1.3, kind: 'fire', color: '#e0562f',
      splash: 0.95, burn: 9, burnDur: 3,
      desc: '溅射并灼烧三秒，灼烧无视护甲，可打断妖王回血。'
    },
    {
      id: 'zhou', tag: '定身控场', name: '定身咒', glyph: '咒', owner: '孙悟空', cost: 160,
      range: 2.3, dmg: 10, cd: 2.6, kind: 'stun', color: '#d9c15a',
      stun: 1.0,
      desc: '喝一声“定”，单体定身一秒（妖王减效）。'
    },
    {
      id: 'jing', tag: '照妖增伤', name: '照妖镜', glyph: '镜', owner: '李天王', cost: 150,
      range: 2.8, dmg: 5, cd: 0.25, kind: 'beam', color: '#6fb6d9',
      vuln: 0.25, ramp: 0.08, rampMax: 1.2,
      desc: '镜光持续照射同一目标，伤害越照越高，并使其现形（受伤加二成半）。'
    },
    {
      id: 'zhuo', tag: '连环弹射', name: '金刚琢', glyph: '琢', owner: '太上老君', cost: 170,
      range: 3.0, dmg: 24, cd: 1.05, kind: 'bounce', color: '#c9ced6',
      bounces: 3, falloff: 0.75, hop: 2.3,
      desc: '圈子抛出后在妖群中弹射三次，逐次衰减。'
    },
    {
      id: 'hulu', tag: '远程收妖', name: '紫金葫芦', glyph: '葫', owner: '金角大王', cost: 230,
      range: 4.6, dmg: 110, cd: 2.4, kind: 'snipe', color: '#a968c9',
      execute: 0.15,
      desc: '超远射程，重击单体；残血小妖直接收入葫芦。'
    },
    {
      id: 'ta', tag: '重击轰炸', name: '玲珑宝塔', glyph: '塔', owner: '托塔天王', cost: 320,
      range: 3.6, dmg: 70, cd: 2.9, kind: 'bomb', color: '#e8c15c',
      splash: 1.5,
      desc: '宝塔镇妖，大范围重击，出手慢、造价高。'
    }
  ];

  /* 升级路径：伤害 / 射速，各五级 */
  const UPGRADE = {
    max: 5,
    dmgStep: 0.4,      // 每级 +40% 基础伤害
    rateStep: 0.87,    // 每级攻击间隔 ×0.87
    rangeStep: 0.03,   // 每升一级射程 +3%
    cost: function (base, lv) { return Math.round(base * (0.35 + 0.12 * lv) / 5) * 5; },
    sellRatio: 0.7
  };

  /* 妖怪 */
  const ENEMIES = {
    imp:    { name: '小妖',   glyph: '妖', hp: 34,  speed: 1.15, reward: 5,  r: 0.27, color: '#5d6b4a', from: 1 },
    wolf:   { name: '狼妖',   glyph: '狼', hp: 22,  speed: 2.0,  reward: 5,  r: 0.25, color: '#6b6f7a', from: 2,
              note: '跑得快，血薄。' },
    bat:    { name: '蝠妖',   glyph: '蝠', hp: 13,  speed: 1.7,  reward: 3,  r: 0.21, color: '#5a4a72', from: 3,
              note: '成群结队，适合范围法宝。' },
    bear:   { name: '熊罴怪', glyph: '罴', hp: 125, speed: 0.7,  reward: 14, r: 0.33, color: '#4a3b30', from: 5, armor: 3,
              note: '皮糙肉厚有护甲，零敲碎打效果差。' },
    shaman: { name: '巫妖',   glyph: '巫', hp: 55,  speed: 1.0,  reward: 11, r: 0.27, color: '#2f6f63', from: 8, heal: 0.05,
              note: '周期为周围妖怪疗伤，优先击杀。' },
    stone:  { name: '石精',   glyph: '石', hp: 85,  speed: 0.85, reward: 12, r: 0.3,  color: '#7b7b76', from: 11, immune: true,
              note: '顽石一块，不受减速与定身。' },
    elite:  { name: '妖将',   glyph: '将', hp: 330, speed: 0.8,  reward: 35, r: 0.37, color: '#7a2f2f', from: 4, armor: 2, lives: 3,
              note: '洞中头目，漏掉扣三点生命。' },
    boss:   { name: '妖王',   glyph: '王', hp: 950, speed: 0.5,  reward: 200, r: 0.47, color: '#8c1c13', from: 1, armor: 2, lives: 10 }
  };

  /* 妖王神通 */
  const ABILITIES = {
    summon: { name: '呼喝群妖', desc: '每隔数秒召来一群小妖助阵。' },
    charge: { name: '驾风疾行', desc: '周期性狂奔，期间不受减速与定身。' },
    shield: { name: '护体罡气', desc: '周期性生成护盾，需先打破。' },
    disarm: { name: '收摄法宝', desc: '周期性令附近法宝失灵两秒半。' },
    heal:   { name: '吐纳回元', desc: '持续回血，被灼烧时中断。' },
    split:  { name: '分身化形', desc: '被击败后化出数个分身继续前冲。' }
  };

  /* 地貌主题 */
  const THEMES = {
    mount: { name: '山林', g1: '#5c7748', g2: '#557043', path: '#c7b488', edge: '#8d7a52', deco: ['tree', 'tree', 'rock'] },
    water: { name: '江河', g1: '#3c6c84', g2: '#37647b', path: '#c2ae86', edge: '#7d6a48', deco: ['wave', 'wave', 'lotus'] },
    fire:  { name: '火山', g1: '#77392a', g2: '#6c3226', path: '#33262a', edge: '#d0652c', deco: ['flame', 'rock', 'flame'] },
    sand:  { name: '黄沙', g1: '#b28e4c', g2: '#a98646', path: '#e2d2a2', edge: '#8a6a34', deco: ['dune', 'rock', 'dune'] },
    cave:  { name: '洞府', g1: '#3a3347', g2: '#342e40', path: '#7c6e90', edge: '#231e2c', deco: ['spike', 'crystal', 'rock'] },
    city:  { name: '城郭', g1: '#6b6456', g2: '#635c4f', path: '#bcb09b', edge: '#4a4439', deco: ['house', 'lantern', 'house'] },
    snow:  { name: '冰雪', g1: '#b9c9d1', g2: '#adbfc8', path: '#7f95a1', edge: '#5b6f7a', deco: ['pine', 'ice', 'pine'] },
    cloud: { name: '云天', g1: '#6f82a6', g2: '#687b9f', path: '#e9dcab', edge: '#a8935a', deco: ['cloud', 'cloud', 'lotus'] }
  };

  /* 九九八十一难：[难名, 镇关妖王, 棋子字, 地貌, 神通, 典故] */
  const L = [
    ['金蝉遭贬', '轻慢心魔', '魔', 'cloud', 'heal', '如来座下金蝉子轻慢佛法，被贬下凡，转生东土。'],
    ['出胎几杀', '水贼刘洪', '贼', 'water', 'charge', '陈光蕊赴任途中遇害，江流儿未出世便险遭毒手。'],
    ['满月抛江', '江心恶蛟', '蛟', 'water', 'shield', '满月婴孩缚在木板上，顺江漂向金山寺。'],
    ['寻亲报冤', '贼首刘洪', '洪', 'city', 'summon', '玄奘十八岁寻母认亲，洗雪父仇。'],
    ['出城逢虎', '寅将军', '寅', 'mount', 'charge', '出长安未远，夜行误入虎穴。'],
    ['落坑折从', '熊山君', '熊', 'cave', 'shield', '跌入陷坑，两名随从被妖魔分食。'],
    ['双叉岭上', '特处士', '牛', 'mount', 'charge', '双叉岭猛虎长蛇拦路，幸遇猎户刘伯钦。'],
    ['两界山头', '六贼', '贼', 'mount', 'split6', '揭了五行山金帖收得悟空，转眼遇上眼耳鼻舌身意六贼。'],
    ['陡涧换马', '鹰愁涧孽龙', '龙', 'water', 'charge', '鹰愁涧白龙吞了白马，后化龙马驮经西去。'],
    ['夜被火烧', '金池长老', '僧', 'fire', 'summon', '观音禅院老僧贪图袈裟，深夜纵火。'],
    ['失却袈裟', '黑熊精', '罴', 'cave', 'shield', '黑风山熊罴趁火盗走锦襕袈裟。'],
    ['收降八戒', '猪刚鬣', '猪', 'mount', 'heal', '高老庄云栈洞，天蓬元帅错投猪胎。'],
    ['黄风怪阻', '虎先锋', '虎', 'sand', 'charge', '黄风岭虎先锋金蝉脱壳，掳走唐僧。'],
    ['请求灵吉', '黄风怪', '貂', 'sand', 'disarm', '三昧神风吹得悟空眼疼，须请灵吉菩萨的定风丹。'],
    ['流沙难渡', '流沙恶浪', '浪', 'water', 'shield', '八百流沙界，三千弱水深，鹅毛飘不起。'],
    ['收得沙僧', '流沙河妖', '沙', 'water', 'heal', '卷帘大将项挂九个骷髅，木叉持葫芦收服。'],
    ['四圣显化', '色欲心魔', '欲', 'cloud', 'disarm', '黎山老母与三位菩萨化作母女，试探禅心。'],
    ['五庄观中', '清风明月', '童', 'mount', 'split2', '偷吃人参果，推倒果树，被二仙童骂了半夜。'],
    ['难活人参', '镇元大仙', '仙', 'cloud', 'disarm', '镇元子袖里乾坤拿人，悟空遍访仙方医树。'],
    ['贬退心猿', '白骨夫人', '骨', 'mount', 'split3', '尸魔三戏唐三藏，圣僧恨逐美猴王。'],
    ['黑松林失散', '波月洞妖头', '妖', 'mount', 'summon', '黑松林中唐僧误入碗子山波月洞。'],
    ['宝象国捎书', '黄袍怪', '袍', 'city', 'charge', '替百花羞公主捎家书到宝象国。'],
    ['金銮殿变虎', '奎木狼', '奎', 'city', 'disarm', '黄袍怪一口水把唐僧变作斑斓猛虎。'],
    ['平顶山逢魔', '银角大王', '银', 'mount', 'disarm', '银角遣三座大山压住悟空，葫芦净瓶专装人。'],
    ['莲花洞高悬', '金角大王', '金', 'cave', 'summon', '师徒被高吊莲花洞，悟空巧换五件宝贝。'],
    ['乌鸡国救主', '假乌鸡国王', '假', 'city', 'shield', '国王鬼魂夜谒唐僧，八戒下井驮出尸身。'],
    ['被魔化身', '青毛狮子', '狮', 'city', 'split2', '妖魔变作唐僧模样，真假难分。'],
    ['号山逢怪', '火云洞六健将', '健', 'mount', 'split6', '枯松涧前，红孩儿吊在树上装作落难孩童。'],
    ['风摄圣僧', '红孩儿', '婴', 'fire', 'charge', '一阵旋风平地卷起，摄走了唐僧。'],
    ['心猿遭害', '圣婴大王', '炎', 'fire', 'disarm', '三昧真火烧得悟空火气攻心，险些丧命。'],
    ['请圣降妖', '莲台红孩儿', '孩', 'fire', 'shield', '观音以天罡刀化莲台收伏，红孩儿做了善财童子。'],
    ['黑河沉没', '小鼍龙', '鼍', 'water', 'charge', '黑水河艄公乃鼍龙所化，船到中流沉了师父。'],
    ['搬运车迟', '虎力大仙', '虎', 'city', 'summon', '车迟国五百僧人为道士拽车服苦役。'],
    ['大赌输赢', '鹿力大仙', '鹿', 'city', 'heal', '坐禅、隔板猜枚，又赌砍头剖腹下油锅。'],
    ['祛道兴僧', '羊力大仙', '羊', 'city', 'shield', '冷龙护体下油锅，三妖现形，国王重兴僧门。'],
    ['路逢大水', '斑衣鳜婆', '鳜', 'snow', 'disarm', '通天河八百里，一夜大雪冻结河面。'],
    ['身落天河', '灵感大王', '感', 'water', 'charge', '冰面崩裂，唐僧坠入水鼋之第。'],
    ['鱼篮现身', '金鱼精', '鱼', 'water', 'shield', '观音未及梳妆，提竹篮收了莲池金鱼。'],
    ['金兜山遇怪', '独角兕大王', '兕', 'mount', 'disarm', '贪了妖洞三件纳锦背心，被缚入金兜洞。'],
    ['普天神难伏', '金刚琢兕王', '琢', 'cave', 'disarm', '白森森一个圈子，套尽诸天神兵火器。'],
    ['问佛根源', '青牛精', '牛', 'cloud', 'shield', '如来暗示根源，太上老君持扇收回青牛。'],
    ['吃水遭毒', '如意真仙', '如', 'water', 'heal', '误饮子母河水成胎，须取破儿洞落胎泉。'],
    ['西梁国留婚', '情关心魔', '情', 'city', 'heal', '女儿国国王愿以一国之富招赘御弟。'],
    ['琵琶洞受苦', '蝎子精', '蝎', 'cave', 'charge', '倒马毒桩连如来也扎得疼，昴日星官一啼现形。'],
    ['再贬心猿', '草寇头领', '寇', 'mount', 'summon', '悟空打杀草寇，唐僧念起紧箍咒再逐行者。'],
    ['难辨猕猴', '六耳猕猴', '猕', 'cloud', 'split2', '二心搅乱大乾坤，真假行者一路打上灵山。'],
    ['路阻火焰山', '火焰山火精', '焰', 'fire', 'heal', '八百里火焰，四周寸草不生。'],
    ['求取芭蕉扇', '铁扇公主', '扇', 'fire', 'charge', '一调芭蕉扇，悟空被扇出五万余里。'],
    ['收缚魔王', '牛魔王', '魔', 'fire', 'shield', '大力王七十二变，诸天神佛合围方现本相。'],
    ['赛城扫塔', '奔波儿灞', '灞', 'city', 'split2', '祭赛国金光寺失了舍利，悟空扫塔拿住两个小妖。'],
    ['取宝救僧', '九头虫', '九', 'water', 'split4', '碧波潭九头驸马，被二郎神细犬咬下一头。'],
    ['棘林吟咏', '杏仙', '杏', 'mount', 'heal', '荆棘岭八百里，木仙庵松竹柏桧邀僧谈诗。'],
    ['小雷音遇难', '黄眉大王', '眉', 'cloud', 'shield', '假设雷音寺，一副金铙合住孙行者。'],
    ['诸天神遭困', '黄眉老佛', '袋', 'cloud', 'disarm', '人种袋一抛，二十八宿五方揭谛尽被装去。'],
    ['稀柿衕秽阻', '红鳞大蟒', '蟒', 'mount', 'charge', '七绝山烂柿淤路，八戒变大猪拱开秽道。'],
    ['朱紫国行医', '有来有去', '卒', 'city', 'charge', '悬丝诊脉，乌金丹医好国王三年相思病。'],
    ['拯救疲癃', '麒麟山先锋', '锋', 'city', 'summon', '赛太岁遣先锋来朱紫国索要宫女。'],
    ['降妖取后', '赛太岁', '犼', 'cave', 'disarm', '紫金铃放火放烟放沙，金毛犼本是观音坐骑。'],
    ['七情迷没', '七蜘蛛精', '蛛', 'cave', 'split7', '盘丝洞七个女妖脐中吐丝，濯垢泉里洗浴。'],
    ['多目遭伤', '百眼魔君', '蜈', 'cave', 'disarm', '黄花观千只眼放金光，毗蓝婆一根绣花针破之。'],
    ['路阻狮驼', '青毛狮王', '狮', 'mount', 'summon', '狮驼岭四万七八千小妖，小钻风敲梆巡山。'],
    ['怪分三色', '黄牙白象', '象', 'cave', 'charge', '长鼻卷人，阴阳二气瓶装了行者。'],
    ['城里遇灾', '金翅大鹏', '鹏', 'city', 'charge', '狮驼城满城皆妖，大鹏一翅九万里。'],
    ['请佛收魔', '狮驼三魔', '魔', 'cloud', 'split3', '如来亲率文殊普贤，收伏狮象鹏三魔。'],
    ['比丘救子', '白鹿国丈', '鹿', 'city', 'heal', '国丈要一千一百一十一个小儿心肝作药引。'],
    ['辨认真邪', '白面狐狸', '狐', 'city', 'split2', '悟空变作假唐僧剖出一堆心来，独无黑心。'],
    ['松林救怪', '地涌夫人', '涌', 'mount', 'charge', '黑松林中绑着的女子，正是陷空山妖精。'],
    ['僧房卧病', '金鼻白毛鼠', '鼠', 'city', 'summon', '镇海禅林寺唐僧染病三日，寺僧接连被吃。'],
    ['无底洞遭困', '半截观音', '洞', 'cave', 'shield', '陷空山无底洞周围三百余里，妖精乃李天王义女。'],
    ['灭法国难行', '灭法国巡城将', '将', 'city', 'summon', '国王许愿要杀一万个和尚，师徒扮客商夜宿柜中。'],
    ['隐雾山遇魔', '南山大王', '豹', 'mount', 'split3', '艾叶花皮豹子精，使一条分瓣梅花计。'],
    ['凤仙郡求雨', '旱魃', '旱', 'sand', 'heal', '郡侯推倒供桌冒犯上天，凤仙郡三年不雨。'],
    ['失落兵器', '黄狮精', '黄', 'cave', 'disarm', '玉华州三件兵器夜放霞光，被豹头山妖精摄走。'],
    ['会庆钉钯', '豹头山群狮', '狻', 'cave', 'split6', '虎口洞摆钉钯会，狻猊白泽等六狮来助阵。'],
    ['竹节山遭难', '九灵元圣', '圣', 'cave', 'summon', '九头狮子一口噙一个，本是太乙救苦天尊坐骑。'],
    ['玄英洞受苦', '辟寒大王', '寒', 'snow', 'shield', '金平府元宵观灯，假佛偷香油摄走唐僧。'],
    ['赶捉犀牛', '辟尘大王', '犀', 'water', 'charge', '四木禽星追入西洋大海，擒了三只犀牛精。'],
    ['天竺招婚', '玉兔精', '兔', 'city', 'charge', '假公主抛绣球招驸马，捣药玉杵敌住金箍棒。'],
    ['铜台府监禁', '铜台府大盗', '盗', 'city', 'summon', '寇员外斋僧被劫，师徒蒙冤入狱。'],
    ['脱凡胎', '凡胎业障', '业', 'cloud', 'heal', '凌云渡独木桥，无底船上漂下旧日躯壳。'],
    ['通天河老鼋湿经', '通天河老鼋', '鼋', 'water', 'shield', '八十难后还少一难。老鼋问讯未得回音，将身一晃，连人带经翻入水中。']
  ];

  const LEVELS = L.map(function (a, i) {
    const m = /^([a-z]+)(\d*)$/.exec(a[4]);
    return {
      no: i + 1, name: a[0], boss: a[1], glyph: a[2], theme: a[3],
      ability: m[1], abilityN: m[2] ? +m[2] : 3, story: a[5]
    };
  });

  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function cnNum(n) {
    if (n < 10) return CN[n];
    const t = Math.floor(n / 10), o = n % 10;
    return (t > 1 ? CN[t] : '') + '十' + (o ? CN[o] : '');
  }

  const DATA = { TOWERS: TOWERS, UPGRADE: UPGRADE, ENEMIES: ENEMIES, ABILITIES: ABILITIES, THEMES: THEMES, LEVELS: LEVELS, cnNum: cnNum };
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  root.TD_DATA = DATA;
})((typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis));
