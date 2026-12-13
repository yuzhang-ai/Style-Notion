/**
 * 「审美每日积累」真实已刊数据与建筑预留展位配置
 *
 * 原则：
 * 1. ISSUES 仅包含已核对的真实发布内容；已刊数量与查看层分母严格由 ISSUES.length 计算。
 * 2. RESERVED_SLOTS 属于建筑留白，独立于已刊数据，无期号、无日期、无链接。
 * 3. 新增真实期次时，将最新一期置于 ISSUES[0]，展廊路径与停靠点将自动延展。
 */

export const SITE_META = {
  name: '审美每日积累',
  sisterName: 'AI 每日简报',
  sisterUrl: 'https://yuzhang-ai.github.io/ai-daily/',
};

export const ISSUES = [
  {
    id: 'issue-01',
    number: 'NO. 01',
    date: '2026.12.11',
    theme: '几何构成 / 包豪斯',
    posterTitle: 'KONSTRUKTION',
    headline: '包豪斯 · 当几何开始工作',
    kind: '动态海报静帧',
    lede: '从魏玛的印刷工坊，走进今天的网页、银幕和日常。',
    ctaLabel: '进入展览 →',
    posterFull: 'assets/poster-09-bauhaus.jpg',
    posterPreview: 'assets/poster-09-bauhaus-1280.jpg',
    width: 1920,
    height: 1080,
    aspect: 16 / 9,
    href: '2026-12-11.html',
    alt: 'KONSTRUKTION 动态海报静帧：米白纸底与细网格，中上部大红圆与下方黄三角，红圆右上方蓝色矩形，右下蓝色半圆，右半边粗黑竖条，完整保留四周纸边与印刷标记',
  },
];

export const RESERVED_SLOTS = [
  {
    id: 'reserved-01',
    labelText: '待刊空位',
  },
];
