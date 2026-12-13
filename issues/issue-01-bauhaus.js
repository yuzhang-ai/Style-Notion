/**
 * 「审美每日积累」Issue 01 · 方案 A：魏玛印刷工坊（暖纸模数解剖台）
 * - 完整装载经 check_ai_tone.py 严格模式过检的活人感正文与全部 17 条跨媒介谱系档案
 * - 内置 4 项紧贴正文审美的原生交互：Hero X 光构成解剖仪 / 第 02 节破格破坏台 / 第 04 节双维筛选矩阵 + 全局 G 键网格透视 / 第 05 节双轨推拉对照镜 + 第 06 节 20 分钟迷你构成台（带 44px 手机压测与 PNG 导出）
 * - 导出 32 格包豪斯几何百叶窗翻转停靠转场引擎（runBauhausTileFlip），支持 3D 展台 ⇄ 左上 Hero 双向丝滑停靠
 */

const SPECIMEN_GROUPS = [
  {
    id: 'print',
    mediaKey: 'print',
    title: '出版物、杂志与报纸',
    countLabel: '4 件档案',
    note: '本组以校刊与展览印件为主。旧报纸暂不配图，已检得的相关报章扫描要么许可不足以支持嵌入，要么属于后世文字重排。',
    items: [
      {
        title: 'Joost Schmidt · 包豪斯展览海报',
        mediaTag: '海报',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1923 · Weimar · Public Domain（Commons）',
        img: 'assets/joost-schmidt-1923.jpg',
        alt: 'Joost Schmidt 1923 魏玛包豪斯展览海报',
        contain: true,
        body: '1923 年魏玛展览的公共门面，整张画冲劲全在斜轴上。粗黑与大红条块斜着咬死画面，文字顺势弯过顶弧或嵌进几何体内部，把展期和地点直接推到眼前。同样靠大几何块占面积、文字服从结构，KONSTRUKTION 选择端端正正立在方格网上，靠右半部黑竖条切出非对称，再补进当代的网格线与拍速注脚。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Joost_Schmidt_Bauhausausstellung_1923_cropped.jpg' }],
      },
      {
        title: 'Moholy-Nagy ·《1919–1923》扉页',
        mediaTag: '出版物',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1923 · Public Domain（Commons；作者 life+70）',
        img: 'assets/moholy-staatliches-bauhaus-1923.jpg',
        alt: 'Moholy-Nagy 设计的 Staatliches Bauhaus 1919–1923 扉页',
        contain: true,
        body: '暖纸底上只落红黑两色，连一颗圆都没画，光凭字块就造出建筑体量。巨型红体字母 B 死死锁住左边栏，横纹和竖纹黑字交叉切过去，中间压着粗黑年份「1919 / 1923」，底部出版商名折成一只直角托底。只靠极少颜色和凶狠的字号落差，纸面照样很有气势。顺带核清署名：Commons 这页是全书扉页；同一本书的封面，多数馆藏目录另署 Herbert Bayer。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:StaatlichesBauhausTitelseite.jpg' }],
      },
      {
        title: '《bauhaus: Zeitschrift für Gestaltung》4:2 封面',
        mediaTag: '杂志',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1931-07 · Bauhaus Dessau · Public Domain（德国实体匿名出版物，发表+70）',
        img: 'assets/bauhaus-magazine-1931.jpg',
        alt: 'Bauhaus 杂志 1931 年 7 月号封面，含 Margaret Leischner 纺织作品',
        contain: true,
        body: '专治「包豪斯等于三原色贴纸」的刻板印象。1931 年 7 月号校刊把全小写无衬线刊名工整压在顶边，整片封面直接交给一张黑白织物特写（Margaret Leischner 的纺织作品）。粗白纱线与深色经纬自身就织出一张扎实的网格，半点红黄蓝也没用。它和 KONSTRUKTION 共享的是同一条纪律：网格坦荡露出来，标题自觉缩到边上。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Bauhaus_4-2_1931_cover.jpg' }],
      },
      {
        title: 'Herbert Bayer · Universal 字体方案',
        mediaTag: '字体样本',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '约 1925–1930 · 包豪斯字体实验（Bayer 卒于 1985，原件多仍受版权保护，仅文字档案）',
        img: null,
        body: 'Bayer 干脆提议取消大小写对立，拿圆规和直尺只造一套几何字母。他和 KONSTRUKTION 走着同一条念头：剥掉多余装饰，让模数规矩生成造型。区别在落点：Bayer 把这套规矩压进了单个字母的骨架，KONSTRUKTION 把它摊开成了整幅海报的色块面积。Commons 上流传的现代软件重绘字母表（常标 PD-text）属于当代复刻，本站不予嵌入，原件需查阅博物馆与档案馆目录。',
        links: [],
      },
    ],
  },
  {
    id: 'arch',
    mediaKey: 'arch',
    title: '建筑、产品与舞台',
    countLabel: '8 件档案',
    note: '',
    items: [
      {
        title: '德绍包豪斯校舍',
        mediaTag: '建筑',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1925–26 · 建筑：Walter Gropius · 照片：Mewes（Commons Public Domain）',
        img: 'assets/bauhaus-dessau-building.jpg',
        alt: '德绍包豪斯校舍外观照片',
        body: '把纸上的网格放大成能走进去的房子，看德绍校舍最直白。工坊翼一整面黑色框格玻璃幕墙铺开，旁边一块哑光灰墙体垂挂着白色无衬线竖排「BAUHAUS」，门廊底下压着一扇醒目的红门。海报靠平涂原色分出体量，建筑靠景深、光影反射和玻璃穿透说话，底下撑着骨架的依然是同一套模数秩序。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Bauhaus.JPG' }],
      },
      {
        title: 'Oskar Schlemmer ·《三人芭蕾》海报',
        mediaTag: '舞台 / 海报',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1924 计划演出 · Public Domain（Commons）',
        img: 'assets/schlemmer-triadic-ballet-1924.jpg',
        alt: 'Oskar Schlemmer 三人芭蕾 1924 计划演出海报',
        contain: true,
        body: '把活人套进圆球、圆锥和扁盘里跳舞，印到海报上是什么样？黄底红头红脚之间，巨大的黑色手绘字母「DAS TRIADISCHE BALLETT」直接缠进几何人偶的身体。这部舞剧构思早于 Schlemmer 入校，他在包豪斯任教期间带队巡演，让这批舞台图像进了公共印刷。KONSTRUKTION 把人物和情节撤得干干净净，只留纯平面色块；Schlemmer 的几何里始终留着身体姿态和剧场活气。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Das_Triadische_Ballett,_Plakat_f%C3%BCr_eine_geplante_Auff%C3%BChrung_1924.jpg' }],
      },
      {
        title: 'Marianne Brandt · 茶具（银与乌木）',
        mediaTag: '产品',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '约 1924（产品至 1929）· 照片 CC BY 3.0（Sailko / Commons）',
        img: 'assets/brandt-teapot-1924.jpg',
        alt: 'Marianne Brandt 包豪斯银与乌木茶具，约 1924',
        body: '圆形银盘上摆着一只半球碗和一只圆柱壶，壶身一侧铆着一块半圆形深色乌木把手。红黄蓝油墨在这里彻底退场，配色全交给敲打出来的银面反光与哑光深木。平面海报只管色块平衡，端上茶桌的器物每一道几何切口都得伺候倒水、隔热和手感。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Marianne_brandt_per_bauhaus,_servito_da_the,_in_argento_ed_ebano,_1924_(prodotto_entro_il_1929)_02.jpg' }],
      },
      {
        title: 'Carl Jakob Jucker / Wilhelm Wagenfeld · 包豪斯台灯',
        mediaTag: '产品',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1923–24 / 1924 · 照片 CC BY-SA 3.0（Sailko / Commons）',
        img: 'assets/wagenfeld-jucker-lamp.jpg',
        alt: 'Jucker 与 Wagenfeld 包豪斯台灯并列展陈',
        body: '两盏台灯并排站在展柜里，把工业复制的思路交代得清清楚楚：左侧 Jucker 版本用透明玻璃灯杆配厚玻璃圆盘，右侧 Wagenfeld 版本换作金属圆管与金属底座，顶上扣着同一款乳白蛋白玻璃半球灯罩，垂一条细拉链开关。圆和直线的极简分工让人立刻想起 KONSTRUKTION，只是台灯得发光散热，灯杆和底盘也得在桌上站得住，乳白玻璃把海报里封死的实色圆面变成了透光的薄壳。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Tischlampe_di_Carl_Jakob_Jucker_(left,_1923-24)_e_di_Wilhelm_Wagenfeld_(right,_1924).JPG' }],
      },
      {
        title: 'Peter Keler · 摇篮（Bauhaus-Wiege）',
        mediaTag: '产品',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1923 · 照片 Commons 标 Public Domain / CC0（GLAM on Tour Weimar）',
        img: 'assets/keler-cradle-1923.jpg',
        alt: 'Peter Keler 1923 包豪斯摇篮，彩色几何体块',
        body: '康定斯基色彩课真落到木工车间里，结出来的果子就是这架摇篮。两只大蓝木环架起一只明黄倒三角木斗，两侧编着藤面，里头铺一块正红长方垫，底尖压着黑木圆轴，一推就能摇。原色几何加硬朗外轮廓，视觉脾气和 KONSTRUKTION 挨得很近；落到真实家具上，每块颜色都带着木板厚度、投影和榫接承重。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Bauhauswiege_DSC9004.jpg' }],
      },
      {
        title: 'Moholy-Nagy ·《Z VII》',
        mediaTag: '绘画',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1926 · Public Domain（作者 1946 年去世；Commons PD-Art）',
        img: 'assets/moholy-z-vii-1926.jpg',
        alt: 'Moholy-Nagy 绘画 Z VII，1926，几何透明色面',
        body: 'KONSTRUKTION 把不透明油墨一块块压实印在网格里，Moholy 在这幅油画里偏要把色块画透。土黄底面上拉出斜向光带，一条带黑圆点的灰条斜挂左侧，深色圆盘被半透明的红白灰竖横条层层叠住，像几块彩色玻璃摞在光里。同样不讲故事、只摆几何，透明叠层和笔触一下就把空间推开了。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:L%C3%A1szl%C3%B3_Moholy-Nagy,_Z_VII,_1926_(nga).jpg' }],
      },
      {
        title: 'Moholy-Nagy · Photogram',
        mediaTag: '摄影构成',
        relKey: 'school',
        relLabel: '本校作品',
        meta: '1926 · CC0 1.0（Metropolitan Museum of Art / Commons）',
        img: 'assets/moholy-fotogramm-1926.jpg',
        alt: 'Moholy-Nagy 1926 摄影构成 photogram，MET 藏',
        contain: true,
        body: '不用镜头，直接把人手、扁平器具和斜向细格压在感光纸上开灯曝光。纯白剪影、烟灰叠影和纤细交错的阴影全靠光线遮挡印出来，纸上既没有印刷三原色，也没有裁切准星。这张作品紧跟在建筑与器物后面，正好接住包豪斯教师把构成推向「光与材料」的这一步；它属于静帧感光构成，下面的电影分组只收运动影像。',
        links: [{ label: 'Wikimedia Commons ↗', href: 'https://commons.wikimedia.org/wiki/File:Fotogramm_MET_DP111649.jpg' }],
      },
      {
        title: 'New Bauhaus / Institute of Design（芝加哥）',
        mediaTag: '教学迁徙',
        relKey: 'inherit',
        relLabel: '后世继承',
        meta: '1937 起 · Moholy-Nagy 创立 · 仅文字档案',
        img: null,
        body: '魏玛和德绍的校门关上后，Moholy-Nagy 带着教学体系渡海去了芝加哥。他带走的是材料实验、摄影训练与整体设计思维，没有把魏玛海报的红黄蓝外壳原样打包照搬。这里属于同一位核心教师亲手迁校，和外部设计师的间接师承（比如 Saul Bass 经由 Kepes 接上的那条线）性质有别。当代校舍照片多受版权保护，本条只留文字记录。',
        links: [{ label: 'IIT ID 校史 ↗', href: 'https://id.iit.edu/new-bauhaus/' }],
      },
    ],
  },
  {
    id: 'film',
    mediaKey: 'screen',
    title: '电影、电视剧',
    countLabel: '2 件档案 + 2 项延伸观看',
    note: '早期抽象短片多在版权保护期内，Commons 上也缺许可明确的静帧，本组只留文字档案。',
    items: [
      {
        title: 'Hans Richter《Rhythmus 21》',
        mediaTag: '抽象电影',
        relKey: 'visual',
        relLabel: '仅视觉相似',
        meta: '通常标 1921（成片与首映年代仍有争议）· 德国抽象短片 · 仅文字档案',
        img: null,
        body: '黑白矩形跟着节拍反复胀缩，干脆利落地切出银幕，这是早期抽象电影绕不开的样本。影史常把它放进 Richter 与 Eggeling 的卷轴实验，以及和风格派（De Stijl）的往来里讨论，跟包豪斯课堂作业并无归属关系。把纯几何放进时间节拍里，这一点恰好能和 KONSTRUKTION 隔空对照，只是银幕上只走黑白，少了红黄蓝印刷色和校刊式网格标注。Richter 卒于 1976 年，影片在多数法域仍在保护期内，本站不托管截帧。',
        links: [{ label: 'filmportal.de ↗', href: 'https://www.filmportal.de/en/movie/rhythmus-21_' }],
      },
      {
        title: 'Fernand Léger / Dudley Murphy《Ballet mécanique》',
        mediaTag: '抽象电影',
        relKey: 'visual',
        relLabel: '仅视觉相似',
        meta: '1924 · 常与 1920s 机械与抽象影像并置讨论 · 仅文字档案',
        img: null,
        body: '齿轮、反光厨具和急促剪辑把工业机械剪成了视觉鼓点。靠重复形制造节拍，和 KONSTRUKTION 标出的 120 BPM 确有几分呼应，但它通篇靠实拍物与快节奏蒙太奇驱动，和平面色块构成各自成路。目前查不到主创自述受包豪斯影响的可靠出处，故归入「仅视觉相似」；Commons 也未检得许可明确的该片静帧，本条不配图。片名虽带「芭蕾」，和 Schlemmer 的舞台剧《三人芭蕾》并无干系。',
        links: [],
      },
    ],
    extend: [
      {
        html: '<strong>《Die Neue Zeit》</strong>（英题 Bauhaus - A New Era，2019）：用剧情剧重演建校风云；布景与戏服出自当代剧组设计，当作历史剧看就好，和 1920 年代构成原件分开看。不嵌入剧照。预告页：<a href="https://bauhaus100.uni-weimar.de/en/news/news-post/titel/3-september-advance-premiere-of-the-bauhaus-series-die-neue-zeit/" target="_blank" rel="noopener">Bauhaus100 / Uni Weimar ↗</a>',
      },
      {
        html: '<strong>DW《bauhausWORLD》</strong>与 <strong>BBC《Bauhaus 100》</strong>（约 2017–2019）：两部纪录片顺着百年脉络做采访与档案实拍，画面均受版权保护。官方页：<a href="https://www.dw.com/en/bauhausworld/a-46513525" target="_blank" rel="noopener">DW ↗</a> · <a href="https://www.bbc.co.uk/programmes/m0007trf" target="_blank" rel="noopener">BBC ↗</a>',
      },
    ],
  },
  {
    id: 'anime',
    mediaKey: 'screen',
    title: '动画与动漫',
    countLabel: '2 件档案',
    note: '其他动画与动漫片头暂不收录。缺少创作者自述或设计史师承佐证，光凭「看着像」写不进谱系。',
    items: [
      {
        title: 'Saul Bass 电影片头（1950s 起）',
        mediaTag: '片头设计',
        relKey: 'inherit',
        relLabel: '后世继承',
        meta: '美国 · 现代主义片头 · 仅文字档案',
        img: null,
        body: '这条师承链条查得到实名档案：Saul Bass 在 Brooklyn College 师从 György Kepes，而 Kepes 曾与 Moholy-Nagy 共事，参与了 New Bauhaus 教学脉络。洛杉矶书评与 RIT Cary 馆藏说明都写明了这段师承，因此划进「后世继承」。翻看 Bass 的经典片头，大块平涂色面、剪纸般的几何轮廓和极简字标，和 KONSTRUKTION 一样狠抓面积层级；只是 Bass 要替电影甩出悬念钩子、交代演职员表，靠剪辑和纸面动画推着走，没套 120 BPM 网格标注。片头帧与剧照均不嵌入。',
        links: [
          { label: 'LARB《Designed for Impact》↗', href: 'https://lareviewofbooks.org/article/designed-for-impact/' },
          { label: 'RIT Cary · Saul Bass ↗', href: 'https://www.rit.edu/carycollection/saul-bass' },
        ],
      },
      {
        title: '《Cowboy Bebop》片头（1998）',
        mediaTag: '动画 OP',
        relKey: 'visual',
        relLabel: '仅视觉相似',
        meta: 'Sunrise · 导演渡边信一郎 · 1998 TV 动画 · 仅文字档案',
        img: null,
        body: '高反差黑白闪切、满屏色条与角色剪影踩着爵士鼓点往外蹦。Art of the Title 和不少设计文章常拿它对照 Saul Bass 与希区柯克片头，但在公开材料里查不到主创声称直接取法包豪斯。挂「仅视觉相似」最公道：强节奏和大色域对比跟 KONSTRUKTION 有视觉共鸣，里面的角色叙事、枪支香烟符号和日式动画线条，走的完全是另一条路。不嵌入任何截帧。',
        links: [{ label: 'Art of the Title · Cowboy Bebop ↗', href: 'https://www.artofthetitle.com/title/cowboy-bebop/' }],
      },
    ],
  },
  {
    id: 'digital',
    mediaKey: 'digital',
    title: '当代开源或数字作品',
    countLabel: '1 件档案',
    note: '网上不少挂着包豪斯名头的开源生成器停在色板演示阶段，缺少完整画面与可核对论述，本期只拆许可清晰的 mg-styles-15。',
    items: [
      {
        title: 'mg-styles-15 ·「几何构成 / 包豪斯」KONSTRUKTION',
        mediaTag: '开源动态海报',
        relKey: 'visual',
        relLabel: '仅视觉相似',
        meta: '2026 · MIT License · Vincentwei1021',
        img: 'assets/poster-09-bauhaus-1280.jpg',
        alt: '本期对象：mg-styles-15 包豪斯几何构成帧 KONSTRUKTION',
        body: '绕一圈回到本期主角。作者把一套公开流传的几何词汇搬上了数字时间轴：纸底拉出细网格，大红圆与黄三角居中，蓝块和粗黑竖条守在右侧，边角再叠上 120 BPM 动态标注。仓库标题写着「几何构成 / 包豪斯」，但作者未给出包豪斯师生谱系或教学履历，因此诚实标作「仅视觉相似」（有意识的当代仿作，和历史师承分开记）。对比 1923 年魏玛展览海报，它把招贴信息抽空了，更像一张纯粹的视觉风格演示帧。MIT 许可白纸黑字写清楚，才能放心嵌图细拆。',
        links: [{ label: 'GitHub 仓库 ↗', href: 'https://github.com/Vincentwei1021/mg-styles-15' }],
      },
    ],
  },
];

