# 审美笔记 · Style Notion

一座不定期更新的线上展廊。每期选一种视觉风格，沿着作品找它的来路，再试着把它用到今天的设计里。

**[走进展廊](https://yuzhang-ai.github.io/Style-Notion/)**　·　[直达第一期「包豪斯」](https://yuzhang-ai.github.io/Style-Notion/2026-12-11.html)

<a href="https://yuzhang-ai.github.io/Style-Notion/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/view-wide.webp">
    <img src="assets/view-day-wide.webp" width="100%" alt="弧形展廊里，吊灯沿着天窗伸向转角，右侧挂着第一期包豪斯海报">
  </picture>
</a>

用滚轮、拖动或方向键沿展墙漫游，手机上直接滑动。点右上角的小天体仪，看看同一幅画在天光和夜灯下有什么不同。

## 01　包豪斯 · 当几何开始工作

在彼得·凯勒的摇篮上，圆弧决定了摇动的轨迹。在《早间新闻》的片头里，一个圆点能把其他圆点挤开。把这个圆放进演出购票页，它又能做什么？

这一期把 24 件作品与案例排在一面可以自由平移、缩放的展墙上。可以从任意一件开始，也可以沿着这条线索逛。

1. **看一张海报。** 找到施密特为 1923 年包豪斯展览设计的海报。沿着圆里那张侧脸的鼻梁往外看，视线会落在哪一行字上？
2. **拆一个网页。** 逐步打开网格、字级、色块和动效。唱片开始旋转时，购票按钮为什么留在原地？
3. **带走自己的版本。** 在「构成工坊」换标题、调整图文比例和配色，导出 PNG、SVG 或复制代码。

[进入第一期](https://yuzhang-ai.github.io/Style-Notion/2026-12-11.html)　·　[作品目录与出处](issues/collection.js)

## 本地运行

在仓库根目录启动静态服务器，无需安装前端依赖或构建。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

打开 [本地展廊](http://127.0.0.1:8000/)。展廊使用 Three.js 和 WebGL，浏览器不支持 WebGL 时可从列表直接进入专题。

展廊入口在 [index.html](index.html)，空间与光照在 [tunnel.js](tunnel.js)，期次与展位在 [gallery-data.js](gallery-data.js)。原作、开源案例与本站绘制的示意图在展签中分别标明，复用素材前请查看对应来源和许可。

同系列阅读　[AI 每日简报](https://yuzhang-ai.github.io/ai-daily/)
