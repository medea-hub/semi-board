export type BoardLayout = 'shelf' | 'wall';
export type BoardTheme = 'arcade' | 'midnight' | 'botanical';
export type CardColor = 'sky' | 'mint' | 'butter' | 'lavender' | 'coral';
export type ReactionKey = 'heart' | 'banana' | 'spark' | 'clap';
export type StickerId =
  | ''
  | 'banana-star'
  | 'banana-genius'
  | 'banana-cheers'
  | 'banana-rocket'
  | 'banana-heart';

export interface BoardColumn {
  id: string;
  title: string;
  accent: CardColor;
}

export interface Board {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  ownerName: string;
  layout: BoardLayout;
  theme: BoardTheme;
  isPublic: boolean;
  isLocked: boolean;
  isDemo?: boolean;
  columns: BoardColumn[];
  createdAt: number;
  updatedAt: number;
}

export interface Post {
  id: string;
  boardId: string;
  columnId: string;
  title: string;
  body: string;
  authorName: string;
  authorTag: string;
  color: CardColor;
  sticker: StickerId;
  coverPreset: string;
  imageDataUrl: string;
  linkUrl: string;
  linkLabel: string;
  isPinned: boolean;
  reactions: Record<ReactionKey, number>;
  commentCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface Comment {
  id: string;
  boardId: string;
  postId: string;
  authorName: string;
  body: string;
  createdAt: number;
}

export type SortMode = 'newest' | 'popular' | 'oldest';