function renderSpecimensHtml() {
  return SPECIMEN_GROUPS.map((group) => {
    const cardsHtml = group.items
      .map((item) => {
        const picHtml = item.img
          ? `<div class="bh-spec-pic${item.contain ? ' contain' : ''}"><img src="${item.img}" alt="${item.alt || item.title}" loading="lazy"></div>`
          : '';
        const linksHtml = item.links.length
          ? `<div class="bh-spec-link">${item.links
              .map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`)
              .join(' &nbsp;·&nbsp; ')}</div>`
          : '';
        return `
          <article class="bh-specimen" data-rel="${item.relKey}" data-media="${group.mediaKey}">
            ${picHtml}
            <div class="bh-spec-body">
              <div class="bh-spec-tags">
                <span class="bh-media-pill">${item.mediaTag}</span>
                <span class="bh-rel-badge ${item.relKey}">${item.relLabel}</span>
              </div>
              <h4>${item.title}</h4>
              <p class="bh-spec-meta">${item.meta}</p>
              <p>${item.body}</p>
              ${linksHtml}
            </div>
          </article>`;
      })
      .join('');

    const extendHtml = group.extend
      ? `<div class="bh-extend-box"><h4>延伸观看（题材向，不打关系标签）</h4><ul>${group.extend
          .map((e) => `<li>${e.html}</li>`)
          .join('')}</ul></div>`
      : '';
    const noteHtml = group.note ? `<p class="bh-group-note">${group.note}</p>` : '';

    return `
      <div class="bh-group-block" data-group-media="${group.mediaKey}">
        <h3 class="bh-group-title"><span>${group.title}</span><small>${group.countLabel}</small></h3>
        <div class="bh-specimen-grid">${cardsHtml}</div>
        ${noteHtml}
        ${extendHtml}
      </div>`;
  }).join('');
}

function buildIssue01Markup({ standalone = false } = {}) {
  const backControl = standalone
    ? `<a class="bh-back-btn" href="index.html">← 返回 3D 展廊</a>`
    : `<button type="button" class="bh-back-btn" data-bh-back>← 返回 3D 展廊</button>`;

  const footerBackControl = standalone
    ? `<a class="bh-back-btn" href="index.html">← 回到 3D 弧形展廊</a>`
    : `<button type="button" class="bh-back-btn" data-bh-back>← 回到 3D 弧形展廊</button>`;

  return `
  <div class="issue-bauhaus-root" id="issue01BauhausRoot">
    <div class="bh-grid-overlay" id="bhGridOverlay" aria-hidden="true">
      <div class="bh-grid-overlay-inner">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </div>
    </div>

    <header class="bh-topbar">
      <div class="bh-progress-track" aria-hidden="true"><i class="bh-progress-bar" id="bhProgressBar"></i></div>
      <div class="bh-topbar-in">
        ${backControl}
        <nav class="bh-top-nav" aria-label="第 1 期章节目录">
          <a href="#bh-see" data-bh-nav="bh-see">01 眼见</a>
          <a href="#bh-why" data-bh-nav="bh-why">02 机制</a>
          <a href="#bh-origin" data-bh-nav="bh-origin">03 溯源</a>
          <a href="#bh-lineage" data-bh-nav="bh-lineage">04 谱系</a>
          <a href="#bh-compare" data-bh-nav="bh-compare">05 对照</a>
          <a href="#bh-practice" data-bh-nav="bh-practice">06 一练</a>
          <a href="#bh-sources" data-bh-nav="bh-sources">07 来源</a>
        </nav>
        <button type="button" class="bh-grid-toggle" id="bhGridToggle" aria-pressed="false">网格 [G]</button>
      </div>
    </header>

    <main class="bh-wrap">
      <div class="bh-masthead-row bh-reveal-stagger">
        <span><i class="bh-stamp-dot" aria-hidden="true"></i>ISSUE 01 · 2026.12.11 · 几何构成 / 包豪斯</span>
        <span>WEIMAR PRINT-ATELIER · 二十拍构成 · KONSTRUKTION</span>
        <span>SCHLAG 13/20 · 120 BPM · M = 120 PX</span>
      </div>

      <!-- Hero：左图停靠位（承接 32 格几何翻转海报）+ 右侧主文案 -->
      <section class="bh-hero">
        <div class="bh-plate-box">
          <span class="bh-crop tl" aria-hidden="true">┼</span>
          <span class="bh-crop tr" aria-hidden="true">┼</span>
          <span class="bh-crop bl" aria-hidden="true">┼</span>
          <span class="bh-crop br" aria-hidden="true">┼</span>

          <div class="bh-hero-poster-slot" id="issueHeroPosterSlot">
            <img src="assets/poster-09-bauhaus-1280.jpg" width="1280" height="720" alt="KONSTRUKTION 动态海报静帧：中上部大红圆与下方黄三角，右上方蓝色矩形，右下蓝色半圆，右半部粗黑竖条">
            <svg class="bh-xray-svg" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
              <g id="bh-xray-grid" opacity="0">
                <g stroke="#111111" stroke-opacity="0.52" stroke-width="1.5" stroke-dasharray="6 5">
                  <line x1="160" y1="0" x2="160" y2="720"/><line x1="320" y1="0" x2="320" y2="720"/>
                  <line x1="480" y1="0" x2="480" y2="720"/><line x1="640" y1="0" x2="640" y2="720"/>
                  <line x1="800" y1="0" x2="800" y2="720"/><line x1="960" y1="0" x2="960" y2="720"/>
                  <line x1="1120" y1="0" x2="1120" y2="720"/>
                  <line x1="0" y1="180" x2="1280" y2="180"/><line x1="0" y1="360" x2="1280" y2="360"/>
                  <line x1="0" y1="540" x2="1280" y2="540"/>
                </g>
                <circle cx="640" cy="360" r="18" fill="none" stroke="#DD2E33" stroke-width="2.5"/>
                <line x1="610" y1="360" x2="670" y2="360" stroke="#DD2E33" stroke-width="2"/>
                <line x1="640" y1="330" x2="640" y2="390" stroke="#DD2E33" stroke-width="2"/>
                <rect x="24" y="18" width="215" height="28" fill="#111111"/>
                <text x="34" y="37" fill="#F2EDDA" font-family="monospace" font-size="14" font-weight="700">MODULAR GRID · M=120PX</text>
              </g>
              <g id="bh-xray-area" opacity="0">
                <rect x="444" y="64" width="268" height="268" fill="none" stroke="#111111" stroke-width="3" stroke-dasharray="10 6"/>
                <polygon points="578,332 456,645 700,645" fill="none" stroke="#111111" stroke-width="3" stroke-dasharray="10 6"/>
                <line x1="422" y1="64" x2="422" y2="332" stroke="#111111" stroke-width="4"/>
                <line x1="410" y1="64" x2="434" y2="64" stroke="#111111" stroke-width="3.5"/>
                <line x1="410" y1="332" x2="434" y2="332" stroke="#111111" stroke-width="3.5"/>
                <rect x="228" y="172" width="184" height="48" fill="#111111" stroke="#F2EDDA" stroke-width="2"/>
                <text x="242" y="194" fill="#F0C000" font-family="sans-serif" font-size="14" font-weight="800">主形占短边 ≈ 1/3</text>
                <text x="242" y="212" fill="#F2EDDA" font-family="monospace" font-size="12">红圆 + 黄三角主语</text>
              </g>
              <g id="bh-xray-color" opacity="0">
                <rect x="708" y="62" width="134" height="196" fill="rgba(24,72,144,0.22)" stroke="#184890" stroke-width="3"/>
                <rect x="822" y="62" width="110" height="585" fill="rgba(17,17,17,0.18)" stroke="#F0C000" stroke-width="3"/>
                <rect x="850" y="346" width="196" height="300" fill="rgba(24,72,144,0.22)" stroke="#184890" stroke-width="3"/>
                <rect x="942" y="106" width="298" height="54" fill="#184890"/>
                <text x="955" y="129" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="700">黑竖条破对称 · 蓝块右上/右下承重</text>
                <text x="955" y="149" fill="#D5E4FF" font-family="monospace" font-size="12">五色分工，绝不均分版面</text>
              </g>
              <g id="bh-xray-type" opacity="0">
                <rect x="80" y="20" width="210" height="36" fill="rgba(240,192,0,0.45)" stroke="#111111" stroke-width="2"/>
                <rect x="880" y="20" width="320" height="36" fill="rgba(240,192,0,0.45)" stroke="#111111" stroke-width="2"/>
                <rect x="80" y="662" width="520" height="36" fill="rgba(240,192,0,0.45)" stroke="#111111" stroke-width="2"/>
                <rect x="436" y="616" width="408" height="38" fill="#F0C000" stroke="#111111" stroke-width="2"/>
                <text x="450" y="640" fill="#111111" font-family="sans-serif" font-size="15" font-weight="800">文字全缩到四周纸边，绝不压主图形</text>
              </g>
            </svg>
          </div>

          <div class="bh-plate-foot bh-reveal-stagger d2">
            <div class="bh-xray-bar">
              <span class="bh-xray-label">X 光解剖：</span>
              <button type="button" class="bh-btn" data-bh-xray="grid">模数网格</button>
              <button type="button" class="bh-btn is-red" data-bh-xray="area">1/3 主形标尺</button>
              <button type="button" class="bh-btn is-blue" data-bh-xray="color">黑条与冷色</button>
              <button type="button" class="bh-btn is-yellow" data-bh-xray="type">纸边文字</button>
            </div>
            <a class="bh-raw-link" href="assets/poster-09-bauhaus.jpg" target="_blank" rel="noopener">检视原图 ↗</a>
          </div>
        </div>

        <div class="bh-hero-copy bh-reveal-stagger d2">
          <p class="bh-hero-kicker">NO. 01 · 2026.12.11 · 动态海报静帧</p>
          <h1 class="bh-hero-h1">先定面积，再谈红黄蓝</h1>
          <p class="bh-hero-sub">红圆压重心，黑条破对称，拆一张当代包豪斯构成帧。</p>
          <p class="bh-hero-lede">这张成片帧出自开源项目 <a href="https://github.com/Vincentwei1021/mg-styles-15" target="_blank" rel="noopener">mg-styles-15</a>（MIT 许可）里的「几何构成 / 包豪斯」条目。整篇只干两件事：先拆开眼睛在这张纸上落脚的规矩，再顺着 1919 年魏玛建校往下核对，从校刊器物一路看到早期抽象片与当代数字海报，把该连的线连实，把不挨边的划清。</p>

          <dl class="bh-meta-dl">
            <dt>类别</dt><dd>动态海报静帧</dd>
            <dt>标注可见</dt><dd class="bh-mono">SCHLAG 13/20 · WEIMAR 1919 · 120 BPM</dd>
            <dt>出处与许可</dt><dd>MIT · 出自 Vincentwei1021/mg-styles-15，局部裁切用于拆解</dd>
            <dt>阅读与动手</dt><dd>约 12–15 分钟 + 20 分钟练习</dd>
          </dl>

          <div>
            <div class="bh-swatches">
              <button type="button" class="bh-sw" data-bh-hex="#F2EDDA"><i style="background:#F2EDDA"></i>#F2EDDA 纸底</button>
              <button type="button" class="bh-sw" data-bh-hex="#DD2E33"><i style="background:#DD2E33"></i>#DD2E33 红</button>
              <button type="button" class="bh-sw" data-bh-hex="#F0C000"><i style="background:#F0C000"></i>#F0C000 黄</button>
              <button type="button" class="bh-sw" data-bh-hex="#184890"><i style="background:#184890"></i>#184890 蓝</button>
              <button type="button" class="bh-sw" data-bh-hex="#111111"><i style="background:#111111"></i>#111111 黑</button>
            </div>
            <p class="bh-tiny">以上五组色值为屏幕目测近似取样，仅供看画对照，和原仓库设计稿 Token 无关；点击色票可复制十六进制色值。</p>
          </div>
        </div>
      </section>

      <!-- 01 · 眼见为实 -->
      <section class="bh-chapter bh-reveal-stagger d3" id="bh-see">
        <div class="bh-ch-head">
          <div class="bh-ch-num"><b>01</b><span>眼见为实</span></div>
          <h2>视线先落哪，画就从哪说起</h2>
        </div>
        <div class="bh-prose">
          <p>第一眼准会刹在中上部那颗大红圆上。圆底正巧顶着下方大黄三角的尖顶，一圆一尖叠在一起，占下整张画的主语。左右两侧排开重复的红色半圆与扇形，齐齐锁在正方形格子里，把中心托亮，面积远远压在主形下面。左下聚起一团黑色半圆和短竖块，贴着底边压秤。</p>
          <p>蓝色没往满纸泼，只挑两处落脚：红圆右上方嵌一块带小凸耳的蓝色矩形，右下角压一颗蓝色大半圆，外侧顺势贴了三枚小蓝半圆，把冷色分量托住。真正拦住呆板镜像的，是右半部那根贯通上下的粗黑竖条，下半截还顺着格线拓宽了一档，一刀把左右劈开。</p>
          <p>视线往纸边挪，暖米色底子上浮着细网格，上下居中各印一枚黑色十字准星，四角留着裁切线，右下底边压着黄红蓝黑四格色标。所有德文与工艺字全部缩到纸缘，退进注释层。</p>
          <p>纸面可读标注有三处：左上印着 <span class="bh-mono">SCHLAG 13 / 20</span>，右上是 <span class="bh-mono">KINETISCHES PLAKAT · Nº 09 · WEIMAR 1919</span>，左下排着 <span class="bh-mono">BOGEN 09</span> 与 <span class="bh-mono">KONSTRUKTION IN 20 SCHLÄGEN · 120 BPM · M = 120 PX</span>。</p>
        </div>

        <div class="bh-details-3">
          <figure class="bh-fig">
            <div class="bh-fig-img"><img src="assets/detail-center.jpg" alt="局部：大红圆与下方黄三角尖顶" loading="lazy"></div>
            <figcaption><span class="bh-fig-idx">DETAIL 01 · 中心主语</span>大红圆紧贴下方黄三角尖顶，红与黄在格线交点碰头，撑起画面中心主语。</figcaption>
          </figure>
          <figure class="bh-fig">
            <div class="bh-fig-img"><img src="assets/detail-blue-rect.jpg" alt="局部：红圆右上蓝色矩形与右侧粗黑竖条" loading="lazy"></div>
            <figcaption><span class="bh-fig-idx">DETAIL 02 · 冷色与分割</span>蓝色矩形咬在红圆右上方，右侧紧靠粗黑竖条；放大细看，色块边缘带着轻微墨迹毛边。</figcaption>
          </figure>
          <figure class="bh-fig">
            <div class="bh-fig-img"><img src="assets/detail-red-field.jpg" alt="局部：左右红色半圆阵列与细网格" loading="lazy"></div>
            <figcaption><span class="bh-fig-idx">DETAIL 03 · 节奏阵列</span>红色半圆与扇形逐格铺排，顶排混入一枚黑扇形打断惯性，细浅网格在留白缝隙里隐约露头。</figcaption>
          </figure>
        </div>
      </section>

      <!-- 02 · 成立机制 + 破格破坏台 -->
      <section class="bh-chapter bh-reveal-stagger d4" id="bh-why">
        <div class="bh-ch-head">
          <div class="bh-ch-num"><b>02</b><span>成立机制</span></div>
          <h2>红黄蓝摆满纸，凭什么不乱？</h2>
        </div>

        <div class="bh-rules-grid">
          <div class="bh-rule-cell">
            <div class="bh-rule-idx">RULE 01 · 面积主次</div>
            <p>面积先分大小，主次立马立住。中轴那组红圆加黄三角，单块体量就吃到画幅短边约三分之一。左右两片的红色半圆数量虽多，被方格切碎之后甘心退成节拍阵列，不去抢主角分量。</p>
          </div>
          <div class="bh-rule-cell">
            <div class="bh-rule-idx">RULE 02 · 五色分工</div>
            <p>五种颜色各自领差事，绝不平分版面。红管脉冲和阵列，黄留在中下点题，蓝守住右上与右下两处冷色配重，粗黑竖条负责切开空间，暖米纸底则兜住全部高饱和油墨。</p>
          </div>
          <div class="bh-rule-cell">
            <div class="bh-rule-idx">RULE 03 · 网格与纸纹</div>
            <p>细网格和微毛边互相拉扯。理性模数把每条弧线和直角钉在格线上，略带粗糙感的纸底与墨边又把冰冷的矢量味压回去。抽掉网格只剩几个纯色块，贴个「包豪斯」标签也撑不起那股结构劲。</p>
          </div>
          <div class="bh-rule-cell">
            <div class="bh-rule-idx">RULE 04 · 文字退让</div>
            <p>文字老老实实退到纸边。版号、拍速和像素模数全都缩到极小，贴着四周白边站好。要是有谁把大号中文标题直接拍在红圆脸上，辛苦搭出来的秩序立刻塌掉。</p>
          </div>
        </div>

        <div class="bh-callout">
          <span class="bh-callout-title">避坑提醒 · 新手封面翻车对照</span>
          新手照这套视觉做封面，常见翻车就四样：红黄蓝黑四种颜色平分版面，整张画吵得像促销传单；大标题死压在主图形正中央；撤光网格线却照旧贴上「Bauhaus」名号；或者把康定斯基流传最广的色彩口诀（常被简写成「黄三角 / 红方 / 蓝圆」）当死定理往任何海报上套。抬头看一眼本期这帧：红配圆，黄配三角，蓝配矩形。构成语法讲究按画面重组，死背顺口溜反倒白练。
        </div>

        <div class="bh-lab-box">
          <div class="bh-chaos-canvas">
            <svg id="bhChaosSvg" viewBox="0 0 640 360" style="width:100%;height:100%;display:block"></svg>
          </div>
          <div class="bh-chaos-panel">
            <span class="bh-chaos-kicker">INTERACTIVE LAB · 包豪斯破格破坏台</span>
            <h3>点下面 4 个开关，亲手把好海报改丑</h3>
            <p>把上面四条规矩逐项拆掉，立刻能看清一张构成海报是怎么塌成廉价传单的。</p>
            <div class="bh-chaos-grid">
              <button type="button" class="bh-chaos-btn" data-bh-chaos="equalColors">
                <strong>① 三原色平均铺满</strong>
                <small>红黄蓝黑四等分版面</small>
              </button>
              <button type="button" class="bh-chaos-btn" data-bh-chaos="bigTitle">
                <strong>② 大标题压住红圆</strong>
                <small>粗大中文拍在主角脸上</small>
              </button>
              <button type="button" class="bh-chaos-btn" data-bh-chaos="noGrid">
                <strong>③ 抽掉网格与纸纹</strong>
                <small>纯白底、撤光准星格线</small>
              </button>
              <button type="button" class="bh-chaos-btn" data-bh-chaos="noBlackBar">
                <strong>④ 删掉黑竖条变死对称</strong>
                <small>左右完全镜像成墙纸</small>
              </button>
            </div>
            <div class="bh-chaos-diag" id="bhChaosDiag">当前状态：秩序完整 · 红圆黄三角占主导，黑竖条劈开对称，文字退在纸边。</div>
            <button type="button" class="bh-chaos-reset" id="bhChaosReset">↺ 一键恢复包豪斯构成秩序</button>
          </div>
        </div>
      </section>

      <!-- 03 · 风格溯源 -->
      <section class="bh-chapter" id="bh-origin">
        <div class="bh-ch-head">
          <div class="bh-ch-num"><b>03</b><span>风格溯源</span></div>
          <h2>从 1919 魏玛校舍走到动态网格</h2>
        </div>

        <div class="bh-prose">
          <p>一提包豪斯，不少人习惯把一百年现代设计全塞进同一个筐里。按史实把三段脉络拆开，眉目马上清楚：</p>
        </div>

        <div class="bh-layers-3">
          <div class="bh-layer-card">
            <span class="bh-layer-tag">01 · 创立节点</span>
            <p>1919 年，Walter Gropius 在魏玛创立国立包豪斯（Staatliches Bauhaus）。校史起点钉在这一年。</p>
          </div>
          <div class="bh-layer-card">
            <span class="bh-layer-tag">02 · 建校前上游影响</span>
            <p>工艺美术运动和教育改革思潮，加上德意志制造联盟（Deutscher Werkbund）与 Gesamtkunstwerk（整体艺术）观念，给包豪斯攒好了思想土壤。它们各有来路，属于上游源头，和包豪斯本尊各自独立。<a href="https://bauhauskooperation.de/en/knowledge/the-bauhaus/phases/the-origins" target="_blank" rel="noopener">Bauhaus Kooperation「The origins」↗</a> 把这段前史讲得很明晰。</p>
          </div>
          <div class="bh-layer-card">
            <span class="bh-layer-tag">03 · 闭校后迁徙与分叉</span>
            <p>1937 年，László Moholy-Nagy 在芝加哥办起 New Bauhaus，后来延续为伊利诺伊理工学院的 Institute of Design（见 <a href="https://id.iit.edu/new-bauhaus/" target="_blank" rel="noopener">IIT ID 校史 ↗</a>）。再往后成形的瑞士国际主义（International Typographic Style）与包豪斯确有谱系渊源，但重心落在数学网格、无衬线排版和客观摄影上，和三原色几何海报各有各的章法。</p>
          </div>
        </div>

        <ul class="bh-timeline">
          <li>
            <span class="bh-tl-year">1919</span>
            <span class="bh-tl-title">魏玛建校 · Walter Gropius</span>
            <span class="bh-tl-note">国立包豪斯创立。海报右上角印着「WEIMAR 1919」，只作历史坐标用，并不说明这帧画面画于 1919 年。</span>
          </li>
          <li>
            <span class="bh-tl-year">1921–1929</span>
            <span class="bh-tl-title">Oskar Schlemmer 任教与《三人芭蕾》巡演</span>
            <span class="bh-tl-note">Schlemmer 约在 1920/21 至 1929 年执教包豪斯。《三人芭蕾》构思更早，1922 年在斯图加特首演，1923 年魏玛包豪斯周期间演出，巡演把几何舞台造型推向公众视野。</span>
          </li>
          <li>
            <span class="bh-tl-year">1923</span>
            <span class="bh-tl-title">魏玛包豪斯展览与出版物</span>
            <span class="bh-tl-note">Joost Schmidt 画出展览海报，Moholy-Nagy 参与《Staatliches Bauhaus 1919–1923》视觉编排。大色块、非对称排版与粗黑分割正式进入公共印刷品。</span>
          </li>
          <li>
            <span class="bh-tl-year">1925–26</span>
            <span class="bh-tl-title">德绍校舍落成 · Walter Gropius</span>
            <span class="bh-tl-note">玻璃幕墙与穿插体量落地，平面模数从纸面落到了可步行的建筑立面。</span>
          </li>
          <li>
            <span class="bh-tl-year">1937→</span>
            <span class="bh-tl-title">芝加哥 New Bauhaus</span>
            <span class="bh-tl-note">教学体系跨越大西洋在芝加哥重启，贴合新土壤展开实验，没有原地复印魏玛老样式。</span>
          </li>
          <li>
            <span class="bh-tl-year">当代</span>
            <span class="bh-tl-title">动态海报与代码生成</span>
            <span class="bh-tl-note">网格走上时间轴，多出拍速（BPM）和像素模数。手头只有单帧截图，「120 BPM」在成片里是否逐拍合拍，看静帧无从证实。</span>
          </li>
        </ul>

        <div class="bh-prose">
          <p>Wassily Kandinsky 曾在包豪斯任教，他的《点·线·面》等著作收进了 Bauhausbücher 丛书。后世把他的色彩课压缩成「黄三角 / 红方 / 蓝圆」，拿来对本期这帧海报，形状和色块根本对不上号。看构成要记进脑子的是限定色、基本形与面积层级，背口诀帮不上忙。</p>
        </div>
      </section>

      <!-- 04 · 素材谱系（17 件档案 + 双维筛选矩阵） -->
      <section class="bh-chapter" id="bh-lineage">
        <div class="bh-ch-head">
          <div class="bh-ch-num"><b>04</b><span>素材谱系</span></div>
          <h2>纸面、实物与银幕里的真实脉络</h2>
        </div>

        <div class="bh-prose">
          <p>以下素材按媒介分五组，每条只挂一枚互斥标签。仍在版权保护期内的商业影视与动漫只留文字档案，不嵌入任何截帧；题材相关的剧集与纪录片归进「延伸观看」，不打关系标签。</p>
        </div>

        <div class="bh-taxonomy-bar">
          <div class="bh-tax-cell">
            <span class="bh-rel-badge school">本校作品</span><br>
            包豪斯在校期间的师生创作，以及校刊、校舍等学校公共面孔。
          </div>
          <div class="bh-tax-cell">
            <span class="bh-rel-badge direct">直接影响</span><br>
            存在可核对的师承、委托或创作者自述指向包豪斯方法（本期所收条目均未升格到这一档）。
          </div>
          <div class="bh-tax-cell">
            <span class="bh-rel-badge inherit">后世继承</span><br>
            学校关闭后的教学迁徙，或经可靠文献可追到的间接师承。
          </div>
          <div class="bh-tax-cell">
            <span class="bh-rel-badge visual">仅视觉相似</span><br>
            画面摆在一起能照出呼应，但查无上述履历或自述。
          </div>
        </div>

        <div class="bh-filter-toolbar">
          <div class="bh-filter-group">
            <span class="bh-filter-label">关系口径：</span>
            <button type="button" class="bh-fbtn is-on" data-bh-rel="all">全部（17）</button>
            <button type="button" class="bh-fbtn" data-bh-rel="school">本校作品（11）</button>
            <button type="button" class="bh-fbtn" data-bh-rel="inherit">后世继承（2）</button>
            <button type="button" class="bh-fbtn" data-bh-rel="visual">仅视觉相似（4）</button>
          </div>
          <div class="bh-filter-group">
            <span class="bh-filter-label">媒介：</span>
            <button type="button" class="bh-fbtn is-on" data-bh-media="all">全部</button>
            <button type="button" class="bh-fbtn" data-bh-media="print">出版</button>
            <button type="button" class="bh-fbtn" data-bh-media="arch">建筑器物</button>
            <button type="button" class="bh-fbtn" data-bh-media="screen">影视动画</button>
            <button type="button" class="bh-fbtn" data-bh-media="digital">当代数字</button>
          </div>
        </div>

        <div id="bhSpecimenContainer">
          ${renderSpecimensHtml()}
        </div>
      </section>

      <!-- 05 · 边界对照 + 双轨网格推拉镜 -->
      <section class="bh-chapter" id="bh-compare">
        <div class="bh-ch-head">
          <div class="bh-ch-num"><b>05</b><span>边界对照</span></div>
          <h2>同样用纯色几何，和商业扁平差在哪</h2>
        </div>

        <div class="bh-prose">
          <p><span class="bh-mono">mg-styles-15</span> 同一个仓库里，排在风格列表开头的是「01 扁平矢量」：画面四等分，蓝绿黄米四块亮底色里，分别摆着柱状图、对勾和红心，左下角留着一块浅米空档，四角写着「01 进步」「02 搞定」「03 心动」「04 攒钱」。两张图都靠纯色几何撑场，摆在一块儿看，骨头完全两样。</p>
        </div>

        <div class="bh-compare-layout">
          <div class="bh-ba-card">
            <div class="bh-ba-stage">
              <img src="assets/poster-01-flat-vector.jpg" alt="同库扁平矢量风格帧">
              <div class="bh-ba-clip" id="bhBaClip">
                <img src="assets/poster-09-bauhaus-1280.jpg" id="bhBaTopImg" alt="本期包豪斯构成帧">
              </div>
              <div class="bh-ba-grid" id="bhBaGrid"></div>
              <span class="bh-ba-tag l">09 · 几何构成</span>
              <span class="bh-ba-tag r">01 · 扁平矢量</span>
            </div>
            <div class="bh-ba-controls">
              <input type="range" id="bhBaRange" min="10" max="90" value="52" aria-label="双图对比推拉滑杆">
              <button type="button" class="bh-btn is-red" id="bhBaGridBtn">叠加同模数网格</button>
            </div>
            <p class="bh-tiny">对照帧同样来自 mg-styles-15（MIT 许可），关系标注为「仅视觉相似」：同属几何色块语言，混成一回事就看走眼了。</p>
          </div>

          <table class="bh-table">
            <thead>
              <tr>
                <th>观察点</th>
                <th>09 · 几何构成（KONSTRUKTION）</th>
                <th>01 · 扁平矢量（同库对照）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>主形</th>
                <td>单块大面积几何压住主语</td>
                <td>四格平分版面，偏产品图标语汇</td>
              </tr>
              <tr>
                <th>色板</th>
                <td>红黄蓝黑加暖纸底，各司其职</td>
                <td>高饱和数字平涂，偏产品插画配色</td>
              </tr>
              <tr>
                <th>网格</th>
                <td>细网格、准星与裁切线全部显露</td>
                <td>仅靠四宫格分块，网格不参与画面叙事</td>
              </tr>
              <tr>
                <th>文字</th>
                <td>工艺标注贴边缩小，主动退让</td>
                <td>偏产品功能说明口吻；字号虽小，但整张画靠图标和短语说话</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 06 · 今日一练 + 20 分钟迷你构成台 -->
      <section class="bh-chapter" id="bh-practice">
        <div class="bh-ch-head">
          <div class="bh-ch-num"><b>06</b><span>今日一练</span></div>
          <h2>20 分钟，动手做一张几何构成封面</h2>
        </div>

        <div class="bh-practice-grid">
          <ol class="bh-steps-ol">
            <li><span class="bh-step-n">01</span><span>形状只用圆、三角和矩形，颜色锁死红黄蓝黑加一种浅纸底。</span></li>
            <li><span class="bh-step-n">02</span><span>先立主角：让主形吃到画幅短边约三分之一，其余小图形只负责带节奏，别把面积切匀。</span></li>
            <li><span class="bh-step-n">03</span><span>标题压小贴边放，严禁压在主形身上。</span></li>
            <li><span class="bh-step-n">04</span><span>铺一层淡网格或准星，做完再试着关掉图层。关掉那一刻，看看秩序还在不在。</span></li>
            <li><span class="bh-step-n">05</span><span>把成品缩到手机通知栏宽度瞄一眼。主形依然一眼可辨，就算过关。</span></li>
          </ol>

          <div class="bh-studio-card">
            <div class="bh-studio-head">
              <h3>页内迷你构成台（实时验货）</h3>
              <span class="bh-mono" style="font-size:11.5px;color:#5A564C">3 形 · 5 色 · 44px 手机压测</span>
            </div>
            <div class="bh-studio-body">
              <svg class="bh-composer-svg" id="bhComposerSvg" viewBox="0 0 640 360"></svg>
              <div class="bh-phone-box">
                <span class="bh-phone-label">44px 手机通知栏压测</span>
                <div class="bh-phone-notif">
                  <div class="bh-phone-thumb" id="bhPhoneThumb"></div>
                  <div class="bh-phone-bars"><span></span><span style="width:62%"></span></div>
                </div>
                <div class="bh-comp-status" id="bhCompStatus">主形短边占比：36% ✓ 过关</div>
              </div>
            </div>
            <div class="bh-studio-controls">
              <label>主形比例：<input type="range" id="bhCompScale" min="14" max="52" value="36" style="vertical-align:middle;accent-color:#111"></label>
              <button type="button" class="bh-btn is-on" id="bhCompGridBtn">淡网格：开</button>
              <button type="button" class="bh-btn" id="bhCompShuffleBtn">换一组构图</button>
              <button type="button" class="bh-btn is-blue is-on" id="bhCompExportBtn">导出 PNG</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 07 · 来源核对 -->
      <section class="bh-chapter" id="bh-sources" style="border-bottom:0;padding-bottom:16px">
        <div class="bh-ch-head">
          <div class="bh-ch-num"><b>07</b><span>来源核对</span></div>
          <h2>出处、许可，以及目前证实不了的事</h2>
        </div>

        <ul class="bh-sources-list">
          <li>本期对象与对照帧：出自 <a href="https://github.com/Vincentwei1021/mg-styles-15" target="_blank" rel="noopener">Vincentwei1021/mg-styles-15</a>，许可见仓库 <a href="https://github.com/Vincentwei1021/mg-styles-15/blob/main/LICENSE" target="_blank" rel="noopener">MIT License</a>（Copyright (c) 2026 Vincentwei1021）；文中三张局部图为拆解裁切。</li>
          <li>色值边界：正文五组十六进制色值均凭屏幕目测近似取样，和原项目设计 Token 无关。</li>
          <li>动态节拍边界：画面标注的「120 BPM」是否与动态成片逐拍合拍，仅凭单帧静图无法证实，需核看原片。</li>
          <li>1920 年代公有领域平面与绘画：Joost Schmidt 1923 海报、Moholy-Nagy 1923 扉页、Oskar Schlemmer 1924 海报与 Moholy-Nagy《Z VII》（1926）均据 Wikimedia Commons 标注为 Public Domain（作者 life+70 或 PD-Art）。其中 Moholy-Nagy《1919–1923》扉页与多数馆藏另署 Herbert Bayer 的封面属不同页面。</li>
          <li>校刊封面：《bauhaus》杂志 4:2（1931 年 7 月号）封面据 Commons 按德国实体匿名出版物规则（发表+70）标为 Public Domain，封面含 Margaret Leischner 纺织作品。</li>
          <li>感光构成：Moholy-Nagy Photogram（1926）由大都会艺术博物馆（MET）提供，Commons 文件名 <span class="bh-mono">Fotogramm_MET_DP111649.jpg</span>，CC0 1.0。</li>
          <li>器物与校舍照片：Marianne Brandt 茶具照片为 CC BY 3.0（Sailko）；Jucker / Wagenfeld 台灯照片为 CC BY-SA 3.0（Sailko）；Peter Keler 摇篮照片为 Commons 文件 <span class="bh-mono">Bauhauswiege_DSC9004.jpg</span>（GLAM on Tour Weimar，页面标 Public Domain / CC0）；德绍校舍外观照片为 Commons <span class="bh-mono">File:Bauhaus.JPG</span>（摄影师 Mewes 声明 Public Domain）。</li>
          <li>校史与迁徙文献：<a href="https://bauhauskooperation.de/en/knowledge/the-bauhaus/phases/the-origins" target="_blank" rel="noopener">Bauhaus Kooperation</a>；<a href="https://id.iit.edu/new-bauhaus/" target="_blank" rel="noopener">IIT Institute of Design</a>。</li>
          <li>Saul Bass 教学谱系依据：<a href="https://lareviewofbooks.org/article/designed-for-impact/" target="_blank" rel="noopener">LARB《Designed for Impact》</a>；<a href="https://www.rit.edu/carycollection/saul-bass" target="_blank" rel="noopener">RIT Cary · Saul Bass</a>。</li>
          <li>影像与版权保留项：《Rhythmus 21》条目参考 <a href="https://www.filmportal.de/en/movie/rhythmus-21_" target="_blank" rel="noopener">filmportal.de</a>，Hans Richter 卒于 1976 年，本站不托管截帧；《Ballet mécanique》、《Cowboy Bebop》（参考 <a href="https://www.artofthetitle.com/title/cowboy-bebop/" target="_blank" rel="noopener">Art of the Title</a>）以及延伸观看里的剧集《Die Neue Zeit》（<a href="https://bauhaus100.uni-weimar.de/en/news/news-post/titel/3-september-advance-premiere-of-the-bauhaus-series-die-neue-zeit/" target="_blank" rel="noopener">Bauhaus100 / Uni Weimar</a>）与纪录片（<a href="https://www.dw.com/en/bauhausworld/a-46513525" target="_blank" rel="noopener">DW</a> / <a href="https://www.bbc.co.uk/programmes/m0007trf" target="_blank" rel="noopener">BBC</a>）同理，均不嵌入画面。</li>
          <li>字体样本保留项：Herbert Bayer Universal 属包豪斯字体实验，但 Bayer 卒于 1985 年，本站不嵌入现代软件重绘字母表，避免把当代矢量复刻当成 1920 年代原件。</li>
          <li>关系标注口径：全篇统一采用四类互斥标签（本校作品 / 直接影响 / 后世继承 / 仅视觉相似），判定标准列在第 04 节开头。「直接影响」本期未使用；剧集与纪录片归入题材向「延伸观看」，不打关系标签；<span class="bh-mono">mg-styles-15</span> 属有意当代仿作，标为「仅视觉相似」。</li>
        </ul>
      </section>

      <footer class="bh-footer">
        <span class="bh-mono">审美每日积累 · ISSUE 01 · WEIMAR PRINT-ATELIER</span>
        <div class="bh-footer-actions">
          <span>也可以看看 <a href="https://yuzhang-ai.github.io/ai-daily/" target="_blank" rel="noopener noreferrer">AI 每日简报 ↗</a></span>
          ${footerBackControl}
        </div>
      </footer>
    </main>
  </div>`;
}

/**
 * 挂载第 1 期包豪斯定制专题页并绑定全部原生交互
 */
export function mountIssue01(container, { standalone = false, onBackToGallery = null } = {}) {
  container.innerHTML = buildIssue01Markup({ standalone });
  const root = container.querySelector('#issue01BauhausRoot');
  const scrollTarget = standalone ? window : container;
  const cleanups = [];

  function on(el, type, fn, opts) {
    if (!el) return;
    el.addEventListener(type, fn, opts);
    cleanups.push(() => el.removeEventListener(type, fn, opts));
  }

  // 返回 3D 展廊按钮
  if (!standalone && typeof onBackToGallery === 'function') {
    root.querySelectorAll('[data-bh-back]').forEach((btn) => {
      on(btn, 'click', (e) => {
        e.preventDefault();
        onBackToGallery();
      });
    });
  }

  // 顶部导航锚点平滑滚动（在壳容器内部安全滚动）
  root.querySelectorAll('.bh-top-nav a').forEach((link) => {
    on(link, 'click', (e) => {
      const id = link.getAttribute('href')?.slice(1);
      const sec = id ? root.querySelector('#' + id) : null;
      if (!sec) return;
      e.preventDefault();
      if (standalone) {
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        const top = sec.offsetTop - 64;
        container.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  // 阅读进度条 + 章节高亮
  const progressBar = root.querySelector('#bhProgressBar');
  const navLinks = Array.from(root.querySelectorAll('.bh-top-nav a'));
  const chapters = navLinks
    .map((a) => ({ a, sec: root.querySelector('#' + a.dataset.bhNav) }))
    .filter((x) => x.sec);

  function syncScrollHud() {
    if (!standalone && container.hidden) return;
    const scrollTop = standalone ? window.scrollY : container.scrollTop;
    const maxScroll = standalone
      ? Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      : Math.max(1, container.scrollHeight - container.clientHeight);
    const ratio = Math.max(0, Math.min(1, scrollTop / maxScroll));
    if (progressBar) progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;

    let activeId = chapters[0]?.a.dataset.bhNav;
    if (scrollTop > 40) {
      for (const item of chapters) {
        const rectTop = item.sec.getBoundingClientRect().top;
        if (rectTop <= 160) activeId = item.a.dataset.bhNav;
      }
    }
    navLinks.forEach((a) => a.classList.toggle('is-active', a.dataset.bhNav === activeId));
  }
  on(scrollTarget, 'scroll', syncScrollHud, { passive: true });
  requestAnimationFrame(syncScrollHud);

  // 全局 12 列结构网格透视开关（按钮 + 键盘 G 键）
  const gridOverlay = root.querySelector('#bhGridOverlay');
  const gridToggle = root.querySelector('#bhGridToggle');
  function toggleGridOverlay() {
    const next = !gridOverlay.classList.contains('is-on');
    gridOverlay.classList.toggle('is-on', next);
    gridToggle.classList.toggle('is-on', next);
    gridToggle.setAttribute('aria-pressed', String(next));
  }
  on(gridToggle, 'click', toggleGridOverlay);
  on(window, 'keydown', (e) => {
    if (!standalone && container.hidden) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'g' || e.key === 'G') {
      toggleGridOverlay();
    }
  });

  // Hero X 光构成解剖仪
  root.querySelectorAll('[data-bh-xray]').forEach((btn) => {
    on(btn, 'click', () => {
      btn.classList.toggle('is-on');
      const g = root.querySelector('#bh-xray-' + btn.dataset.bhXray);
      if (g) g.setAttribute('opacity', btn.classList.contains('is-on') ? '1' : '0');
    });
  });

  // 色票一键复制
  root.querySelectorAll('[data-bh-hex]').forEach((btn) => {
    on(btn, 'click', () => {
      const hex = btn.dataset.bhHex;
      navigator.clipboard?.writeText(hex).catch(() => {});
      const prev = btn.innerHTML;
      btn.textContent = `已复制 ${hex}`;
      window.setTimeout(() => {
        btn.innerHTML = prev;
      }, 950);
    });
  });

  // 02 · 包豪斯破格破坏台
  const chaosState = { equalColors: false, bigTitle: false, noGrid: false, noBlackBar: false };
  const chaosSvg = root.querySelector('#bhChaosSvg');
  const chaosDiag = root.querySelector('#bhChaosDiag');
  function renderChaos() {
    if (!chaosSvg) return;
    const bg = chaosState.noGrid ? '#FFFFFF' : '#F2EDDA';
    let grid = '';
    if (!chaosState.noGrid) {
      for (let x = 40; x < 640; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="360" stroke="rgba(17,17,17,0.12)"/>`;
      for (let y = 40; y < 360; y += 40) grid += `<line x1="0" y1="${y}" x2="640" y2="${y}" stroke="rgba(17,17,17,0.12)"/>`;
      grid += `<text x="26" y="24" font-family="monospace" font-size="10" fill="#111">SCHLAG 13/20</text>
               <text x="454" y="24" font-family="monospace" font-size="10" fill="#111">WEIMAR 1919 · 120 BPM</text>
               <circle cx="320" cy="20" r="5" fill="none" stroke="#111"/><circle cx="320" cy="340" r="5" fill="none" stroke="#111"/>`;
    }
    let shapes = '';
    if (chaosState.equalColors) {
      shapes = `
        <rect x="40" y="36" width="276" height="142" fill="#DD2E33"/>
        <rect x="324" y="36" width="276" height="142" fill="#184890"/>
        <rect x="40" y="184" width="276" height="142" fill="#F0C000"/>
        <rect x="324" y="184" width="276" height="142" fill="#111111"/>
        <circle cx="178" cy="107" r="46" fill="#F0C000"/>
        <polygon points="462,202 414,306 510,306" fill="#DD2E33"/>`;
    } else {
      const rightBar = chaosState.noBlackBar
        ? `<path d="M472,72 A32,32 0 0,0 472,136 Z M506,72 A32,32 0 0,0 506,136 Z M472,136 A32,32 0 0,0 472,200 Z M506,136 A32,32 0 0,0 506,200 Z" fill="#DD2E33"/>`
        : `<rect x="372" y="42" width="58" height="84" fill="#184890"/>
           <rect x="430" y="42" width="44" height="278" fill="#111111"/>
           <path d="M474,186 A64,64 0 0,1 474,314 Z" fill="#184890"/>`;
      shapes = `
        <path d="M134,72 A32,32 0 0,1 134,136 Z M168,72 A32,32 0 0,1 168,136 Z M134,136 A32,32 0 0,1 134,200 Z M168,136 A32,32 0 0,1 168,200 Z" fill="#DD2E33"/>
        <circle cx="302" cy="112" r="64" fill="#DD2E33"/>
        <polygon points="302,176 238,318 366,318" fill="#F0C000"/>
        ${rightBar}`;
    }
    const bigTitle = chaosState.bigTitle
      ? `<rect x="76" y="128" width="488" height="92" fill="rgba(17,17,17,0.90)"/>
         <text x="320" y="186" text-anchor="middle" font-family="sans-serif" font-size="44" font-weight="900" fill="#FFFFFF">包豪斯几何海报</text>`
      : '';
    chaosSvg.innerHTML = `<rect width="640" height="360" fill="${bg}"/>${grid}${shapes}${bigTitle}`;

    const notes = [];
    if (chaosState.equalColors) notes.push('四色均分面积，画面吵成促销传单');
    if (chaosState.bigTitle) notes.push('大标题死压主形，主次立刻坍塌');
    if (chaosState.noGrid) notes.push('抽光网格与纸底，变成飘在白纸上的廉价贴纸');
    if (chaosState.noBlackBar) notes.push('撤掉黑竖条后左右对称发呆，毫无张力');

    if (chaosDiag) {
      if (notes.length === 0) {
        chaosDiag.textContent = '当前状态：秩序完整 · 红圆黄三角占主导，黑竖条劈开对称，文字退在纸边。';
        chaosDiag.style.borderLeftColor = '#F0C000';
      } else {
        chaosDiag.textContent = '破格诊断：' + notes.join('；') + '。';
        chaosDiag.style.borderLeftColor = '#DD2E33';
      }
    }
  }
  root.querySelectorAll('[data-bh-chaos]').forEach((btn) => {
    on(btn, 'click', () => {
      const k = btn.dataset.bhChaos;
      chaosState[k] = !chaosState[k];
      btn.classList.toggle('is-broken', chaosState[k]);
      renderChaos();
    });
  });
  on(root.querySelector('#bhChaosReset'), 'click', () => {
    Object.keys(chaosState).forEach((k) => { chaosState[k] = false; });
    root.querySelectorAll('[data-bh-chaos]').forEach((b) => b.classList.remove('is-broken'));
    renderChaos();
  });
  renderChaos();

  // 04 · 跨媒介谱系双维筛选
  let curRel = 'all';
  let curMedia = 'all';
  function applyFilters() {
    root.querySelectorAll('.bh-group-block').forEach((grp) => {
      let visibleCount = 0;
      grp.querySelectorAll('.bh-specimen').forEach((card) => {
        const okRel = curRel === 'all' || card.dataset.rel === curRel;
        const okMed = curMedia === 'all' || card.dataset.media === curMedia;
        const show = okRel && okMed;
        card.classList.toggle('is-hidden', !show);
        if (show) visibleCount += 1;
      });
      grp.classList.toggle('is-empty', visibleCount === 0);
    });
  }
  root.querySelectorAll('[data-bh-rel]').forEach((btn) => {
    on(btn, 'click', () => {
      curRel = btn.dataset.bhRel;
      root.querySelectorAll('[data-bh-rel]').forEach((b) => b.classList.toggle('is-on', b === btn));
      applyFilters();
    });
  });
  root.querySelectorAll('[data-bh-media]').forEach((btn) => {
    on(btn, 'click', () => {
      curMedia = btn.dataset.bhMedia;
      root.querySelectorAll('[data-bh-media]').forEach((b) => b.classList.toggle('is-on', b === btn));
      applyFilters();
    });
  });

  // 05 · 双轨网格推拉对照镜
  const baRange = root.querySelector('#bhBaRange');
  const baClip = root.querySelector('#bhBaClip');
  const baTopImg = root.querySelector('#bhBaTopImg');
  const baGrid = root.querySelector('#bhBaGrid');
  const baGridBtn = root.querySelector('#bhBaGridBtn');
  function syncBa() {
    if (!baRange || !baClip || !baTopImg) return;
    const pct = Number(baRange.value);
    baClip.style.width = `${pct}%`;
    baTopImg.style.width = `${10000 / Math.max(pct, 1)}%`;
  }
  on(baRange, 'input', syncBa);
  syncBa();
  on(baGridBtn, 'click', () => {
    const next = !baGridBtn.classList.contains('is-on');
    baGridBtn.classList.toggle('is-on', next);
    baGrid?.classList.toggle('is-on', next);
  });

  // 06 · 20 分钟迷你构成台 + 44px 手机压测 + PNG 导出
  const compSvg = root.querySelector('#bhComposerSvg');
  const phoneThumb = root.querySelector('#bhPhoneThumb');
  const compStatus = root.querySelector('#bhCompStatus');
  const compScale = root.querySelector('#bhCompScale');
  const compGridBtn = root.querySelector('#bhCompGridBtn');
  let compPreset = 0;
  let compGridOn = true;

  function buildComposerInner(pct) {
    const r = (360 * (pct / 100)) * 0.5;
    let grid = '';
    if (compGridOn) {
      for (let x = 64; x < 640; x += 64) grid += `<line x1="${x}" y1="0" x2="${x}" y2="360" stroke="rgba(17,17,17,0.13)" stroke-width="1.5"/>`;
      for (let y = 60; y < 360; y += 60) grid += `<line x1="0" y1="${y}" x2="640" y2="${y}" stroke="rgba(17,17,17,0.13)" stroke-width="1.5"/>`;
      grid += `<circle cx="320" cy="22" r="6" fill="none" stroke="#111" stroke-width="1.5"/>
               <circle cx="320" cy="338" r="6" fill="none" stroke="#111" stroke-width="1.5"/>`;
    }
    const presets = [
      `<circle cx="272" cy="144" r="${r}" fill="#DD2E33"/>
       <polygon points="272,${144 + r} ${272 - r * 0.96},324 ${272 + r * 0.96},324" fill="#F0C000"/>
       <rect x="436" y="36" width="44" height="288" fill="#111111"/>
       <rect x="352" y="44" width="84" height="88" fill="#184890"/>
       <path d="M480,188 A68,68 0 0,1 480,324 Z" fill="#184890"/>
       <path d="M64,96 A40,40 0 0,1 64,176 Z M108,96 A40,40 0 0,1 108,176 Z M64,176 A40,40 0 0,1 64,256 Z" fill="#DD2E33"/>`,
      `<rect x="${240 - r}" y="${168 - r}" width="${r * 2}" height="${r * 2}" fill="#184890"/>
       <circle cx="424" cy="236" r="${r * 0.66}" fill="#DD2E33"/>
       <rect x="128" y="36" width="36" height="288" fill="#111111"/>
       <polygon points="424,48 536,156 424,156" fill="#F0C000"/>
       <path d="M510,204 A36,36 0 0,1 510,276 Z M548,204 A36,36 0 0,1 548,276 Z" fill="#111111"/>`,
      `<polygon points="296,${192 - r} ${296 - r * 1.1},${192 + r} ${296 + r * 1.1},${192 + r}" fill="#F0C000"/>
       <circle cx="296" cy="138" r="${r * 0.58}" fill="#DD2E33"/>
       <rect x="468" y="36" width="52" height="288" fill="#111111"/>
       <rect x="56" y="244" width="104" height="80" fill="#184890"/>
       <path d="M56,92 A34,34 0 0,1 56,160 Z M94,92 A34,34 0 0,1 94,160 Z" fill="#DD2E33"/>`,
    ];
    return `<rect width="640" height="360" fill="#F2EDDA"/>${grid}${presets[compPreset]}
      <text x="26" y="26" font-family="monospace" font-size="12" fill="#111111">KONSTRUKTION · PRACTICE</text>
      <text x="488" y="344" font-family="monospace" font-size="12" fill="#111111">M=64 · 16:9</text>`;
  }

  function renderComposer() {
    if (!compSvg || !compScale) return;
    const pct = Number(compScale.value);
    const inner = buildComposerInner(pct);
    compSvg.innerHTML = inner;
    if (phoneThumb) {
      phoneThumb.innerHTML = `<svg viewBox="0 0 640 360" style="width:100%;height:100%;display:block">${inner}</svg>`;
    }
    if (compStatus) {
      const ok = pct >= 28 && pct <= 44;
      compStatus.textContent = ok
        ? `主形短边占比：${pct}% ✓ 过关（约 1/3 区间）`
        : pct < 28
          ? `主形短边占比：${pct}% 偏小，缩到 44px 主次发散`
          : `主形短边占比：${pct}% 偏满，呼吸留白被挤掉`;
    }
  }
  on(compScale, 'input', renderComposer);
  on(compGridBtn, 'click', () => {
    compGridOn = !compGridOn;
    compGridBtn.classList.toggle('is-on', compGridOn);
    compGridBtn.textContent = compGridOn ? '淡网格：开' : '淡网格：关';
    renderComposer();
  });
  on(root.querySelector('#bhCompShuffleBtn'), 'click', () => {
    compPreset = (compPreset + 1) % 3;
    renderComposer();
  });
  on(root.querySelector('#bhCompExportBtn'), 'click', () => {
    if (!compSvg) return;
    const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 640 360">${compSvg.innerHTML}</svg>`;
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 720;
      c.getContext('2d').drawImage(img, 0, 0, 1280, 720);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.download = 'bauhaus-practice-issue01.png';
      a.href = c.toDataURL('image/png');
      a.click();
    };
    img.src = url;
  });
  renderComposer();

  return {
    root,
    getHeroPosterRect: () => {
      const slot = root.querySelector('#issueHeroPosterSlot');
      return slot ? slot.getBoundingClientRect() : null;
    },
    setDockingState: (docking) => {
      root.classList.toggle('is-docking', docking);
    },
    setEnteringState: (entering) => {
      root.classList.toggle('is-entering', entering);
      if (!entering) requestAnimationFrame(syncScrollHud);
    },
    destroy: () => {
      cleanups.forEach((fn) => fn());
    },
  };
}

