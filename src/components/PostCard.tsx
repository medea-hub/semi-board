import React, { useState } from 'react';
import {
  ExternalLink,
  Maximize2,
  MessageCircle,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react';
import { CARD_THEMES, NANO_BANANA_STICKERS, REACTION_META } from '../constants';
import type { Post, ReactionKey } from '../types';

interface PostCardProps {
  post: Post;
  columnTitle?: string;
  showColumnChip?: boolean;
  isTeacherOwner: boolean;
  canEditOrDelete: boolean;
  isLocked: boolean;
  projectionMode: boolean;
  myReactions: Record<string, boolean>;
  onReact: (postId: string, emoji: ReactionKey) => void;
  onOpenDetail: (post: Post) => void;
  onEdit: (post: Post) => void;
  onDelete: (post: Post) => void;
  onTogglePin: (post: Post) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  columnTitle,
  showColumnChip,
  isTeacherOwner,
  canEditOrDelete,
  isLocked,
  projectionMode,
  myReactions,
  onReact,
  onOpenDetail,
  onEdit,
  onDelete,
  onTogglePin,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const theme = CARD_THEMES[post.color] || CARD_THEMES.sky;
  const stickerMeta = NANO_BANANA_STICKERS.find((s) => s.id === post.sticker);
  const mediaSrc = post.imageDataUrl || post.coverPreset;

  const canModify = isTeacherOwner || (canEditOrDelete && !isLocked);

  const timeLabel = (() => {
    const diff = Date.now() - post.createdAt;
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return '剛剛';
    if (mins < 60) return `${mins} 分鐘前`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} 小時前`;
    return new Date(post.createdAt).toLocaleDateString('zh-TW', {
      month: 'numeric',
      day: 'numeric',
    });
  })();

  let linkHost = '';
  if (post.linkUrl) {
    try {
      linkHost = new URL(post.linkUrl).hostname.replace(/^www\./, '');
    } catch {
      linkHost = '外部連結';
    }
  }

  return (
    <article
      className={`group relative rounded-[22px] border ${theme.border} ${theme.bg} text-slate-900 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${
        projectionMode ? 'p-1' : ''
      }`}
    >
      {/* Pinned top ribbon just like Padlet */}
      {post.isPinned && (
        <div
          className={`flex items-center gap-1.5 rounded-t-[20px] ${theme.headerBg} px-4 py-2 text-xs font-bold text-slate-800`}
        >
          <Pin className="h-3.5 w-3.5 fill-slate-800 text-slate-800" />
          <span>已釘選</span>
        </div>
      )}

      <div className={projectionMode ? 'p-5' : 'p-4'}>
        {/* Header Row: Title + Actions */}
        <div className="flex items-start justify-between gap-2">
          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => onOpenDetail(post)}
          >
            {showColumnChip && columnTitle && (
              <span className="mb-1.5 inline-block rounded-full bg-slate-900/10 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                {columnTitle}
              </span>
            )}
            {post.title ? (
              <h3
                className={`font-extrabold leading-snug text-slate-950 ${
                  projectionMode ? 'text-xl' : 'text-[17px]'
                }`}
              >
                {post.title}
              </h3>
            ) : (
              <div className="text-sm font-bold text-slate-700">{post.authorName}</div>
            )}
          </div>

          <div className="relative flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => onOpenDetail(post)}
              title="放大檢視與回覆"
              className="rounded-lg p-1.5 text-slate-600 opacity-75 transition hover:bg-black/10 hover:text-slate-950 hover:opacity-100"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            {(canModify || isTeacherOwner) && (
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="更多操作"
                className="rounded-lg p-1.5 text-slate-700 transition hover:bg-black/10 hover:text-slate-950"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            )}

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-9 z-30 w-40 rounded-xl border border-slate-700/80 bg-[#15192e] p-1.5 text-sm text-slate-100 shadow-2xl">
                  {isTeacherOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onTogglePin(post);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-white/10"
                    >
                      {post.isPinned ? (
                        <>
                          <PinOff className="h-4 w-4 text-amber-300" />
                          <span>取消釘選</span>
                        </>
                      ) : (
                        <>
                          <Pin className="h-4 w-4 text-amber-300" />
                          <span>釘選至頂端</span>
                        </>
                      )}
                    </button>
                  )}
                  {canModify && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onEdit(post);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-white/10"
                    >
                      <Pencil className="h-4 w-4 text-sky-300" />
                      <span>編輯留言</span>
                    </button>
                  )}
                  {canModify && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(post);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>刪除留言</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Cover / Photo block with overlaid Nano Banana ribbon pill */}
        {mediaSrc && (
          <div
            onClick={() => onOpenDetail(post)}
            className="relative mt-3 cursor-pointer overflow-hidden rounded-2xl bg-slate-900/10"
          >
            <img
              src={mediaSrc}
              alt={post.title || '留言附圖'}
              loading="lazy"
              className={`w-full object-cover transition duration-300 group-hover:scale-[1.02] ${
                projectionMode ? 'max-h-72' : 'max-h-52'
              }`}
            />
            {stickerMeta && stickerMeta.pill && (
              <div
                className={`absolute bottom-0 left-0 rounded-tr-2xl ${theme.bg} px-3 py-1 text-xs font-bold text-slate-800 shadow-sm`}
              >
                <span className="mr-1">{stickerMeta.emoji}</span>
                {stickerMeta.pill}
              </div>
            )}
          </div>
        )}

        {/* Standalone Nano Banana sticker pill when no media */}
        {!mediaSrc && stickerMeta && stickerMeta.pill && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/65 px-3 py-1 text-xs font-bold text-slate-800 shadow-sm">
            <span>{stickerMeta.emoji}</span>
            <span>{stickerMeta.pill}</span>
          </div>
        )}

        {/* Body */}
        {post.body && (
          <p
            onClick={() => onOpenDetail(post)}
            className={`mt-3 cursor-pointer whitespace-pre-wrap leading-relaxed text-slate-800 ${
              projectionMode ? 'text-base' : 'text-[14.5px]'
            }`}
          >
            {post.body}
          </p>
        )}

        {/* Attached external link button */}
        {post.linkUrl && (
          <a
            href={post.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-900/10 bg-white/70 px-3 py-2 text-xs font-semibold text-slate-900 transition hover:bg-white"
          >
            <div className="min-w-0 truncate">
              <div className="truncate font-bold">{post.linkLabel || linkHost}</div>
              <div className="truncate text-[11px] text-slate-500">{linkHost}</div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-slate-600" />
          </a>
        )}

        {/* Author + Tag row (echoing Padlet's Grade band badge) */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/10 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-800">{post.authorName}</span>
            {post.authorTag && (
              <span
                className={`rounded-lg ${theme.badgeBg} ${theme.badgeText} px-2 py-0.5 text-[11px] font-bold`}
              >
                {post.authorTag}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-slate-600">{timeLabel}</span>
        </div>

        {/* Reactions + Replies Footer */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(['heart', 'banana', 'spark', 'clap'] as ReactionKey[]).map((key) => {
              const count = Number(post.reactions?.[key] || 0);
              const active = Boolean(myReactions[`${post.id}:${key}`]);
              // Always show heart & banana; show spark & clap if >0 or active
              if ((key === 'spark' || key === 'clap') && count === 0 && !active) {
                return null;
              }
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onReact(post.id, key)}
                  title={REACTION_META[key].label}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition active:scale-95 ${
                    active
                      ? 'bg-slate-900 text-amber-300 shadow-sm'
                      : 'bg-white/65 text-slate-800 hover:bg-white'
                  }`}
                >
                  <span>{REACTION_META[key].emoji}</span>
                  <span>{count}</span>
                </button>
              );
            })}
            {/* Compact quick-add for spark/clap when hidden */}
            {Number(post.reactions?.spark || 0) === 0 &&
              !myReactions[`${post.id}:spark`] && (
                <button
                  type="button"
                  onClick={() => onReact(post.id, 'spark')}
                  title="有靈感"
                  className="rounded-full bg-white/40 px-2 py-1 text-xs opacity-70 transition hover:bg-white hover:opacity-100"
                >
                  ✨
                </button>
              )}
          </div>

          <button
            type="button"
            onClick={() => onOpenDetail(post)}
            className="inline-flex items-center gap-1 rounded-full bg-white/65 px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:bg-white hover:text-slate-950"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>{post.commentCount || 0}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
