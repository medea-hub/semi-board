import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  Columns3,
  Download,
  ExternalLink,
  FolderOpen,
  LayoutGrid,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MonitorPlay,
  Plus,
  QrCode,
  Search,
  Settings,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  signInTeacherWithGoogle,
  signOutTeacher,
} from './firebase';
import {
  addCommentApi,
  createBoardApi,
  createPostApi,
  deleteBoardApi,
  deleteCommentApi,
  deletePostApi,
  ensureDemoBoard,
  getEditTokens,
  getMyReactions,
  setMyReaction,
  togglePinPostApi,
  toggleReactionApi,
  updateBoardApi,
  updatePostApi,
  type PostDraftPayload,
} from './api';
import { BOARD_THEME_STYLES, CARD_THEMES, DEMO_BOARD_ID } from './constants';
import type { Board, BoardLayout, Comment, Post, ReactionKey, SortMode } from './types';
import { PostCard } from './components/PostCard';
import { PostModal } from './components/PostModal';
import { PostDetailModal } from './components/PostDetailModal';
import { QrModal } from './components/QrModal';
import {
  BoardSettingsModal,
  CreateBoardModal,
  MyBoardsModal,
} from './components/TeacherModals';
import { exportBoardToCsv, exportBoardToMarkdown } from './utils/export';

