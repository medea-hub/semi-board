import type { CardColor, ReactionKey, StickerId } from './types';

export const DEMO_BOARD_ID = 'demo-classroom';

export const CARD_THEMES: Record<
  CardColor,
  {
    label: string;
    bg: string;
    headerBg: string;
    badgeBg: string;
    badgeText: string;
    border: string;
    swatch: string;
    columnDot: string;
  }
> = {
  sky: {
    label: '晴空藍',
    bg: 'bg-[#d6f0ff]',
    headerBg: 'bg-[#bfe6ff]',
    badgeBg: 'bg-[#99d6ff]/70',
    badgeText: 'text-[#0c4a6e]',
    border: 'border-[#8ccbf5]',
    swatch: '#9fd8ff',
    columnDot: 'bg-sky-400',
  },
  mint: {
    label: '薄荷綠',
    bg: 'bg-[#d6f9d2]',
    headerBg: 'bg-[#bcf4b6]',
    badgeBg: 'bg-[#9ae892]/75',
    badgeText: 'text-[#14532d]',
    border: 'border-[#8de185]',
    swatch: '#a6f09e',
    columnDot: 'bg-emerald-400',
  },
  butter: {
    label: '香蕉奶黃',
    bg: 'bg-[#fff3b8]',
    headerBg: 'bg-[#ffe98a]',
    badgeBg: 'bg-[#fde047]/70',
    badgeText: 'text-[#713f12]',
    border: 'border-[#f7d44c]',
    swatch: '#ffe36e',
    columnDot: 'bg-amber-300',
  },
  lavender: {
    label: '薰衣草紫',
    bg: 'bg-[#ebe0ff]',
    headerBg: 'bg-[#dcd0ff]',
    badgeBg: 'bg-[#c4b5fd]/75',
    badgeText: 'text-[#4c1d95]',
    border: 'border-[#c4b5fd]',
    swatch: '#d2c2ff',
    columnDot: 'bg-violet-400',
  },
  coral: {
    label: '珊瑚蜜桃',
    bg: 'bg-[#ffe0dc]',
    headerBg: 'bg-[#ffccc6]',
    badgeBg: 'bg-[#fda4af]/70',
    badgeText: 'text-[#881337]',
    border: 'border-[#f8ada4]',
    swatch: '#ffb7ae',
    columnDot: 'bg-rose-400',
  },
};

export const NANO_BANANA_STICKERS: Array<{
  id: StickerId;
  emoji: string;
  label: string;
  pill: string;
}> = [
  { id: '', emoji: '✕', label: '不加貼紙', pill: '' },
  { id: 'banana-star', emoji: '🍌✨', label: '靈感之星', pill: 'Nano Banana • 靈感之星' },
  { id: 'banana-genius', emoji: '🍌🧠', label: '天才點子', pill: 'Nano Banana • 天才點子' },
  { id: 'banana-cheers', emoji: '🍌🎉', label: '團隊擊掌', pill: 'Nano Banana • 團隊擊掌' },
  { id: 'banana-rocket', emoji: '🍌🚀', label: '創意起飛', pill: 'Nano Banana • 創意起飛' },
  { id: 'banana-heart', emoji: '🍌💛', label: '暖心鼓勵', pill: 'Nano Banana • 暖心鼓勵' },
];

export const NANO_BANANA_COVERS = [
  { path: '', label: '無封面' },
  { path: '/assets/cover-brainstorm.jpg', label: '靈感衝浪' },
  { path: '/assets/cover-science.jpg', label: '科學實驗室' },
  { path: '/assets/cover-collab.jpg', label: '團隊擊掌' },
  { path: '/assets/cover-reflection.jpg', label: '星光筆記本' },
];

export const REACTION_META: Record<
  ReactionKey,
  { emoji: string; label: string }
> = {
  heart: { emoji: '❤️', label: '喜歡' },
  banana: { emoji: '🍌', label: 'Nano Banana 讚' },
  spark: { emoji: '✨', label: '有靈感' },
  clap: { emoji: '👏', label: '鼓掌' },
};

export const TEMPLATE_OPTIONS = [
  {
    id: 'group',
    name: '課堂分組討論',
    desc: '預設 4 組欄位，適合小組報告與成果蒐集',
    badge: '最常用',
  },
  {
    id: 'kwl',
    name: 'K-W-L 學習反思',
    desc: '已知 (K) / 想知 (W) / 學到 (L) 三欄結構',
    badge: '教學法',
  },
  {
    id: 'brainstorm',
    name: '腦力激盪發想',
    desc: '靈感爆發、動手試試、同儕回饋三欄',
    badge: '創意課',
  },
  {
    id: 'blank',
    name: '空白討論板',
    desc: '單一主欄位，自由命名與隨時增減欄位',
    badge: '自由',
  },
] as const;

export const BOARD_THEME_STYLES = {
  arcade: {
    label: 'Nano Banana 星空',
    className: 'board-bg-arcade',
  },
  midnight: {
    label: '極夜深靛',
    className: 'board-bg-midnight',
  },
  botanical: {
    label: '夜幕森林',
    className: 'board-bg-botanical',
  },
} as const;
