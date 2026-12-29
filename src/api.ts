import { auth } from './firebase';
import type { BoardColumn, BoardLayout, BoardTheme, CardColor, ReactionKey, StickerId } from './types';

const DEVICE_ID_KEY = 'semi_board_device_id';
const AUTHOR_NAME_KEY = 'semi_board_author_name';
const AUTHOR_TAG_KEY = 'semi_board_author_tag';
const EDIT_TOKENS_KEY = 'semi_board_edit_tokens';
const REACTIONS_KEY = 'semi_board_my_reactions';

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id || id.length < 8) {
      id = `dev_${crypto.randomUUID().replace(/-/g, '')}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return `dev_${Math.random().toString(36).slice(2)}_${Date.now()}`;
  }
}

export function getSavedStudentIdentity(): { authorName: string; authorTag: string } {
  try {
    return {
      authorName: localStorage.getItem(AUTHOR_NAME_KEY) || '',
      authorTag: localStorage.getItem(AUTHOR_TAG_KEY) || '',
    };
  } catch {
    return { authorName: '', authorTag: '' };
  }
}

export function saveStudentIdentity(authorName: string, authorTag: string): void {
  try {
    localStorage.setItem(AUTHOR_NAME_KEY, authorName.trim());
    localStorage.setItem(AUTHOR_TAG_KEY, authorTag.trim());
  } catch {
    // ignore storage quota failures
  }
}

export function getEditTokens(): Record<string, string> {
  try {
    const raw = localStorage.getItem(EDIT_TOKENS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveEditToken(postId: string, token: string): void {
  try {
    const map = getEditTokens();
    map[postId] = token;
    localStorage.setItem(EDIT_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function removeEditToken(postId: string): void {
  try {
    const map = getEditTokens();
    delete map[postId];
    localStorage.setItem(EDIT_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getMyReactions(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(REACTIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setMyReaction(postId: string, emoji: ReactionKey, active: boolean): Record<string, boolean> {
  const map = getMyReactions();
  const key = `${postId}:${emoji}`;
  if (active) {
    map[key] = true;
  } else {
    delete map[key];
  }
  try {
    localStorage.setItem(REACTIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  return map;
}

async function authHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  };
  if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `請求失敗 (${res.status})`);
  }
  return data as T;
}

export async function ensureDemoBoard(): Promise<void> {
  await requestJson('/api/demo/ensure', { method: 'POST' });
}

export async function createBoardApi(payload: {
  title: string;
  description: string;
  template: string;
  layout: BoardLayout;
  theme: BoardTheme;
  columns?: BoardColumn[];
}): Promise<{ id: string }> {
  return requestJson('/api/boards', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function updateBoardApi(
  boardId: string,
  payload: Partial<{
    title: string;
    description: string;
    layout: BoardLayout;
    theme: BoardTheme;
    isLocked: boolean;
    isPublic: boolean;
    columns: BoardColumn[];
  }>
): Promise<void> {
  await requestJson(`/api/boards/${encodeURIComponent(boardId)}`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function deleteBoardApi(boardId: string): Promise<void> {
  await requestJson(`/api/boards/${encodeURIComponent(boardId)}`, {
    method: 'DELETE',
    headers: await authHeaders(),
  });
}

export interface PostDraftPayload {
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
}

export async function createPostApi(
  boardId: string,
  payload: PostDraftPayload
): Promise<{ id: string; editToken: string }> {
  const result = await requestJson<{ id: string; editToken: string }>(
    `/api/boards/${encodeURIComponent(boardId)}/posts`,
    {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload),
    }
  );
  saveEditToken(result.id, result.editToken);
  return result;
}

export async function updatePostApi(
  boardId: string,
  postId: string,
  payload: Partial<PostDraftPayload>
): Promise<void> {
  const token = getEditTokens()[postId];
  await requestJson(
    `/api/boards/${encodeURIComponent(boardId)}/posts/${encodeURIComponent(postId)}`,
    {
      method: 'PATCH',
      headers: await authHeaders(token ? { 'x-edit-token': token } : undefined),
      body: JSON.stringify(payload),
    }
  );
}

export async function deletePostApi(boardId: string, postId: string): Promise<void> {
  const token = getEditTokens()[postId];
  await requestJson(
    `/api/boards/${encodeURIComponent(boardId)}/posts/${encodeURIComponent(postId)}`,
    {
      method: 'DELETE',
      headers: await authHeaders(token ? { 'x-edit-token': token } : undefined),
    }
  );
  removeEditToken(postId);
}

export async function togglePinPostApi(
  boardId: string,
  postId: string,
  isPinned: boolean
): Promise<void> {
  await requestJson(
    `/api/boards/${encodeURIComponent(boardId)}/posts/${encodeURIComponent(postId)}/pin`,
    {
      method: 'PATCH',
      headers: await authHeaders(),
      body: JSON.stringify({ isPinned }),
    }
  );
}

export async function addCommentApi(
  boardId: string,
  postId: string,
  payload: { authorName: string; body: string }
): Promise<void> {
  await requestJson(
    `/api/boards/${encodeURIComponent(boardId)}/posts/${encodeURIComponent(postId)}/comments`,
    {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteCommentApi(boardId: string, commentId: string): Promise<void> {
  await requestJson(
    `/api/boards/${encodeURIComponent(boardId)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: 'DELETE',
      headers: await authHeaders(),
    }
  );
}

export async function toggleReactionApi(
  boardId: string,
  postId: string,
  emoji: ReactionKey
): Promise<{ active: boolean; count: number }> {
  return requestJson(
    `/api/boards/${encodeURIComponent(boardId)}/posts/${encodeURIComponent(postId)}/reactions`,
    {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ emoji, deviceId: getDeviceId() }),
    }
  );
}
