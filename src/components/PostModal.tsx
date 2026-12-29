import React, { useEffect, useState } from 'react';
import { Camera, Link2, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import { CARD_THEMES, NANO_BANANA_COVERS, NANO_BANANA_STICKERS } from '../constants';
import { getSavedStudentIdentity, saveStudentIdentity, type PostDraftPayload } from '../api';
import { compressImageFile } from '../utils/image';
import type { BoardColumn, CardColor, Post, StickerId } from '../types';

interface PostModalProps {
  open: boolean;
  columns: BoardColumn[];
  defaultColumnId: string;
  editingPost: Post | null;
  onClose: () => void;
  onSubmit: (payload: PostDraftPayload, editingPostId?: string) => Promise<void>;
}

export const PostModal: React.FC<PostModalProps> = ({
  open,
  columns,
  defaultColumnId,
  editingPost,
  onClose,
  onSubmit,
}) => {
  const [columnId, setColumnId] = useState(defaultColumnId);
  const [authorName, setAuthorName] = useState('');
  const [authorTag, setAuthorTag] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [color, setColor] = useState<CardColor>('sky');
  const [sticker, setSticker] = useState<StickerId>('banana-star');
  const [coverPreset, setCoverPreset] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [showLinkInputs, setShowLinkInputs] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingPost) {
      setColumnId(editingPost.columnId);
      setAuthorName(editingPost.authorName);
      setAuthorTag(editingPost.authorTag || '');
      setTitle(editingPost.title || '');
      setBody(editingPost.body || '');
      setColor(editingPost.color || 'sky');
      setSticker(editingPost.sticker || '');
      setCoverPreset(editingPost.coverPreset || '');
      setImageDataUrl(editingPost.imageDataUrl || '');
      setLinkUrl(editingPost.linkUrl || '');
      setLinkLabel(editingPost.linkLabel || '');
      setShowLinkInputs(Boolean(editingPost.linkUrl));
    } else {
      const saved = getSavedStudentIdentity();
      setColumnId(defaultColumnId || columns[0]?.id || 'col-main');
      setAuthorName(saved.authorName);
      setAuthorTag(saved.authorTag);
      setTitle('');
      setBody('');
      setColor('sky');
      setSticker('banana-star');
      setCoverPreset('');
      setImageDataUrl('');
      setLinkUrl('');
      setLinkLabel('');
      setShowLinkInputs(false);
    }
  }, [open, editingPost, defaultColumnId, columns]);

  if (!open) return null;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setImageDataUrl(compressed);
      setCoverPreset('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '圖片處理失敗');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const cleanName = authorName.trim();
    if (!cleanName) {
      setError('請先填寫你的「姓名或學號」才能送出留言。');
      return;
    }
    if (!title.trim() && !body.trim() && !imageDataUrl) {
      setError('請至少輸入標題、留言內容，或上傳一張照片。');
      return;
    }
    if (linkUrl.trim() && !/^https?:\/\//i.test(linkUrl.trim())) {
      setError('外部連結請以 http:// 或 https:// 開頭。');
      return;
    }

    setSubmitting(true);
    try {
      saveStudentIdentity(cleanName, authorTag);
      await onSubmit(
        {
          columnId,
          authorName: cleanName,
          authorTag: authorTag.trim(),
          title: title.trim(),
          body: body.trim(),
          color,
          sticker,
          coverPreset: imageDataUrl ? '' : coverPreset,
          imageDataUrl,
          linkUrl: linkUrl.trim(),
          linkLabel: linkLabel.trim(),
        },
        editingPost?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '送出失敗，請再試一次。');
    } finally {
      setSubmitting(false);
    }
  }

  const activeTheme = CARD_THEMES[color];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-700/80 bg-[#14182b] text-slate-100 shadow-2xl sm:rounded-3xl">
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#14182b]/95 px-5 py-4 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/mascot.jpg"
              alt="Nano Banana"
              className="h-8 w-8 rounded-xl object-cover"
            />
            <div>
              <h2 className="text-base font-extrabold text-white">
                {editingPost ? '編輯留言卡片' : '張貼新留言'}
              </h2>
              <p className="text-xs text-slate-400">
                免登入直接上牆，填寫姓名或學號即可發布
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-sm font-medium text-rose-200"
            >
              {error}
            </div>
          )}

          {/* Mandatory Student Identity */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-amber-300">
                姓名或學號 *（必填）
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                maxLength={60}
                placeholder="例如：王小明 #12 或 B112001"
                required
                className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-300"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">
                組別／標籤（選填）
              </label>
              <input
                type="text"
                value={authorTag}
                onChange={(e) => setAuthorTag(e.target.value)}
                maxLength={40}
                placeholder="例如：第 2 組、問題發想"
                className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {/* Column selector */}
          {columns.length > 1 && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">
                張貼到哪一個欄位
              </label>
              <select
                value={columnId}
                onChange={(e) => setColumnId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Pastel card live-tinted input group */}
          <div className={`rounded-2xl border ${activeTheme.border} ${activeTheme.bg} p-4 text-slate-900`}>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="輸入亮眼標題..."
              className="w-full bg-transparent text-lg font-extrabold text-slate-950 placeholder-slate-600/70 outline-none"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="寫下你的想法、實驗觀察、提問或課堂心得..."
              className="mt-2 w-full resize-none bg-transparent text-sm leading-relaxed text-slate-800 placeholder-slate-600/70 outline-none"
            />

            {/* Preview uploaded photo or preset cover */}
            {(imageDataUrl || coverPreset) && (
              <div className="relative mt-2 overflow-hidden rounded-xl">
                <img
                  src={imageDataUrl || coverPreset}
                  alt="封面預覽"
                  className="max-h-44 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageDataUrl('');
                    setCoverPreset('');
                  }}
                  className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-rose-600"
                  title="移除圖片"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Pastel color palette */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-300">
              粉彩卡片配色
            </label>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CARD_THEMES) as CardColor[]).map((cKey) => {
                const info = CARD_THEMES[cKey];
                const selected = color === cKey;
                return (
                  <button
                    key={cKey}
                    type="button"
                    onClick={() => setColor(cKey)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      selected
                        ? 'border-amber-300 bg-white/15 text-white ring-2 ring-amber-300/40'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/20"
                      style={{ backgroundColor: info.swatch }}
                    />
                    <span>{info.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Photo upload & Link toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25">
              {compressing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              <span>{compressing ? '壓縮圖片中...' : '手機拍照／上傳圖片'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                disabled={compressing}
              />
            </label>

            <button
              type="button"
              onClick={() => setShowLinkInputs((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                showLinkInputs || linkUrl
                  ? 'border-amber-300/50 bg-amber-400/15 text-amber-200'
                  : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Link2 className="h-4 w-4" />
              <span>附加外部連結</span>
            </button>
          </div>

          {showLinkInputs && (
            <div className="grid grid-cols-1 gap-2 rounded-2xl border border-white/10 bg-slate-900/50 p-3 sm:grid-cols-2">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                maxLength={500}
                placeholder="https://example.com"
                className="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-300"
              />
              <input
                type="text"
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                maxLength={80}
                placeholder="連結按鈕標題（選填）"
                className="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-300"
              />
            </div>
          )}

          {/* Nano Banana Preset Covers */}
          {!imageDataUrl && (
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Nano Banana 預設插畫封面（選填）</span>
              </label>
              <div className="grid grid-cols-5 gap-2">
                {NANO_BANANA_COVERS.map((c) => {
                  const selected = coverPreset === c.path;
                  return (
                    <button
                      key={c.path || 'none'}
                      type="button"
                      onClick={() => setCoverPreset(c.path)}
                      className={`overflow-hidden rounded-xl border text-center transition ${
                        selected
                          ? 'border-amber-300 ring-2 ring-amber-300/40'
                          : 'border-white/10 opacity-75 hover:opacity-100'
                      }`}
                    >
                      {c.path ? (
                        <img
                          src={c.path}
                          alt={c.label}
                          className="h-12 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-12 items-center justify-center bg-slate-800/80 text-[11px] font-bold text-slate-400">
                          無封面
                        </div>
                      )}
                      <div className="truncate bg-slate-900/90 px-1 py-1 text-[10px] font-medium text-slate-200">
                        {c.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Nano Banana Stickers */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-300">
              Nano Banana 情緒貼紙徽章
            </label>
            <div className="flex flex-wrap gap-1.5">
              {NANO_BANANA_STICKERS.map((s) => {
                const selected = sticker === s.id;
                return (
                  <button
                    key={s.id || 'none'}
                    type="button"
                    onClick={() => setSticker(s.id)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      selected
                        ? 'border-amber-300 bg-amber-300/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="mr-1">{s.emoji}</span>
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-white/10"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting || compressing}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-glow transition hover:bg-amber-200 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingPost ? '儲存修改' : '立即上牆'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
