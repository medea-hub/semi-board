import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FolderOpen,
  LayoutGrid,
  Loader2,
  Lock,
  Plus,
  QrCode,
  Rows3,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { BOARD_THEME_STYLES, CARD_THEMES, TEMPLATE_OPTIONS } from '../constants';
import type { Board, BoardColumn, BoardLayout, BoardTheme, CardColor } from '../types';

/* ------------------- Create Board Modal ------------------- */
interface CreateBoardModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    description: string;
    template: string;
    layout: BoardLayout;
    theme: BoardTheme;
  }) => Promise<void>;
}

export const CreateBoardModal: React.FC<CreateBoardModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<string>('group');
  const [layout, setLayout] = useState<BoardLayout>('shelf');
  const [theme, setTheme] = useState<BoardTheme>('arcade');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTitle('');
      setDescription('');
      setTemplate('group');
      setLayout('shelf');
      setTheme('arcade');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('請輸入討論板標題。');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim(),
        template,
        layout,
        theme,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '建立失敗');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/15 bg-[#14182b] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-lg font-extrabold text-white">建立新的課堂討論板</h2>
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
            <div className="rounded-xl bg-rose-500/20 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-amber-300">
              討論板標題 *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              required
              placeholder="例如：自然課第三單元 — 生態觀察討論"
              className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-300"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-300">
              課堂引導說明（選填）
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={400}
              rows={2}
              placeholder="例如：請各組在 10 分鐘內張貼實驗發現並互相按讚回饋！"
              className="w-full resize-none rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-slate-300">
              選擇課堂快速範本
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TEMPLATE_OPTIONS.map((t) => {
                const active = template === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplate(t.id)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-amber-300 bg-amber-300/15'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-white">{t.name}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                        {t.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{t.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">
                預設版面
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLayout('shelf')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    layout === 'shelf'
                      ? 'border-amber-300 bg-amber-300/15 text-amber-200'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <Rows3 className="h-4 w-4 rotate-90" />
                  分欄式
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('wall')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    layout === 'wall'
                      ? 'border-amber-300 bg-amber-300/15 text-amber-200'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                  瀑布流
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">
                視覺背景主題
              </label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as BoardTheme)}
                className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3 py-2 text-xs font-bold text-white outline-none focus:border-amber-300"
              >
                {(Object.keys(BOARD_THEME_STYLES) as BoardTheme[]).map((k) => (
                  <option key={k} value={k}>
                    {BOARD_THEME_STYLES[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-white/10"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-glow hover:bg-amber-200 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              建立並開啟討論板
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ------------------- My Boards Modal ------------------- */
interface MyBoardsModalProps {
  open: boolean;
  boards: Board[];
  currentBoardId: string;
  onClose: () => void;
  onSelectBoard: (boardId: string) => void;
  onCreateNew: () => void;
  onDeleteBoard: (board: Board) => Promise<void>;
}

export const MyBoardsModal: React.FC<MyBoardsModalProps> = ({
  open,
  boards,
  currentBoardId,
  onClose,
  onSelectBoard,
  onCreateNew,
  onDeleteBoard,
}) => {
  const [deletingId, setDeletingId] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#14182b] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-amber-300" />
            <h2 className="text-lg font-extrabold text-white">我的討論板（{boards.length}）</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateNew();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-200"
            >
              <Plus className="h-4 w-4" />
              新增討論板
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-2.5 p-5">
          {boards.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center">
              <p className="text-sm font-bold text-slate-300">
                你還沒有建立自己的課堂討論板
              </p>
              <p className="mt-1 text-xs text-slate-400">
                點選上方「新增討論板」立即套用範本並產生專屬 QR Code！
              </p>
            </div>
          ) : (
            boards.map((b) => {
              const isCurrent = b.id === currentBoardId;
              return (
                <div
                  key={b.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                    isCurrent
                      ? 'border-amber-300/70 bg-amber-300/10'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => {
                      onSelectBoard(b.id);
                      onClose();
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-base font-extrabold text-white">
                        {b.title}
                      </h3>
                      {b.isLocked && (
                        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          已鎖定
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {b.columns.length} 個欄位 · {b.layout === 'shelf' ? '分欄式' : '瀑布流'} · 更新於{' '}
                      {new Date(b.updatedAt).toLocaleDateString('zh-TW')}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBoard(b.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <QrCode className="h-3.5 w-3.5 text-amber-300" />
                      開啟
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === b.id}
                      onClick={async () => {
                        if (!window.confirm(`確定要永久刪除「${b.title}」與裡面所有留言嗎？`)) {
                          return;
                        }
                        setDeletingId(b.id);
                        try {
                          await onDeleteBoard(b);
                        } finally {
                          setDeletingId('');
                        }
                      }}
                      className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      title="刪除討論板"
                    >
                      {deletingId === b.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ------------------- Board Settings & Columns Modal ------------------- */
interface BoardSettingsModalProps {
  open: boolean;
  board: Board | null;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    description: string;
    theme: BoardTheme;
    isLocked: boolean;
    columns: BoardColumn[];
  }) => Promise<void>;
  onExportMd: () => void;
  onExportCsv: () => void;
}

export const BoardSettingsModal: React.FC<BoardSettingsModalProps> = ({
  open,
  board,
  onClose,
  onSave,
  onExportMd,
  onExportCsv,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [theme, setTheme] = useState<BoardTheme>('arcade');
  const [isLocked, setIsLocked] = useState(false);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !board) return;
    setTitle(board.title);
    setDescription(board.description || '');
    setTheme(board.theme || 'arcade');
    setIsLocked(Boolean(board.isLocked));
    setColumns(board.columns.map((c) => ({ ...c })));
    setError('');
  }, [open, board]);

  if (!open || !board) return null;

  function addColumn() {
    if (columns.length >= 20) return;
    const accents: CardColor[] = ['sky', 'mint', 'butter', 'lavender', 'coral'];
    const accent = accents[columns.length % accents.length];
    setColumns([
      ...columns,
      {
        id: `col-${Math.random().toString(36).slice(2, 8)}`,
        title: `新欄位 ${columns.length + 1}`,
        accent,
      },
    ]);
  }

  function moveColumn(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= columns.length) return;
    const next = [...columns];
    [next[idx], next[target]] = [next[target], next[idx]];
    setColumns(next);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('標題不能為空');
      return;
    }
    const validCols = columns
      .map((c) => ({ ...c, title: c.title.trim() }))
      .filter((c) => c.title.length > 0);
    if (validCols.length === 0) {
      setError('至少需要保留一個欄位');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        theme,
        isLocked,
        columns: validCols,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '儲存設定失敗');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/15 bg-[#14182b] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-lg font-extrabold text-white">討論板管理與欄位設定</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          {error && (
            <div className="rounded-xl bg-rose-500/20 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-300">標題</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-300"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-300">說明</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={400}
              rows={2}
              className="w-full resize-none rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-300"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">
                背景主題
              </label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as BoardTheme)}
                className="w-full rounded-xl border border-white/15 bg-slate-900/70 px-3 py-2.5 text-xs font-bold text-white outline-none"
              >
                {(Object.keys(BOARD_THEME_STYLES) as BoardTheme[]).map((k) => (
                  <option key={k} value={k}>
                    {BOARD_THEME_STYLES[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-300">
                課堂控場：學生留言權限
              </label>
              <button
                type="button"
                onClick={() => setIsLocked((v) => !v)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-extrabold transition ${
                  isLocked
                    ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                    : 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                }`}
              >
                {isLocked ? (
                  <>
                    <Lock className="h-4 w-4" />
                    已暫停學生留言
                  </>
                ) : (
                  <>
                    <Unlock className="h-4 w-4" />
                    開放學生即時留言
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Columns editor */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300">
                分欄列表（{columns.length}）
              </label>
              <button
                type="button"
                onClick={addColumn}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-amber-300 hover:bg-white/20"
              >
                <Plus className="h-3.5 w-3.5" />
                新增欄位
              </button>
            </div>
            <div className="space-y-2">
              {columns.map((col, idx) => (
                <div
                  key={col.id}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/60 p-2"
                >
                  <select
                    value={col.accent}
                    onChange={(e) => {
                      const next = [...columns];
                      next[idx] = { ...col, accent: e.target.value as CardColor };
                      setColumns(next);
                    }}
                    className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 text-xs text-white"
                  >
                    {(Object.keys(CARD_THEMES) as CardColor[]).map((k) => (
                      <option key={k} value={k}>
                        {CARD_THEMES[k].label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={col.title}
                    maxLength={60}
                    onChange={(e) => {
                      const next = [...columns];
                      next[idx] = { ...col, title: e.target.value };
                      setColumns(next);
                    }}
                    className="flex-1 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-300"
                  />
                  <button
                    type="button"
                    onClick={() => moveColumn(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveColumn(idx, 1)}
                    disabled={idx === columns.length - 1}
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={columns.length <= 1}
                    onClick={() => setColumns(columns.filter((_, i) => i !== idx))}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-30"
                    title="刪除此欄位（原有卡片會自動移至第一欄）"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Export classroom records */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div className="text-xs font-bold text-slate-300">匯出課堂討論紀錄</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportMd}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5 text-amber-300" />
                下載 Markdown (.md)
              </button>
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/70 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5 text-emerald-300" />
                下載試算表 (.csv)
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-white/10"
            >
              關閉
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-glow hover:bg-amber-200 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              儲存變更
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