function parseBoardIdFromPath(): string {
  const match = window.location.pathname.match(/^\/board\/([^/]+)/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return DEMO_BOARD_ID;
}

export default function App() {
  const [boardId, setBoardId] = useState<string>(parseBoardIdFromPath);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [board, setBoard] = useState<Board | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [myBoards, setMyBoards] = useState<Board[]>([]);

  const [loadingBoard, setLoadingBoard] = useState(true);
  const [boardNotFound, setBoardNotFound] = useState(false);
  const [toast, setToast] = useState<{ type: 'info' | 'error'; text: string } | null>(
    null
  );
  const [authBanner, setAuthBanner] = useState<string>('');

  // View state
  const [layoutOverride, setLayoutOverride] = useState<BoardLayout | null>(null);
  const [projectionMode, setProjectionMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [myReactions, setMyReactions] = useState<Record<string, boolean>>(getMyReactions);
  const [editTokens, setEditTokens] = useState<Record<string, string>>(getEditTokens);

  // Modals
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postModalColumnId, setPostModalColumnId] = useState('');
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [detailPostId, setDetailPostId] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [createBoardOpen, setCreateBoardOpen] = useState(false);
  const [myBoardsOpen, setMyBoardsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addingColumnInline, setAddingColumnInline] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');

  function showToast(text: string, type: 'info' | 'error' = 'info') {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }

  function navigateToBoard(nextId: string) {
    setBoardId(nextId);
    setLayoutOverride(null);
    setSearchQuery('');
    setSelectedTag('');
    setDetailPostId(null);
    const nextPath = nextId === DEMO_BOARD_ID ? '/' : `/board/${encodeURIComponent(nextId)}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  }

  useEffect(() => {
    const onPop = () => setBoardId(parseBoardIdFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Auth listener + teacher's owned boards listener (only attached when authenticated!)
  useEffect(() => {
    let unsubBoards: Unsubscribe | null = null;
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      unsubBoards?.();
      unsubBoards = null;

      if (!currentUser) {
        setMyBoards([]);
        return;
      }

      const q = query(
        collection(db, 'boards'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubBoards = onSnapshot(
        q,
        (snap) => {
          const list: Board[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Board, 'id'>),
          }));
          list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          setMyBoards(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'boards');
        }
      );
    });

    return () => {
      unsubBoards?.();
      unsubAuth();
    };
  }, []);

  // Real-time board, posts, and comments subscriptions
  useEffect(() => {
    let active = true;
    let unsubBoard: Unsubscribe | null = null;
    let unsubPosts: Unsubscribe | null = null;
    let unsubComments: Unsubscribe | null = null;

    setLoadingBoard(true);
    setBoardNotFound(false);

    async function subscribe() {
      if (boardId === DEMO_BOARD_ID) {
        try {
          await ensureDemoBoard();
        } catch (err) {
          console.error('Demo seed check failed:', err);
        }
      }
      if (!active) return;

      const boardRef = doc(db, 'boards', boardId);
      unsubBoard = onSnapshot(
        boardRef,
        (snap) => {
          if (!snap.exists()) {
            setBoard(null);
            setBoardNotFound(true);
            setLoadingBoard(false);
            return;
          }
          setBoard({ id: snap.id, ...(snap.data() as Omit<Board, 'id'>) });
          setBoardNotFound(false);
          setLoadingBoard(false);
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, `boards/${boardId}`);
          setBoardNotFound(true);
          setLoadingBoard(false);
        }
      );

      unsubPosts = onSnapshot(
        collection(db, 'boards', boardId, 'posts'),
        (snap) => {
          const list: Post[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Post, 'id'>),
          }));
          setPosts(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, `boards/${boardId}/posts`);
        }
      );

      unsubComments = onSnapshot(
        collection(db, 'boards', boardId, 'comments'),
        (snap) => {
          const list: Comment[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Comment, 'id'>),
          }));
          list.sort((a, b) => a.createdAt - b.createdAt);
          setComments(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, `boards/${boardId}/comments`);
        }
      );
    }

    subscribe();

    return () => {
      active = false;
      unsubBoard?.();
      unsubPosts?.();
      unsubComments?.();
    };
  }, [boardId, user?.uid]);

  const isTeacherOwner = Boolean(user && board && board.ownerId === user.uid);
  const effectiveLayout: BoardLayout = layoutOverride || board?.layout || 'shelf';
  const themeClass =
    BOARD_THEME_STYLES[board?.theme || 'arcade']?.className || 'board-bg-arcade';

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of posts) {
      if (p.authorTag) set.add(p.authorTag);
    }
    return Array.from(set).sort();
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (selectedTag && p.authorTag !== selectedTag) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.authorTag || '').toLowerCase().includes(q)
      );
    });

    const totalReactions = (p: Post) =>
      Number(p.reactions?.heart || 0) +
      Number(p.reactions?.banana || 0) +
      Number(p.reactions?.spark || 0) +
      Number(p.reactions?.clap || 0);

    return list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (sortMode === 'popular') {
        const diff = totalReactions(b) - totalReactions(a);
        if (diff !== 0) return diff;
      }
      if (sortMode === 'oldest') {
        return a.createdAt - b.createdAt;
      }
      return b.createdAt - a.createdAt;
    });
  }, [posts, searchQuery, selectedTag, sortMode]);

  const columnTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of board?.columns || []) map.set(c.id, c.title);
    return map;
  }, [board?.columns]);

  const detailPostIndex = useMemo(
    () => (detailPostId ? filteredPosts.findIndex((p) => p.id === detailPostId) : -1),
    [detailPostId, filteredPosts]
  );
  const detailPost = detailPostIndex >= 0 ? filteredPosts[detailPostIndex] : null;
  const detailComments = useMemo(
    () => (detailPost ? comments.filter((c) => c.postId === detailPost.id) : []),
    [detailPost, comments]
  );

  async function handleTeacherSignIn(afterSignIn?: () => void) {
    setAuthBanner('');
    const result = await signInTeacherWithGoogle();
    if (result.needsStandaloneBrowser) {
      setAuthBanner(result.errorMessage || '請在新分頁開啟以完成 Google 登入。');
      return;
    }
    if (result.errorMessage) {
      showToast(result.errorMessage, 'error');
      return;
    }
    showToast('已登入老師帳號，現在可以建立並管理自己的討論板！');
    afterSignIn?.();
  }

  async function handleLayoutSwitch(nextLayout: BoardLayout) {
    setLayoutOverride(nextLayout);
    if (isTeacherOwner && board) {
      try {
        await updateBoardApi(board.id, { layout: nextLayout });
      } catch {
        // local override still works for viewers
      }
    }
  }

  async function handleToggleLock() {
    if (!isTeacherOwner || !board) return;
    try {
      await updateBoardApi(board.id, { isLocked: !board.isLocked });
      showToast(board.isLocked ? '已重新開放學生留言！' : '已暫停學生留言，方便課堂講解。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失敗', 'error');
    }
  }

  async function handleAddColumnInline(e: React.FormEvent) {
    e.preventDefault();
    if (!isTeacherOwner || !board || !newColumnName.trim()) return;
    const accents = ['sky', 'mint', 'butter', 'lavender', 'coral'] as const;
    const nextColumns = [
      ...board.columns,
      {
        id: `col-${Math.random().toString(36).slice(2, 8)}`,
        title: newColumnName.trim().slice(0, 60),
        accent: accents[board.columns.length % accents.length],
      },
    ];
    try {
      await updateBoardApi(board.id, { columns: nextColumns });
      setNewColumnName('');
      setAddingColumnInline(false);
      showToast('已新增欄位！');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '新增欄位失敗', 'error');
    }
  }

  async function handlePostSubmit(payload: PostDraftPayload, editingPostId?: string) {
    if (!board) return;
    if (editingPostId) {
      await updatePostApi(board.id, editingPostId, payload);
      showToast('留言已更新！');
    } else {
      await createPostApi(board.id, payload);
      setEditTokens(getEditTokens());
      showToast('留言已即時上牆！');
    }
  }

  async function handleDeletePost(post: Post) {
    if (!board) return;
    if (!window.confirm(`確定要刪除「${post.title || post.authorName}」這則留言嗎？`)) {
      return;
    }
    try {
      await deletePostApi(board.id, post.id);
      setEditTokens(getEditTokens());
      if (detailPostId === post.id) setDetailPostId(null);
      showToast('已刪除留言');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '刪除失敗', 'error');
    }
  }

  async function handleTogglePin(post: Post) {
    if (!board) return;
    try {
      await togglePinPostApi(board.id, post.id, !post.isPinned);
      showToast(post.isPinned ? '已取消釘選' : '已釘選至欄位頂端');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '釘選失敗', 'error');
    }
  }

  async function handleReact(postId: string, emoji: ReactionKey) {
    if (!board) return;
    const key = `${postId}:${emoji}`;
    const prevActive = Boolean(myReactions[key]);
    setMyReactions(setMyReaction(postId, emoji, !prevActive));
    try {
      const res = await toggleReactionApi(board.id, postId, emoji);
      setMyReactions(setMyReaction(postId, emoji, res.active));
    } catch (err) {
      setMyReactions(setMyReaction(postId, emoji, prevActive));
      showToast(err instanceof Error ? err.message : '反應更新失敗', 'error');
    }
  }

  function openNewPostModal(colId?: string) {
    if (board?.isLocked && !isTeacherOwner) {
      showToast('老師目前已暫停留言，請稍候開放。', 'error');
      return;
    }
    setEditingPost(null);
    setPostModalColumnId(colId || board?.columns[0]?.id || 'col-main');
    setPostModalOpen(true);
  }

  return (
    <div className={`min-h-screen ${themeClass} flex flex-col text-slate-100`}>
      {/* Top Navigation & Board Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#111528]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Left: Mascot + Board title */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => navigateToBoard(DEMO_BOARD_ID)}
              className="group relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-amber-300/40 shadow-glow transition hover:scale-105"
              title="回到 Semi Board 公開示範板"
            >
              <img
                src="/assets/mascot.jpg"
                alt="Semi Board"
                className="h-full w-full object-cover"
              />
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  Semi Board
                </span>
                {board && (
                  <span className="text-xs text-slate-400">
                    • {board.ownerName}
                  </span>
                )}
                {board?.isDemo && (
                  <span className="rounded-full bg-amber-300/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-200">
                    公開體驗板
                  </span>
                )}
                {board?.isLocked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-2 py-0.5 text-[10px] font-extrabold text-rose-200">
                    <Lock className="h-3 w-3" />
                    已暫停留言
                  </span>
                )}
              </div>
              <h1 className="truncate text-lg font-extrabold leading-tight text-white sm:text-xl">
                {board?.title || (loadingBoard ? '載入討論板中...' : '找不到討論板')}
              </h1>
            </div>
          </div>

          {/* Right: Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Layout toggle */}
            {board && (
              <div className="inline-flex rounded-xl border border-white/10 bg-slate-900/70 p-0.5">
                <button
                  type="button"
                  onClick={() => handleLayoutSwitch('shelf')}
                  title="分欄式版面"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    effectiveLayout === 'shelf'
                      ? 'bg-amber-300 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">分欄</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLayoutSwitch('wall')}
                  title="瀑布流牆面"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    effectiveLayout === 'wall'
                      ? 'bg-amber-300 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">牆面</span>
                </button>
              </div>
            )}

            {/* Projection Mode Toggle */}
            {board && (
              <button
                type="button"
                onClick={() => setProjectionMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  projectionMode
                    ? 'border-sky-300 bg-sky-400/20 text-sky-200'
                    : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
                title="切換大螢幕投影檢視模式"
              >
                <MonitorPlay className="h-4 w-4" />
                <span className="hidden md:inline">
                  {projectionMode ? '退出投影' : '投影模式'}
                </span>
              </button>
            )}

            {/* Fullscreen QR Code Button */}
            {board && (
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-glow transition hover:bg-amber-200"
              >
                <QrCode className="h-4 w-4" />
                <span>掃碼 QR</span>
              </button>
            )}

            {/* Teacher Controls when owner */}
            {isTeacherOwner && board && (
              <>
                <button
                  type="button"
                  onClick={handleToggleLock}
                  title={board.isLocked ? '恢復學生留言' : '暫停學生留言'}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    board.isLocked
                      ? 'border-amber-300/60 bg-amber-400/20 text-amber-200'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {board.isLocked ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )}
                  <span className="hidden lg:inline">
                    {board.isLocked ? '已鎖定' : '暫停留言'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  title="討論板設定、欄位與匯出"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10"
                >
                  <Settings className="h-4 w-4" />
                  <span className="hidden lg:inline">設定</span>
                </button>
              </>
            )}

            {/* Auth / Teacher Dashboard */}
            {authReady &&
              (user ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMyBoardsOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                  >
                    <FolderOpen className="h-4 w-4 text-amber-300" />
                    <span className="hidden sm:inline">我的板子</span>
                    <span className="rounded-full bg-amber-300/20 px-1.5 text-[10px] text-amber-200">
                      {myBoards.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateBoardOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-2 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline">新建板子</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => signOutTeacher()}
                    title={`登出 ${user.displayName || user.email}`}
                    className="rounded-xl border border-white/10 p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleTeacherSignIn()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  <LogIn className="h-4 w-4 text-amber-300" />
                  <span>老師 Google 登入</span>
                </button>
              ))}
          </div>
        </div>

        {/* Sub-bar: Description + Search/Filter/Export (hidden in clean projection mode) */}
        {board && !projectionMode && (
          <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 border-t border-white/5 px-4 py-2.5 sm:px-6">
            <p className="max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              {board.description || '掃描 QR Code 即可免登入參與課堂即時討論！'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋留言或姓名..."
                  className="w-40 rounded-xl border border-white/10 bg-slate-900/70 py-1.5 pl-8 pr-7 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-300 sm:w-48"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {allTags.length > 0 && (
                <select
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  className="rounded-xl border border-white/10 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-amber-300"
                >
                  <option value="">全部標籤</option>
                  {allTags.map((tag) => (
                    <option key={tag} value={tag}>
                      #{tag}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-xl border border-white/10 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-amber-300"
              >
                <option value="newest">最新優先</option>
                <option value="popular">最多讚優先</option>
                <option value="oldest">最舊優先</option>
              </select>

              {isTeacherOwner && (
                <button
                  type="button"
                  onClick={() => exportBoardToMarkdown(board, posts, comments)}
                  title="匯出 Markdown 課堂紀錄"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <Download className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden md:inline">匯出</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Embedded preview / popup fallback auth notice */}
      {(authBanner || isEmbeddedPreview()) && !user && (
        <div className="mx-auto mt-3 w-full max-w-4xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-4 py-2.5 text-xs text-amber-100">
            <span>
              {authBanner ||
                '提示：如需以老師身分使用 Google 帳號登入管理討論板，請於獨立瀏覽器分頁開啟。'}
            </span>
            <a
              href={getStandaloneUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-300 px-3 py-1.5 font-extrabold text-slate-950 hover:bg-amber-200"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Browser to Sign In
            </a>
          </div>
        </div>
      )}

      {/* Teacher CTA banner on Demo Board */}
      {board?.isDemo && !projectionMode && (
        <div className="mx-auto mt-3 w-full max-w-[1680px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-[#151a33]/80 px-4 py-2.5 backdrop-blur">
            <div className="flex items-center gap-2 text-xs text-slate-200 sm:text-sm">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                這是 <strong>Semi Board 公開示範板</strong>，你可以直接點右下角「+ 發布留言」體驗，或登入建立專屬你班級的討論板！
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (user) {
                  setCreateBoardOpen(true);
                } else {
                  handleTeacherSignIn(() => setCreateBoardOpen(true));
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-200"
            >
              <Plus className="h-3.5 w-3.5" />
              建立我的課堂討論板
            </button>
          </div>
        </div>
      )}

      {/* Main Board Area */}
      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col px-4 pb-24 pt-5 sm:px-6">
        {loadingBoard ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-slate-300">
            <Loader2 className="h-8 w-8 animate-spin text-amber-300" />
            <p className="text-sm font-bold">正在同步討論板內容...</p>
          </div>
        ) : boardNotFound || !board ? (
          <div className="mx-auto my-auto max-w-md rounded-3xl border border-white/15 bg-[#14182b]/90 p-8 text-center shadow-2xl">
            <img
              src="/assets/mascot.jpg"
              alt="Semi Board"
              className="mx-auto h-16 w-16 rounded-2xl object-cover"
            />
            <h2 className="mt-4 text-xl font-extrabold text-white">找不到這塊討論板</h2>
            <p className="mt-2 text-sm text-slate-400">
              這塊討論板可能已被老師刪除，或網址拼寫有誤。
            </p>
            <button
              type="button"
              onClick={() => navigateToBoard(DEMO_BOARD_ID)}
              className="mt-5 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-200"
            >
              前往公開示範討論板
            </button>
          </div>
        ) : effectiveLayout === 'shelf' ? (
          /* ---------------- SHELF (COLUMNS) LAYOUT ---------------- */
          <div className="shelf-scroll flex flex-1 items-start gap-5 overflow-x-auto pb-6">
            {board.columns.map((col) => {
              const colPosts = filteredPosts.filter((p) => p.columnId === col.id);
              const accentDot = CARD_THEMES[col.accent]?.columnDot || 'bg-sky-400';

              return (
                <section
                  key={col.id}
                  className={`flex shrink-0 flex-col gap-3.5 ${
                    projectionMode ? 'w-[370px] sm:w-[410px]' : 'w-[310px] sm:w-[340px]'
                  }`}
                >
                  {/* Column header pill echoing Padlet's dark shelf header */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#14182b]/90 px-4 py-3 shadow-lg backdrop-blur">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accentDot}`} />
                      <h2 className="truncate text-base font-extrabold text-white">
                        {col.title}
                      </h2>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                        {colPosts.length}
                      </span>
                    </div>

                    {(!board.isLocked || isTeacherOwner) && !projectionMode && (
                      <button
                        type="button"
                        onClick={() => openNewPostModal(col.id)}
                        title={`在「${col.title}」新增留言`}
                        className="rounded-xl bg-amber-300/20 p-1.5 text-amber-300 transition hover:bg-amber-300 hover:text-slate-950"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Cards inside column */}
                  <div className="flex flex-col gap-4">
                    {colPosts.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => openNewPostModal(col.id)}
                        disabled={board.isLocked && !isTeacherOwner}
                        className="rounded-2xl border border-dashed border-white/20 bg-slate-900/35 p-6 text-center text-xs font-semibold text-slate-400 transition hover:border-amber-300/60 hover:bg-slate-900/55 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {searchQuery || selectedTag
                          ? '此欄位無符合篩選的留言'
                          : '尚無留言，點這裡搶先發表第一則想法！'}
                      </button>
                    ) : (
                      colPosts.map((post) => (
                        <PostCard
                          key={post.id}
                          post={post}
                          isTeacherOwner={isTeacherOwner}
                          canEditOrDelete={Boolean(editTokens[post.id])}
                          isLocked={board.isLocked}
                          projectionMode={projectionMode}
                          myReactions={myReactions}
                          onReact={handleReact}
                          onOpenDetail={(p) => setDetailPostId(p.id)}
                          onEdit={(p) => {
                            setEditingPost(p);
                            setPostModalColumnId(p.columnId);
                            setPostModalOpen(true);
                          }}
                          onDelete={handleDeletePost}
                          onTogglePin={handleTogglePin}
                        />
                      ))
                    )}
                  </div>
                </section>
              );
            })}

            {/* Inline Add Column button for Teacher Owner */}
            {isTeacherOwner && !projectionMode && (
              <div className="w-[290px] shrink-0">
                {addingColumnInline ? (
                  <form
                    onSubmit={handleAddColumnInline}
                    className="rounded-2xl border border-amber-300/40 bg-[#14182b]/95 p-3.5 shadow-xl"
                  >
                    <input
                      type="text"
                      value={newColumnName}
                      onChange={(e) => setNewColumnName(e.target.value)}
                      maxLength={60}
                      autoFocus
                      placeholder="輸入新欄位名稱..."
                      className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-300"
                    />
                    <div className="mt-2.5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAddingColumnInline(false);
                          setNewColumnName('');
                        }}
                        className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-400 hover:text-white"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        className="rounded-lg bg-amber-300 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-200"
                      >
                        新增欄位
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingColumnInline(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/25 bg-slate-900/40 py-3.5 text-sm font-bold text-slate-300 transition hover:border-amber-300 hover:bg-slate-900/70 hover:text-amber-200"
                  >
                    <Plus className="h-4 w-4" />
                    新增欄位
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          /* ---------------- WALL (MASONRY) LAYOUT ---------------- */
          <div className="flex-1">
            {filteredPosts.length === 0 ? (
              <div className="mx-auto mt-12 max-w-md rounded-3xl border border-dashed border-white/20 bg-slate-900/40 p-10 text-center">
                <p className="text-base font-bold text-slate-200">
                  {searchQuery || selectedTag
                    ? '沒有符合搜尋條件的留言'
                    : '牆面還是空的，成為第一位留言的同學吧！'}
                </p>
              </div>
            ) : (
              <div className="wall-columns">
                {filteredPosts.map((post) => (
                  <div key={post.id} className="wall-item">
                    <PostCard
                      post={post}
                      columnTitle={columnTitleMap.get(post.columnId)}
                      showColumnChip={board.columns.length > 1}
                      isTeacherOwner={isTeacherOwner}
                      canEditOrDelete={Boolean(editTokens[post.id])}
                      isLocked={board.isLocked}
                      projectionMode={projectionMode}
                      myReactions={myReactions}
                      onReact={handleReact}
                      onOpenDetail={(p) => setDetailPostId(p.id)}
                      onEdit={(p) => {
                        setEditingPost(p);
                        setPostModalColumnId(p.columnId);
                        setPostModalOpen(true);
                      }}
                      onDelete={handleDeletePost}
                      onTogglePin={handleTogglePin}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Action Button (FAB) for instant student posting */}
      {board && (!board.isLocked || isTeacherOwner) && !projectionMode && (
        <button
          type="button"
          onClick={() => openNewPostModal()}
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full bg-amber-300 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-2xl shadow-amber-400/30 transition hover:scale-105 hover:bg-amber-200 active:scale-95"
        >
          <Plus className="h-5 w-5 stroke-[2.75]" />
          <span>發布留言</span>
        </button>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div
            role="status"
            className={`rounded-full border px-4 py-2 text-xs font-bold shadow-2xl backdrop-blur ${
              toast.type === 'error'
                ? 'border-rose-400/50 bg-rose-950/90 text-rose-100'
                : 'border-amber-300/40 bg-[#14182b]/95 text-amber-200'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Modals */}
      <PostModal
        open={postModalOpen}
        columns={board?.columns || []}
        defaultColumnId={postModalColumnId}
        editingPost={editingPost}
        onClose={() => {
          setPostModalOpen(false);
          setEditingPost(null);
        }}
        onSubmit={handlePostSubmit}
      />

      <PostDetailModal
        post={detailPost}
        comments={detailComments}
        columnTitle={detailPost ? columnTitleMap.get(detailPost.columnId) : undefined}
        isTeacherOwner={isTeacherOwner}
        isLocked={Boolean(board?.isLocked)}
        myReactions={myReactions}
        hasPrev={detailPostIndex > 0}
        hasNext={detailPostIndex >= 0 && detailPostIndex < filteredPosts.length - 1}
        onPrev={() => {
          if (detailPostIndex > 0) {
            setDetailPostId(filteredPosts[detailPostIndex - 1].id);
          }
        }}
        onNext={() => {
          if (detailPostIndex >= 0 && detailPostIndex < filteredPosts.length - 1) {
            setDetailPostId(filteredPosts[detailPostIndex + 1].id);
          }
        }}
        onClose={() => setDetailPostId(null)}
        onReact={handleReact}
        onAddComment={async (postId, authorName, body) => {
          if (!board) return;
          await addCommentApi(board.id, postId, { authorName, body });
          showToast('回覆已送出！');
        }}
        onDeleteComment={async (commentId) => {
          if (!board) return;
          await deleteCommentApi(board.id, commentId);
          showToast('已刪除回覆');
        }}
      />

      <QrModal
        open={qrOpen}
        board={board}
        postCount={posts.length}
        onClose={() => setQrOpen(false)}
      />

      <CreateBoardModal
        open={createBoardOpen}
        onClose={() => setCreateBoardOpen(false)}
        onCreate={async (payload) => {
          const created = await createBoardApi(payload);
          navigateToBoard(created.id);
          showToast('討論板建立完成！點「掃碼 QR」即可讓學生加入。');
        }}
      />

      <MyBoardsModal
        open={myBoardsOpen}
        boards={myBoards}
        currentBoardId={boardId}
        onClose={() => setMyBoardsOpen(false)}
        onSelectBoard={navigateToBoard}
        onCreateNew={() => setCreateBoardOpen(true)}
        onDeleteBoard={async (b) => {
          await deleteBoardApi(b.id);
          if (b.id === boardId) navigateToBoard(DEMO_BOARD_ID);
          showToast(`已刪除「${b.title}」`);
        }}
      />

      <BoardSettingsModal
        open={settingsOpen}
        board={board}
        onClose={() => setSettingsOpen(false)}
        onSave={async (payload) => {
          if (!board) return;
          await updateBoardApi(board.id, payload);
          showToast('討論板設定已儲存！');
        }}
        onExportMd={() => board && exportBoardToMarkdown(board, posts, comments)}
        onExportCsv={() => board && exportBoardToCsv(board, posts, comments)}
      />
    </div>
  );
}
