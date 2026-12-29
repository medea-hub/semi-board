import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Pin,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { CARD_THEMES, NANO_BANANA_STICKERS, REACTION_META } from '../constants';
import { getSavedStudentIdentity, saveStudentIdentity } from '../api';
import type { Comment, Post, ReactionKey } from '../types';

interface PostDetailModalProps {
  post: Post | null;
  comments: Comment[];
  columnTitle?: string;
  isTeacherOwner: boolean;
  isLocked: boolean;
  myReactions: Record<string, boolean>;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onReact: (postId: string, emoji: ReactionKey) => void;
  onAddComment: (postId: string, authorName: string, body: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}

export const PostDetailModal: React.FC<PostDetailModalProps> = ({
  post,
  comments,
  columnTitle,
  isTeacherOwner,
  isLocked,
  myReactions,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onReact,
  onAddComment,
  onDeleteComment,
}) => {
  const saved = getSavedStudentIdentity();
  const [authorName, setAuthorName] = useState(saved.authorName);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!post) return null;

  const theme = CARD_THEMES[post.color] || CARD_THEMES.sky;
  const stickerMeta = NANO_BANANA_STICKERS.find((s) => s.id === post.sticker);
  const mediaSrc = post.imageDataUrl || post.coverPreset;

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!post) return;
    setError('');
    const name = authorName.trim();
    const text = replyText.trim();
    if (!name) {
      setError('請先填寫你的姓名或學號再送出回覆。');
      return;
    }
    if (!text) return;
    setSubmitting(true);
    try {
      saveStudentIdentity(name, saved.authorTag);
      await onAddComment(post.id, name, text);
      setReplyText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '回覆失敗');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6">
      {/* Prev / Next arrows for classroom big-screen projection walkthrough */}
      {hasPrev && (
        <button
          type="button"
          onClick={onPrev}
          aria-label="上一則留言"
          className="fixed left-3 top-1/2 z-50 hidden -translate-y-1/2 rounded-full border border-white/20 bg-slate-900/90 p-3 text-white shadow-xl hover:bg-amber-300 hover:text-slate-950 md:block"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}
      {hasNext && (
        <button
          type="button"
          onClick={onNext}
          aria-label="下一則留言"
          className="fixed right-3 top-1/2 z-50 hidden -translate-y-1/2 rounded-full border border-white/20 bg-slate-900/90 p-3 text-white shadow-xl hover:bg-amber-300 hover:text-slate-950 md:block"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}

      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#13172a] shadow-2xl md:flex-row">
        {/* Left: Spotlight Card Content */}
        <div
          className={`flex-1 overflow-y-auto ${theme.bg} p-6 text-slate-900 sm:p-7`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {columnTitle && (
                <span className="rounded-full bg-slate-900/10 px-3 py-1 text-xs font-extrabold text-slate-800">
                  {columnTitle}
                </span>
              )}
              {post.isPinned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-xs font-bold text-amber-300">
                  <Pin className="h-3 w-3" />
                  已釘選
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-black/10 p-2 text-slate-800 hover:bg-black/20 md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {post.title && (
            <h2 className="mt-4 text-2xl font-extrabold leading-tight text-slate-950 sm:text-3xl">
              {post.title}
            </h2>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-extrabold text-slate-800">{post.authorName}</span>
            {post.authorTag && (
              <span
                className={`rounded-lg ${theme.badgeBg} ${theme.badgeText} px-2.5 py-0.5 text-xs font-bold`}
              >
                {post.authorTag}
              </span>
            )}
            {stickerMeta && stickerMeta.pill && (
              <span className="rounded-full bg-white/75 px-3 py-0.5 text-xs font-bold text-slate-800">
                {stickerMeta.emoji} {stickerMeta.pill}
              </span>
            )}
          </div>

          {mediaSrc && (
            <div className="mt-5 overflow-hidden rounded-2xl bg-black/10 shadow-md">
              <img
                src={mediaSrc}
                alt={post.title || '附圖'}
                className="max-h-[420px] w-full object-contain bg-slate-950/5"
              />
            </div>
          )}

          {post.body && (
            <p className="mt-5 whitespace-pre-wrap text-base leading-relaxed text-slate-900 sm:text-lg">
              {post.body}
            </p>
          )}

          {post.linkUrl && (
            <a
              href={post.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              <ExternalLink className="h-4 w-4 text-amber-300" />
              <span>{post.linkLabel || post.linkUrl}</span>
            </a>
          )}

          {/* Reactions Bar */}
          <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-900/15 pt-4">
            {(['heart', 'banana', 'spark', 'clap'] as ReactionKey[]).map((key) => {
              const count = Number(post.reactions?.[key] || 0);
              const active = Boolean(myReactions[`${post.id}:${key}`]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onReact(post.id, key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition active:scale-95 ${
                    active
                      ? 'bg-slate-900 text-amber-300 shadow'
                      : 'bg-white/75 text-slate-900 hover:bg-white'
                  }`}
                >
                  <span>{REACTION_META[key].emoji}</span>
                  <span>{REACTION_META[key].label}</span>
                  <span className="ml-0.5">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Threaded Replies Panel */}
        <div className="flex w-full flex-col border-t border-white/10 bg-[#14182b] md:w-80 md:border-l md:border-t-0 lg:w-96">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
            <h3 className="text-sm font-extrabold text-white">
              課堂討論回覆（{comments.length}）
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white md:inline-flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {comments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                還沒有人回覆這張卡片，搶頭香分享你的想法吧！
              </div>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300">
                      {c.authorName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">
                        {new Date(c.createdAt).toLocaleTimeString('zh-TW', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {isTeacherOwner && (
                        <button
                          type="button"
                          onClick={() => onDeleteComment(c.id)}
                          title="刪除回覆"
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-100">
                    {c.body}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Reply composer */}
          <form
            onSubmit={handleCommentSubmit}
            className="border-t border-white/10 bg-[#0f1324] p-3.5"
          >
            {isLocked && !isTeacherOwner ? (
              <div className="rounded-xl bg-amber-500/15 px-3 py-2 text-center text-xs font-semibold text-amber-200">
                老師目前已暫停留言與回覆
              </div>
            ) : (
              <div className="space-y-2">
                {error && (
                  <p className="text-xs font-medium text-rose-300">{error}</p>
                )}
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  maxLength={60}
                  placeholder="你的姓名或學號 *"
                  required
                  className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-300"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    maxLength={600}
                    placeholder="寫下回覆..."
                    className="flex-1 rounded-xl border border-white/15 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !replyText.trim()}
                    className="inline-flex items-center justify-center rounded-xl bg-amber-300 px-3.5 py-2 text-slate-950 transition hover:bg-amber-200 disabled:opacity-40"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