/**
 * 为 32 格包豪斯翻转方块生成背面几何图案（红半圆 / 黄三角 / 蓝方 / 黑竖条 / 准星）
 */
function buildBauhausTileBackSvg(col, row) {
  const idx = (row * 3 + col * 5 + (row % 2) * 2) % 8;
  const shapes = [
    `<path d="M0,0 A100,100 0 0,1 100,100 L0,100 Z" fill="#DD2E33"/>`,
    `<polygon points="50,6 94,94 6,94" fill="#F0C000"/>`,
    `<rect x="14" y="14" width="72" height="72" fill="#184890"/>`,
    `<rect x="34" y="0" width="32" height="100" fill="#111111"/>`,
    `<circle cx="50" cy="50" r="38" fill="#DD2E33"/>`,
    `<polygon points="0,0 100,0 100,100" fill="#111111"/>`,
    `<path d="M100,0 A100,100 0 0,0 0,100 L100,100 Z" fill="#184890"/>`,
    `<rect x="0" y="34" width="100" height="32" fill="#F0C000"/><circle cx="50" cy="50" r="16" fill="#111111"/>`,
  ];
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><rect width="100" height="100" fill="#F2EDDA"/>${shapes[idx]}</svg>`;
}

/**
 * 运行 32 格包豪斯几何百叶窗翻转停靠转场
 * direction: 'enter'（3D 墙面 → 左上 Hero）| 'exit'（左上 Hero → 3D 墙面）
 */
export function runBauhausTileFlip({
  layerEl,
  fromRect,
  toRect,
  posterUrl,
  direction = 'enter',
  reducedMotion = false,
  onMidReveal = null,
  onComplete = null,
}) {
  if (!layerEl || !fromRect || !toRect || reducedMotion) {
    onMidReveal?.();
    onComplete?.();
    return { cancel: () => {} };
  }

  const COLS = 8;
  const ROWS = 4;
  const SLATS = 12;
  const isEnter = direction === 'enter';

  layerEl.innerHTML = '';
  layerEl.hidden = false;

  // 1. 12 条垂直建筑百叶窗帘
  const curtain = document.createElement('div');
  curtain.className = 'bh-louver-curtain';
  for (let i = 0; i < SLATS; i++) {
    const slat = document.createElement('div');
    slat.className = 'bh-louver-slat';
    const orderIdx = isEnter ? i : SLATS - 1 - i;
    const delayMs = orderIdx * 24;
    slat.style.transform = isEnter ? 'rotateY(0deg)' : 'rotateY(180deg)';
    slat.style.animation = `${isEnter ? 'bhLouverOpen' : 'bhLouverClose'} 460ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms forwards`;
    slat.innerHTML = `<div class="bh-louver-face dark"></div><div class="bh-louver-face paper"></div>`;
    curtain.appendChild(slat);
  }
  layerEl.appendChild(curtain);

  // 2. 8×4（32 格）包豪斯几何翻转海报体
  const stage = document.createElement('div');
  stage.className = 'bh-flip-stage';
  stage.style.width = `${fromRect.width}px`;
  stage.style.height = `${fromRect.height}px`;
  stage.style.transform = `translate3d(${fromRect.left}px, ${fromRect.top}px, 0) scale(1, 1)`;

  const grid = document.createElement('div');
  grid.className = 'bh-flip-grid';

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = document.createElement('div');
      tile.className = 'bh-flip-tile';
      const diagIdx = isEnter ? c + r * 1.15 : (COLS - 1 - c) + (ROWS - 1 - r) * 1.15;
      const delayMs = Math.round(diagIdx * 28);
      tile.style.animation = `${isEnter ? 'bhTileFlipForward' : 'bhTileFlipReverse'} 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms both`;

      const front = document.createElement('div');
      front.className = 'bh-tile-face front';
      front.style.backgroundImage = `url("${posterUrl}")`;
      front.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
      front.style.backgroundPosition = `${(c / (COLS - 1)) * 100}% ${(r / (ROWS - 1)) * 100}%`;

      const back = document.createElement('div');
      back.className = 'bh-tile-face back';
      back.innerHTML = buildBauhausTileBackSvg(c, r);

      tile.append(front, back);
      grid.appendChild(tile);
    }
  }
  stage.appendChild(grid);
  layerEl.appendChild(stage);

  // 强制提交初始 fromRect 布局后再触发 GPU 平滑位移与缩放
  const sx = toRect.width / Math.max(1, fromRect.width);
  const sy = toRect.height / Math.max(1, fromRect.height);
  void stage.offsetWidth;

  let cancelled = false;
  const timers = [];

  requestAnimationFrame(() => {
    if (cancelled) return;
    stage.style.transition = `transform 820ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 820ms cubic-bezier(0.22, 1, 0.36, 1)`;
    stage.style.transform = `translate3d(${toRect.left}px, ${toRect.top}px, 0) scale(${sx}, ${sy})`;
    stage.style.boxShadow = isEnter
      ? '0 6px 24px rgba(17, 17, 17, 0.14)'
      : '0 22px 60px rgba(0, 0, 0, 0.55)';
  });

  timers.push(
    window.setTimeout(() => {
      if (cancelled) return;
      onMidReveal?.();
      if (isEnter) {
        curtain.style.transition = 'opacity 140ms ease-out';
        curtain.style.opacity = '0';
      }
    }, isEnter ? 700 : 120)
  );

  timers.push(
    window.setTimeout(() => {
      if (cancelled) return;
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onComplete?.();
    }, 980)
  );

  return {
    cancel: () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      layerEl.hidden = true;
      layerEl.innerHTML = '';
    },
  };
}
