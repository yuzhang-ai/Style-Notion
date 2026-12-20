import { labelsDG } from './prints-dg.js';
import { labelsHJ } from './prints-hj.js';

export const hallIds = 'ABCDEFGHIJ';
// The arrival image and moving camera must select exactly the same lens.
export function cameraFormat(width, height) {
  if (width / Math.max(1, height) < .85) return 'tall';
  return height <= 500 ? 'short' : 'wide';
}

export const sections = [
  ["地域美学","PLACES & CRAFT","织架与陶片"],
  ["东亚美学","EAST ASIA","书页与街灯"],
  ["历史流派","THROUGH TIME","从拱窗到工坊"],
  ["平面与字体","GRAPHIC DESIGN","校样与铅字"],
  ["建筑与物件","OBJECTS & SPACE","家具与剖面"],
  ["艺术与视觉","PERCEPTION","视错觉实验室"],
  ["音乐与潮流","MUSIC & PRINT","唱片与传单"],
  ["数字美学","DIGITAL CULTURE","屏幕与记忆"],
  ["网页与界面","INTERFACE","控件试验台"],
  ["动态设计","MOTION STUDIES","分镜与光带"],
];
export const spacing = 3.2;

const works = [
  ["A01","Diné 织毯","LANDSCAPE IN WOOL","只看色带","把地平线压进羊毛的经纬里，远山变成一行行宽窄不同的颜色。","史密森尼 · DY Begay 个展","https://americanindian.si.edu/explore/exhibitions/item?id=1006"],
  ["A02","阿散蒂肯特织物","KENTE","拆开织带","窄条交错拼接，错开一段，整块织物就换了节拍。","大都会 · 阿散蒂织物","https://www.metmuseum.org/art/collection/search/316800"],
  ["A03","俄罗斯卢博克版画","ЛУБОК","只看墨版","一只夸张的鸟，几块不太对齐的颜色。看版画怎样用轮廓把它们拢在一起。","美国国会图书馆 · 版画专题","https://blogs.loc.gov/loc/2016/12/world-war-i-lubok-posters-in-the-world-digital-library/"],
  ["A04","代尔夫特陶砖","DELFT","拼成砖墙","先看蓝白方砖的一角，再看四个角怎样在接缝处开出一朵花。","大都会 · 荷兰锡釉陶砖","https://www.metmuseum.org/art/collection/search/196298"],
  ["A05","北欧现代主义","BENT WOOD","拆看弯腿","沿着凳面往下看。木材弯曲的地方，藏着从水平到垂直的转折。","阿尔托基金会 · Stool 60","https://www.alvaraalto.fi/en/work/stool-60/"],
  ["A06","意大利文艺复兴彩陶","MAIOLICA","退去彩釉","层层环带把视线送往盘心。少了釉彩，还能看出旋转的方向吗？","大都会 · 文艺复兴彩陶展","https://www.metmuseum.org/exhibitions/listings/2016/renaissance-maiolica"],
  ["A07","中国缂丝","缂 絲","放大经纬","丝线在花瓣边缘折回。沿着色块的接缝看，弧线原来有细小的台阶。","故宫博物院 · 缂丝元音寿牒册","https://www.dpm.org.cn/collection/embroider/229858.html"],
  ["B01","宋版书","版 心","隐去正文","读一页竖排的《山居秋暝》。移去文字，再看界栏与留白怎样安排阅读。","图书馆研究 · 宋刻善本 PDF","https://isbn.ncl.edu.tw/NEW_ISBNNet/C00_index.php?KeepThis=true&Pfile=2426&TB_iframe=true&height=650&width=900#page=3"],
  ["B02","琳派","琳 派","展开屏风","枝蔓穿过金箔的折痕。试着展开屏风，看花与叶如何接成一气。","大都会 · 铃木其一《朝颜图》","https://www.metmuseum.org/art/collection/search/48982"],
  ["B03","浮世绘","浮 世 絵","抽去色版","看看浪花上留出的纸白。只剩轮廓版时，哪一层浪最先跳出来？","大都会 · 浮世绘木版画","https://www.metmuseum.org/zh/essays/woodblock-prints-in-the-ukiyo-e-style"],
  ["B04","韩国包袱布","보자기","透光看接缝","布片有大有小，接缝处叠着两层颜色。想象把它举到窗前。","大都会 · Bojagi","https://www.metmuseum.org/art/collection/search/853906"],
  ["B05","日本民艺","民 藝","比较器形","把碗与瓶放在一起。手指握住的弧度，也是釉色停留的地方。","日本民艺馆 · 馆史与理念","https://mingeikan.or.jp/about/history/?lang=en"],
  ["B06","上海月份牌","滬 上","收起历表","镜框里的上海天际线与镜框外的日子，共用一张广告纸。","上海博物馆 · 月份牌资料 PDF","https://www.shanghaimuseum.net/mu/asset1/20150521/9fb3700a-9333-4ea7-ae1f-e7daa25ed9f5.pdf#page=40"],
  ["B07","香港霓虹招牌","霓 虹","熄灯看弯管","先看街角的一团光，再关掉电源。你还认得灯管绕出来的那条鱼吗？","M+ · 森美餐厅招牌","https://www.mplus.org.hk/sc/collection/objects/neon-sign-sammys-kitchen-204-206-queens-road-west-sai-ying-pun-hong-kong-2015304/"],
  ["C01","古希腊黑绘与红绘","ATTICA","对调黑与红","把人物和底色的关系反过来，看线条怎样从剪影里浮现。","大都会 · 雅典瓶画","https://www.metmuseum.org/essays/athenian-vase-painting-black-and-red-figure-techniques"],
  ["C02","中世纪彩饰手抄本","ILLUMINATION","放大首字母","翻开手抄本，第一枚字母就像一扇小窗。沿字母的转折找一根藤。","大都会 · 中世纪书籍","https://www.metmuseum.org/essays/the-art-of-the-book-in-the-middle-ages"],
  ["C03","哥特式建筑","GOTHIC","只看窗棂","花窗透进的光由谁裁剪？拿掉玻璃，看看石肋留下的几何骨架。","大都会 · 哥特艺术","https://www.metmuseum.org/essays/gothic-art"],
  ["C04","伊斯兰几何装饰","GEOMETRY","显示作图线","从一个圆出发，旋转正方形，让八角星从交点里长出来。","大都会 · 几何装饰教学","https://www.metmuseum.org/learn/educators/curriculum-resources/art-of-the-islamic-world/unit-three/primary-characteristics-of-islamic-geometric-decoration"],
  ["C05","巴洛克","BAROQUE","移走帷幕","帷幕、石柱和一束斜光，把目光引向舞台深处。","V&A · 巴洛克","https://www.vam.ac.uk/articles/the-baroque-style"],
  ["C06","洛可可","ROCOCO","翻转花饰","贝壳的细肋向外松开，变成不对称的枝叶。哪一侧更重？","V&A · 洛可可","https://www.vam.ac.uk/articles/the-rococo-style-an-introduction"],
  ["C07","维多利亚商业印刷","LETTERPRESS","精简版面","当花边、阴影和大字同时出声，第一眼读到的是哪一行？","美国印刷史协会 · 19 世纪英国印刷","https://printinghistory.org/archiving-as-a-tool/"],
  ["C08","工艺美术运动","ARTS & CRAFTS","查看重复单元","看一根枝蔓如何越过接缝，铺成一整面漫生的花园。","V&A · 工艺美术运动","https://www.vam.ac.uk/articles/arts-and-crafts-an-introduction"],
  ["C09","新艺术运动","ART NOUVEAU","只看曲线","从花茎到门楣，线条先收紧再甩开，像鞭梢划过空气。","V&A · 鞭状曲线","https://www.vam.ac.uk/articles/the-whiplash"],
  ["C10","维也纳分离派","SECESSION","移去金叶","金色叶片和规整的方格围出一片空白。拿掉叶片，中心还稳吗？","维也纳分离派 · 协会历史","https://secession.at/en/association_of_visual_artists_vienna_secession"],
  ["C11","包豪斯","BAUHAUS","","","进入已刊第一期","https://yuzhang-ai.github.io/Style-Notion/2026-12-11.html"],
  ["C12","装饰艺术 Art Deco","ART DECO","去掉金色","当金色退场，重复的台阶、对称的扇面与放射线还撑得住华丽吗？","Letterform Archive · Art Deco","https://letterformarchive.org/art-deco/"],
  ["C13","流线型现代","STREAMLINE","隐去速度线","流线包住车体，水平亮带把它向前拉。静止的造型也能提示速度。","Cooper Hewitt · 流线型家电","https://www.cooperhewitt.org/2017/02/19/appliances-sailing-into-the-american-home/"],
  ["D01","未来主义排版",...labelsDG["D01"],"MoMA · 未来主义","https://www.moma.org/collection/terms/futurism"],
  ["D02","荷兰风格派",...labelsDG["D02"],"MoMA · 风格派","https://www.moma.org/collection/terms/de-stijl"],
  ["D03","俄国构成主义",...labelsDG["D03"],"MoMA · 构成主义","https://www.moma.org/collection/terms/constructivism"],
  ["D04","达达拼贴",...labelsDG["D04"],"MoMA · 拼贴与蒙太奇","https://www.moma.org/collection/terms/dada/chance-creations-collage-photomontage-and-assemblage"],
  ["D05","瑞士国际主义",...labelsDG["D05"],"Poster House · The Swiss Grid","https://swissgrid.posterhouse.org/"],
  ["D06","瑞士新浪潮",...labelsDG["D06"],"Letterform Archive · Weingart","https://letterformarchive.org/news/from-the-collection-legacies-of-swiss-style-part-2-wolfgang-weingart/"],
  ["E01","美国世纪中期现代设计",...labelsDG["E01"],"MoMA · DCW 椅","https://www.moma.org/collection/works/1971"],
  ["E02","意大利激进设计",...labelsDG["E02"],"MoMA · 激进建筑","https://www.moma.org/collection/terms/radical-architecture"],
  ["E03","孟菲斯",...labelsDG["E03"],"伦敦设计博物馆 · Memphis","https://designmuseum.org/discover-design/all-stories/memphis-group-awful-or-awesome"],
  ["E04","建筑粗野主义",...labelsDG["E04"],"Barbican · 建筑解读","https://www.barbican.org.uk/s/barbicanfacts"],
  ["E05","高技派建筑",...labelsDG["E05"],"蓬皮杜中心 · 建筑","https://www.centrepompidou.fr/en/centre-pompidou-is-transforming-itself/an-iconic-architecture"],
  ["F01","欧普艺术",...labelsDG["F01"],"MoMA · The Responsive Eye","https://www.moma.org/calendar/exhibitions/2914"],
  ["F02","动能艺术",...labelsDG["F02"],"MoMA · Calder《Spider》","https://www.moma.org/collection/works/81431"],
  ["F03","波普艺术",...labelsDG["F03"],"MoMA · Pop art","https://www.moma.org/collection/terms/pop-art"],
  ["F04","超现实主义图像",...labelsDG["F04"],"MoMA · 超现实主义","https://www.moma.org/collection/terms/surrealism?high_contrast=true"],
  ["F05","极简主义艺术",...labelsDG["F05"],"MoMA · 极简主义","https://www.moma.org/collection/terms/minimalism"],
  ["F06","色域绘画",...labelsDG["F06"],"MoMA · 色域绘画","https://www.moma.org/collection/terms/color-field-painting"],
  ["G01","迷幻摇滚海报",...labelsDG["G01"],"SFMOMA · Art of Noise","https://www.sfmoma.org/read/art-of-noise-design-amplified/"],
  ["G02","朋克剪贴志",...labelsDG["G02"],"康奈尔大学 · 朋克传单档案","https://digital.library.cornell.edu/collections/punkflyers"],
  ["G03","Grunge 排版",...labelsDG["G03"],"Letterform Archive · 九十年代设计","https://letterformarchive.org/news/design-in-the-90s/"],
  ["G04","瑞舞传单",...labelsDG["G04"],"伦敦博物馆 · 狂欢夜回忆","https://www.londonmuseum.org.uk/blog/calling-all-ravers-memories-of-londons-rave-nights/"],
  ["G05","City Pop 唱片视觉",...labelsDG["G05"],"SATO · 永井博访谈","https://sato.art/the-story-of-hiroshi-nagai/"],
  ["G06","嘻哈涂鸦字",...labelsDG["G06"],"纽约市立博物馆 · City as Canvas","https://www.mcny.org/exhibition/cityascanvas"],
  ["H01","Y2K",...labelsHJ["H01"],"CARI · Y2K","https://www.cari.institute/aesthetics/y2k-aesthetic"],
  ["H02","Frutiger Aero",...labelsHJ["H02"],"CARI · Frutiger Aero","https://cari.institute/aesthetics/frutiger-aero"],
  ["H03","蒸汽波",...labelsHJ["H03"],"Bandcamp · 蒸汽波图像","https://daily.bandcamp.com/features/vaporwave-iconography-column"],
  ["H04","合成器波",...labelsHJ["H04"],"MG Styles · 合成器波示例","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/10-synthwave.md"],
  ["H05","故障艺术",...labelsHJ["H05"],"Rhizome · Rosa Menkman","https://old.rhizome.org/editorial/2011/jul/28/glitch-studies-manifesto-rosa-menkman/"],
  ["H06","像素艺术",...labelsHJ["H06"],"MG Styles · 像素示例","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/20-pixel.md"],
  ["I01","早期个人主页美学",...labelsHJ["I01"],"Rhizome · GeoCities 档案计划","https://cdn.rhizome.org/events/office-hours-celebrating-10-years-of-One-Terabyte-Of-Kilobyte-Age/"],
  ["I02","网页粗野主义",...labelsHJ["I02"],"Brutalist Websites · 网站目录","https://brutalistwebsites.com/"],
  ["I03","新粗野主义 UI",...labelsHJ["I03"],"GitHub · Neobrutalism Components","https://github.com/ekmas/neobrutalism-components"],
  ["I04","拟物化界面",...labelsHJ["I04"],"Winamp 皮肤博物馆","https://skins.webamp.org"],
  ["I05","扁平化设计",...labelsHJ["I05"],"Smashing Magazine · 界面风格演变","https://www.smashingmagazine.com/2026/12/moving-beyond-flat-design-interactive-experiences/"],
  ["I06","玻璃拟态",...labelsHJ["I06"],"MG Styles · 玻璃与极光示例","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/12-aurora-glass.md"],
  ["J01","逐帧手绘与沸腾线",...labelsHJ["J01"],"MG Styles · 逐帧手绘","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/05-cel-boil.md"],
  ["J02","线描动画",...labelsHJ["J02"],"MG Styles · 线描","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/02-line-art.md"],
  ["J03","等轴测叙事",...labelsHJ["J03"],"MG Styles · 等轴测","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/03-isometric.md"],
  ["J04","剪纸与逐层拼贴",...labelsHJ["J04"],"MG Styles · 纸片拼贴","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/06-collage.md"],
  ["J05","三维材质动画",...labelsHJ["J05"],"MG Styles · 三维渲染","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/04-3d-render.md"],
  ["J06","动态字体",...labelsHJ["J06"],"Space Type Generator · 字体实验","https://spacetypegenerator.com/"],
  ["J07","形变与液态运动",...labelsHJ["J07"],"MG Styles · 形变","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/08-morph.md"],
  ["J08","科幻仪表界面",...labelsHJ["J08"],"MG Styles · HUD","https://github.com/Vincentwei1021/mg-styles-15/blob/main/prompts/22-hud.md"],
];

export const stations = works.map(([code, theme, posterTitle, action, lede, source, href], index) => {
  const hall = hallIds.indexOf(code[0]);
  // 每个门厅多留两格，供相机走完过渡。
  const arc = spacing * (index + 2 * hall);
  const side = index % 2 ? 'inner' : 'outer';
  return { code, index, theme, posterTitle, action, lede, source, href, hall, arc, side,
    id: code === 'C11' ? 'issue-01' : code };
});

export const passages = stations.flatMap(({index, code, hall}) => {
  const next = stations[index + 1];
  if (!next || next.hall === hall) return [];
  return [{after:index, from:code, to:next.code, title:sections[next.hall][0]}];
});
