import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8')
);

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });

const adminAuth = getAuth(adminApp);
const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Simple per-IP in-memory sliding-window rate limiter for public student write routes
const rateBucket = new Map();
function rateLimit(maxHits, windowMs) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${req.baseUrl}:${req.path}`;
    const now = Date.now();
    const hits = (rateBucket.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxHits) {
      return res.status(429).json({ error: '操作過於頻繁，請稍候再試。' });
    }
    hits.push(now);
    rateBucket.set(key, hits);
    next();
  };
}

const VALID_LAYOUTS = new Set(['shelf', 'wall']);
const VALID_THEMES = new Set(['arcade', 'midnight', 'botanical']);
const VALID_COLORS = new Set(['sky', 'mint', 'butter', 'lavender', 'coral']);
const VALID_EMOJIS = new Set(['heart', 'banana', 'spark', 'clap']);
const VALID_STICKERS = new Set([
  '',
  'banana-star',
  'banana-genius',
  'banana-cheers',
  'banana-rocket',
  'banana-heart',
]);
const VALID_COVERS = new Set([
  '',
  '/assets/cover-brainstorm.jpg',
  '/assets/cover-science.jpg',
  '/assets/cover-collab.jpg',
  '/assets/cover-reflection.jpg',
]);

const BOARD_TEMPLATES = {
  group: [
    { id: 'col-1', title: '第 1 組 創意提案', accent: 'sky' },
    { id: 'col-2', title: '第 2 組 科學觀察', accent: 'mint' },
    { id: 'col-3', title: '第 3 組 關鍵提問', accent: 'butter' },
    { id: 'col-4', title: '第 4 組 成果分享', accent: 'lavender' },
  ],
  kwl: [
    { id: 'col-k', title: 'K — 我已經知道 (Know)', accent: 'sky' },
    { id: 'col-w', title: 'W — 我想知道 (Want)', accent: 'butter' },
    { id: 'col-l', title: 'L — 我今天學到 (Learned)', accent: 'mint' },
  ],
  brainstorm: [
    { id: 'col-idea', title: '靈感大爆發', accent: 'butter' },
    { id: 'col-try', title: '動手試試看', accent: 'mint' },
    { id: 'col-feedback', title: '同儕回饋與建議', accent: 'coral' },
  ],
  blank: [{ id: 'col-main', title: '課堂討論區', accent: 'sky' }],
};

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function cleanStr(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validateUrl(raw) {
  const trimmed = cleanStr(raw, 500);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function validateImageDataUrl(raw) {
  if (!raw) return '';
  if (typeof raw !== 'string') return null;
  if (raw.length > 350000) return null;
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return null;
  }
  return raw;
}

function sanitizeColumns(rawColumns) {
  if (!Array.isArray(rawColumns) || rawColumns.length === 0) return null;
  const seen = new Set();
  const cols = [];
  for (const col of rawColumns.slice(0, 20)) {
    if (!col || typeof col !== 'object') continue;
    const title = cleanStr(col.title, 60);
    if (!title) continue;
    let id = cleanStr(col.id, 48).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id || seen.has(id)) {
      id = `col-${crypto.randomBytes(4).toString('hex')}`;
    }
    seen.add(id);
    const accent = VALID_COLORS.has(col.accent) ? col.accent : 'sky';
    cols.push({ id, title, accent });
  }
  return cols.length > 0 ? cols : null;
}

async function verifyOptionalTeacher(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const idToken = header.slice(7).trim();
  if (!idToken) return null;
  try {
    return await adminAuth.verifyIdToken(idToken);
  } catch {
    return null;
  }
}

async function requireTeacher(req, res, next) {
  const decoded = await verifyOptionalTeacher(req);
  if (!decoded) {
    return res.status(401).json({ error: '請先使用 Google 帳號登入老師身分。' });
  }
  req.user = decoded;
  next();
}

const DEMO_BOARD_ID = 'demo-classroom';
let demoSeedPromise = null;

async function ensureDemoBoard() {
  if (demoSeedPromise) return demoSeedPromise;
  demoSeedPromise = (async () => {
    const boardRef = db.collection('boards').doc(DEMO_BOARD_ID);
    const snap = await boardRef.get();
    if (snap.exists) return;

    const now = Date.now();
    const demoBoard = {
      title: 'Semi Board 未來課堂互動牆',
      description:
        '掃描右上角 QR Code 就能用手機免登入留言！試著張貼你的想法、拍下筆記照片，或點愛心與 Nano Banana 貼紙互動。',
      ownerId: 'demo-system',
      ownerName: 'Semi 老師（公開示範）',
      layout: 'shelf',
      theme: 'arcade',
      isPublic: true,
      isLocked: false,
      isDemo: true,
      columns: [
        { id: 'col-science', title: '科學探究 Science', accent: 'mint' },
        { id: 'col-ideas', title: '靈感發想 Brainstorm', accent: 'sky' },
        { id: 'col-team', title: '分組合作 Teamwork', accent: 'lavender' },
        { id: 'col-reflect', title: '今日反思 Reflection', accent: 'butter' },
      ],
      createdAt: now - 3600_000,
      updatedAt: now - 600_000,
    };

    await boardRef.set(demoBoard);

    const samplePosts = [
      {
        id: 'demo-post-1',
        columnId: 'col-science',
        title: '青蛙生命週期觀察實驗',
        body: '我們小組觀察到蝌蚪長出後腳的時間比預估快了兩天！水溫維持在 24°C 左右時活動力最旺盛，大家覺得下週可以測試光照時間的影響嗎？',
        authorName: '林小晴 #12',
        authorTag: '第 1 組 • 科學',
        color: 'mint',
        sticker: 'banana-genius',
        coverPreset: '/assets/cover-science.jpg',
        imageDataUrl: '',
        linkUrl: 'https://zh.wikipedia.org/wiki/%E8%9B%99%E9%A1%9E',
        linkLabel: '延伸閱讀：蛙類生態百科',
        isPinned: true,
        reactions: { heart: 20, banana: 12, spark: 7, clap: 5 },
        commentCount: 2,
        createdAt: now - 3000_000,
        updatedAt: now - 3000_000,
      },
      {
        id: 'demo-post-2',
        columnId: 'col-ideas',
        title: '用遊戲化點子記住九九乘法',
        body: '把乘法題變成節奏落鍵遊戲！數字方塊從上方掉下來，要在碰到霓虹線之前點出正確答案，全班一起挑戰連擊紀錄超好玩。',
        authorName: '陳宇翔 #07',
        authorTag: '創意挑戰',
        color: 'sky',
        sticker: 'banana-rocket',
        coverPreset: '/assets/cover-brainstorm.jpg',
        imageDataUrl: '',
        linkUrl: '',
        linkLabel: '',
        isPinned: true,
        reactions: { heart: 16, banana: 9, spark: 11, clap: 4 },
        commentCount: 1,
        createdAt: now - 2400_000,
        updatedAt: now - 2400_000,
      },
      {
        id: 'demo-post-3',
        columnId: 'col-team',
        title: '專題海報分工與時間軸',
        body: '我們把資料蒐集、插畫排版與上台簡報拆成四塊拼圖，每人負責一塊，週三午休前把草稿上傳到這塊 Semi Board 一起校對！',
        authorName: '張家豪 #23',
        authorTag: '第 3 組',
        color: 'lavender',
        sticker: 'banana-cheers',
        coverPreset: '/assets/cover-collab.jpg',
        imageDataUrl: '',
        linkUrl: '',
        linkLabel: '',
        isPinned: false,
        reactions: { heart: 11, banana: 8, spark: 4, clap: 9 },
        commentCount: 0,
        createdAt: now - 1800_000,
        updatedAt: now - 1800_000,
      },
      {
        id: 'demo-post-4',
        columnId: 'col-reflect',
        title: '今天最喜歡的一句話與收穫',
        body: '以前討論的時候大家都不太敢舉手，用手機掃碼把想法貼上來之後，看到好多平常安靜的同學都有超棒的點子！',
        authorName: '王思涵 #18',
        authorTag: '課後心得',
        color: 'butter',
        sticker: 'banana-star',
        coverPreset: '/assets/cover-reflection.jpg',
        imageDataUrl: '',
        linkUrl: '',
        linkLabel: '',
        isPinned: false,
        reactions: { heart: 18, banana: 15, spark: 6, clap: 10 },
        commentCount: 0,
        createdAt: now - 1200_000,
        updatedAt: now - 1200_000,
      },
      {
        id: 'demo-post-5',
        columnId: 'col-science',
        title: '槓桿平衡挑戰筆記',
        body: '實驗發現只要「力臂 × 重量」兩邊相等就能完美平衡，即使左右兩邊放不同數量的砝碼也沒問題！',
        authorName: '許品妍 #04',
        authorTag: '實驗紀錄',
        color: 'coral',
        sticker: 'banana-heart',
        coverPreset: '',
        imageDataUrl: '',
        linkUrl: '',
        linkLabel: '',
        isPinned: false,
        reactions: { heart: 9, banana: 4, spark: 5, clap: 3 },
        commentCount: 0,
        createdAt: now - 900_000,
        updatedAt: now - 900_000,
      },
    ];

    const batch = db.batch();
    for (const p of samplePosts) {
      const { id, ...data } = p;
      batch.set(boardRef.collection('posts').doc(id), {
        boardId: DEMO_BOARD_ID,
        ...data,
      });
    }

    batch.set(boardRef.collection('comments').doc('demo-comment-1'), {
      boardId: DEMO_BOARD_ID,
      postId: 'demo-post-1',
      authorName: '黃柏翰 #15',
      body: '好詳細的紀錄！我們組下週也想一起對照不同水溫的成長速度。',
      createdAt: now - 2100_000,
    });
    batch.set(boardRef.collection('comments').doc('demo-comment-2'), {
      boardId: DEMO_BOARD_ID,
      postId: 'demo-post-1',
      authorName: 'Semi 老師',
      body: '很棒的變因控制想法，記得把水溫測量時間也固定下來喔！',
      createdAt: now - 1500_000,
    });
    batch.set(boardRef.collection('comments').doc('demo-comment-3'), {
      boardId: DEMO_BOARD_ID,
      postId: 'demo-post-2',
      authorName: '李采霓 #09',
      body: '這點子超讚，可以加個 Nano Banana 加分道具！',
      createdAt: now - 1400_000,
    });

    await batch.commit();
  })().finally(() => {
    demoSeedPromise = null;
  });
  return demoSeedPromise;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'semi-board' });
});

app.post('/api/demo/ensure', rateLimit(30, 60_000), async (_req, res) => {
  try {
    await ensureDemoBoard();
    res.json({ ok: true, boardId: DEMO_BOARD_ID });
  } catch (err) {
    console.error('Failed to ensure demo board:', err);
    res.status(500).json({ error: '無法初始化示範討論板，請稍後再試。' });
  }
});

// Create a board (Teacher authenticated)
app.post('/api/boards', requireTeacher, async (req, res) => {
  try {
    const title = cleanStr(req.body?.title, 100);
    if (!title) {
      return res.status(400).json({ error: '請輸入討論板標題。' });
    }
    const description = cleanStr(req.body?.description, 400);
    const layout = VALID_LAYOUTS.has(req.body?.layout) ? req.body.layout : 'shelf';
    const theme = VALID_THEMES.has(req.body?.theme) ? req.body.theme : 'arcade';
    const templateKey =
      typeof req.body?.template === 'string' && BOARD_TEMPLATES[req.body.template]
        ? req.body.template
        : 'group';

    const customCols = sanitizeColumns(req.body?.columns);
    const columns = customCols || BOARD_TEMPLATES[templateKey];

    const now = Date.now();
    const boardId = `sb-${crypto.randomBytes(5).toString('hex')}`;
    const ownerName =
      cleanStr(req.user.name || req.user.email?.split('@')[0] || '老師', 80) || '老師';

    const docData = {
      title,
      description,
      ownerId: req.user.uid,
      ownerName,
      layout,
      theme,
      isPublic: true,
      isLocked: false,
      isDemo: false,
      columns,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection('boards').doc(boardId).set(docData);
    res.status(201).json({ id: boardId, ...docData });
  } catch (err) {
    console.error('Error creating board:', err);
    res.status(500).json({ error: '建立討論板失敗，請稍後再試。' });
  }
});

// Update board settings or columns (Teacher owner only)
app.patch('/api/boards/:boardId', requireTeacher, async (req, res) => {
  try {
    const boardId = cleanStr(req.params.boardId, 80);
    const boardRef = db.collection('boards').doc(boardId);
    const snap = await boardRef.get();
    if (!snap.exists) {
      return res.status(404).json({ error: '找不到這塊討論板。' });
    }
    const board = snap.data();
    if (board.ownerId !== req.user.uid) {
      return res.status(403).json({ error: '只有這塊討論板的建立老師可以修改設定。' });
    }

    const updates = { updatedAt: Date.now() };
    if (typeof req.body?.title === 'string') {
      const t = cleanStr(req.body.title, 100);
      if (!t) return res.status(400).json({ error: '討論板標題不能為空。' });
      updates.title = t;
    }
    if (typeof req.body?.description === 'string') {
      updates.description = cleanStr(req.body.description, 400);
    }
    if (typeof req.body?.layout === 'string' && VALID_LAYOUTS.has(req.body.layout)) {
      updates.layout = req.body.layout;
    }
    if (typeof req.body?.theme === 'string' && VALID_THEMES.has(req.body.theme)) {
      updates.theme = req.body.theme;
    }
    if (typeof req.body?.isLocked === 'boolean') {
      updates.isLocked = req.body.isLocked;
    }
    if (typeof req.body?.isPublic === 'boolean') {
      updates.isPublic = req.body.isPublic;
    }

    let removedColIds = [];
    let fallbackColId = null;
    if (Array.isArray(req.body?.columns)) {
      const sanitized = sanitizeColumns(req.body.columns);
      if (!sanitized) {
        return res.status(400).json({ error: '討論板至少需要保留 1 個欄位。' });
      }
      const nextIds = new Set(sanitized.map((c) => c.id));
      removedColIds = (board.columns || [])
        .map((c) => c.id)
        .filter((id) => !nextIds.has(id));
      fallbackColId = sanitized[0].id;
      updates.columns = sanitized;
    }

    await boardRef.update(updates);

    // Reassign posts from removed columns so no student post is orphaned
    if (removedColIds.length > 0 && fallbackColId) {
      const postsSnap = await boardRef.collection('posts').get();
      const batch = db.batch();
      let moved = 0;
      for (const doc of postsSnap.docs) {
        if (removedColIds.includes(doc.data().columnId)) {
          batch.update(doc.ref, { columnId: fallbackColId, updatedAt: Date.now() });
          moved++;
        }
      }
      if (moved > 0) await batch.commit();
    }

    res.json({ ok: true, ...updates });
  } catch (err) {
    console.error('Error updating board:', err);
    res.status(500).json({ error: '更新討論板失敗。' });
  }
});

// Delete board and all nested posts/comments/secrets (Teacher owner only)
app.delete('/api/boards/:boardId', requireTeacher, async (req, res) => {
  try {
    const boardId = cleanStr(req.params.boardId, 80);
    const boardRef = db.collection('boards').doc(boardId);
    const snap = await boardRef.get();
    if (!snap.exists) {
      return res.status(404).json({ error: '找不到這塊討論板。' });
    }
    const board = snap.data();
    if (board.isDemo || board.ownerId !== req.user.uid) {
      return res.status(403).json({ error: '無權刪除此討論板。' });
    }

    const [postsSnap, commentsSnap, secretsSnap, votesSnap] = await Promise.all([
      boardRef.collection('posts').get(),
      boardRef.collection('comments').get(),
      db.collection('postSecrets').where('boardId', '==', boardId).get(),
      db.collection('reactionVotes').where('boardId', '==', boardId).get(),
    ]);

    const refsToDelete = [
      ...postsSnap.docs.map((d) => d.ref),
      ...commentsSnap.docs.map((d) => d.ref),
      ...secretsSnap.docs.map((d) => d.ref),
      ...votesSnap.docs.map((d) => d.ref),
      boardRef,
    ];

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = db.batch();
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting board:', err);
    res.status(500).json({ error: '刪除討論板失敗。' });
  }
});

// Create post (Student via QR code without login, or Teacher)
app.post('/api/boards/:boardId/posts', rateLimit(20, 60_000), async (req, res) => {
  try {
    const boardId = cleanStr(req.params.boardId, 80);
    const boardRef = db.collection('boards').doc(boardId);
    const boardSnap = await boardRef.get();
    if (!boardSnap.exists) {
      return res.status(404).json({ error: '找不到這塊討論板。' });
    }
    const board = boardSnap.data();
    const teacher = await verifyOptionalTeacher(req);
    const isOwner = Boolean(teacher && teacher.uid === board.ownerId);

    if (!board.isPublic && !isOwner) {
      return res.status(403).json({ error: '這塊討論板目前未公開。' });
    }
    if (board.isLocked && !isOwner) {
      return res.status(423).json({ error: '老師目前已暫停留言，請稍候開放。' });
    }

    const authorName = cleanStr(req.body?.authorName, 60);
    if (!authorName) {
      return res.status(400).json({ error: '請先填寫你的姓名或學號再送出留言。' });
    }

    const title = cleanStr(req.body?.title, 120);
    const body = cleanStr(req.body?.body, 2000);
    const imageDataUrl = validateImageDataUrl(req.body?.imageDataUrl);
    if (imageDataUrl === null) {
      return res.status(400).json({ error: '圖片格式不支援或檔案過大（上限約 300KB）。' });
    }
    if (!title && !body && !imageDataUrl) {
      return res.status(400).json({ error: '請至少輸入標題、內容或上傳一張圖片。' });
    }

    const linkUrl = validateUrl(req.body?.linkUrl);
    if (linkUrl === null) {
      return res.status(400).json({ error: '外部連結必須是有效的 http:// 或 https:// 網址。' });
    }

    const validColIds = new Set((board.columns || []).map((c) => c.id));
    const requestedCol = cleanStr(req.body?.columnId, 80);
    const columnId = validColIds.has(requestedCol)
      ? requestedCol
      : board.columns?.[0]?.id || 'col-main';

    const color = VALID_COLORS.has(req.body?.color) ? req.body.color : 'sky';
    const sticker = VALID_STICKERS.has(req.body?.sticker) ? req.body.sticker : '';
    const coverPreset =
      !imageDataUrl && VALID_COVERS.has(req.body?.coverPreset) ? req.body.coverPreset : '';
    const authorTag = cleanStr(req.body?.authorTag, 40);
    const linkLabel = cleanStr(req.body?.linkLabel, 80);

    const now = Date.now();
    const postRef = boardRef.collection('posts').doc();
    const editToken = crypto.randomBytes(24).toString('hex');

    const postData = {
      boardId,
      columnId,
      title,
      body,
      authorName,
      authorTag,
      color,
      sticker,
      coverPreset,
      imageDataUrl,
      linkUrl,
      linkLabel,
      isPinned: false,
      reactions: { heart: 0, banana: 0, spark: 0, clap: 0 },
      commentCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(postRef, postData);
    batch.set(db.collection('postSecrets').doc(postRef.id), {
      boardId,
      editTokenHash: sha256(editToken),
      createdAt: now,
    });
    batch.update(boardRef, { updatedAt: now });
    await batch.commit();

    res.status(201).json({ id: postRef.id, editToken, post: { id: postRef.id, ...postData } });
  } catch (err) {
    console.error('Error creating post:', err);
    res.status(500).json({ error: '送出留言失敗，請稍後再試。' });
  }
});

// Edit post (Teacher owner OR same student device with valid editToken)
app.patch('/api/boards/:boardId/posts/:postId', rateLimit(30, 60_000), async (req, res) => {
  try {
    const boardId = cleanStr(req.params.boardId, 80);
    const postId = cleanStr(req.params.postId, 80);
    const boardRef = db.collection('boards').doc(boardId);
    const postRef = boardRef.collection('posts').doc(postId);

    const [boardSnap, postSnap, secretSnap] = await Promise.all([
      boardRef.get(),
      postRef.get(),
      db.collection('postSecrets').doc(postId).get(),
    ]);

    if (!boardSnap.exists || !postSnap.exists) {
      return res.status(404).json({ error: '找不到這則留言。' });
    }
    const board = boardSnap.data();
    const teacher = await verifyOptionalTeacher(req);
    const isOwner = Boolean(teacher && teacher.uid === board.ownerId);

    const providedToken = cleanStr(req.headers['x-edit-token'], 128);
    const isStudentAuthor =
      Boolean(providedToken) &&
      secretSnap.exists &&
      secretSnap.data().boardId === boardId &&
      safeEqualHex(sha256(providedToken), secretSnap.data().editTokenHash);

    if (!isOwner && !isStudentAuthor) {
      return res.status(403).json({ error: '只能編輯自己在這支裝置發布的留言。' });
    }
    if (board.isLocked && !isOwner) {
      return res.status(423).json({ error: '老師目前已鎖定討論板，暫時無法編輯。' });
    }

    const updates = { updatedAt: Date.now() };
    if (typeof req.body?.authorName === 'string') {
      const name = cleanStr(req.body.authorName, 60);
      if (!name) return res.status(400).json({ error: '姓名或學號不能為空。' });
      updates.authorName = name;
    }
    if (typeof req.body?.title === 'string') updates.title = cleanStr(req.body.title, 120);
    if (typeof req.body?.body === 'string') updates.body = cleanStr(req.body.body, 2000);
    if (typeof req.body?.authorTag === 'string') {
      updates.authorTag = cleanStr(req.body.authorTag, 40);
    }
    if (typeof req.body?.color === 'string' && VALID_COLORS.has(req.body.color)) {
      updates.color = req.body.color;
    }
    if (typeof req.body?.sticker === 'string' && VALID_STICKERS.has(req.body.sticker)) {
      updates.sticker = req.body.sticker;
    }
    if (typeof req.body?.columnId === 'string') {
      const validColIds = new Set((board.columns || []).map((c) => c.id));
      if (validColIds.has(req.body.columnId)) {
        updates.columnId = req.body.columnId;
      }
    }
    if (req.body?.imageDataUrl !== undefined) {
      const img = validateImageDataUrl(req.body.imageDataUrl);
      if (img === null) {
        return res.status(400).json({ error: '圖片格式不支援或檔案過大。' });
      }
      updates.imageDataUrl = img;
      if (img) updates.coverPreset = '';
    }
    if (
      req.body?.coverPreset !== undefined &&
      !updates.imageDataUrl &&
      VALID_COVERS.has(req.body.coverPreset)
    ) {
      updates.coverPreset = req.body.coverPreset;
    }
    if (req.body?.linkUrl !== undefined) {
      const url = validateUrl(req.body.linkUrl);
      if (url === null) {
        return res.status(400).json({ error: '外部連結必須是有效的 http:// 或 https:// 網址。' });
      }
      updates.linkUrl = url;
    }
    if (typeof req.body?.linkLabel === 'string') {
      updates.linkLabel = cleanStr(req.body.linkLabel, 80);
    }

    await postRef.update(updates);
    res.json({ ok: true, updates });
  } catch (err) {
    console.error('Error updating post:', err);
    res.status(500).json({ error: '更新留言失敗。' });
  }
});

// Pin / unpin post (Teacher owner only)
app.patch('/api/boards/:boardId/posts/:postId/pin', requireTeacher, async (req, res) => {
  try {
    const boardId = cleanStr(req.params.boardId, 80);
    const postId = cleanStr(req.params.postId, 80);
    const boardRef = db.collection('boards').doc(boardId);
    const postRef = boardRef.collection('posts').doc(postId);

    const [boardSnap, postSnap] = await Promise.all([boardRef.get(), postRef.get()]);
    if (!boardSnap.exists || !postSnap.exists) {
      return res.status(404).json({ error: '找不到這則留言。' });
    }
    if (boardSnap.data().ownerId !== req.user.uid) {
      return res.status(403).json({ error: '只有建立這塊討論板的老師可以釘選留言。' });
    }

    const nextPinned =
      typeof req.body?.isPinned === 'boolean' ? req.body.isPinned : !postSnap.data().isPinned;
    await postRef.update({ isPinned: nextPinned, updatedAt: Date.now() });
    res.json({ ok: true, isPinned: nextPinned });
  } catch (err) {
    console.error('Error pinning post:', err);
    res.status(500).json({ error: '切換釘選狀態失敗。' });
  }
});

// Delete post (Teacher owner OR same student device with valid editToken)
app.delete('/api/boards/:boardId/posts/:postId', rateLimit(30, 60_000), async (req, res) => {
  try {
    const boardId = cleanStr(req.params.boardId, 80);
    const postId = cleanStr(req.params.postId, 80);
    const boardRef = db.collection('boards').doc(boardId);
    const postRef = boardRef.collection('posts').doc(postId);
    const secretRef = db.collection('postSecrets').doc(postId);

    const [boardSnap, postSnap, secretSnap] = await Promise.all([
      boardRef.get(),
      postRef.get(),
      secretRef.get(),
    ]);

    if (!boardSnap.exists || !postSnap.exists) {
      return res.status(404).json({ error: '找不到這則留言。' });
    }
    const board = boardSnap.data();
    const teacher = await verifyOptionalTeacher(req);
    const isOwner = Boolean(teacher && teacher.uid === board.ownerId);

    const providedToken = cleanStr(req.headers['x-edit-token'], 128);
    const isStudentAuthor =
      Boolean(providedToken) &&
      secretSnap.exists &&
      secretSnap.data().boardId === boardId &&
      safeEqualHex(sha256(providedToken), secretSnap.data().editTokenHash);

    if (!isOwner && !isStudentAuthor) {
      return res.status(403).json({ error: '無權刪除此留言。' });
    }

    const [commentsSnap, votesSnap] = await Promise.all([
      boardRef.collection('comments').where('postId', '==', postId).get(),
      db.collection('reactionVotes').where('postId', '==', postId).get(),
    ]);

    const batch = db.batch();
    batch.delete(postRef);
    if (secretSnap.exists) batch.delete(secretRef);
    for (const c of commentsSnap.docs) batch.delete(c.ref);
    for (const v of votesSnap.docs) batch.delete(v.ref);
    await batch.commit();

    res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting post:', err);
    res.status(500).json({ error: '刪除留言失敗。' });
  }
});

// Add reply comment under a card
app.post('/api/boards/:boardId/posts/:postId/comments', rateLimit(30, 60_000), async (req, res) => {
  try {
    const boardId = cleanStr(req.params.boardId, 80);
    const postId = cleanStr(req.params.postId, 80);
    const authorName = cleanStr(req.body?.authorName, 60);
    const body = cleanStr(req.body?.body, 600);

    if (!authorName) {
      return res.status(400).json({ error: '請先填寫你的姓名或學號再回覆。' });
    }
    if (!body) {
      return res.status(400).json({ error: '請輸入回覆內容。' });
    }

    const boardRef = db.collection('boards').doc(boardId);
    const postRef = boardRef.collection('posts').doc(postId);
    const boardSnap = await boardRef.get();
    if (!boardSnap.exists) {
      return res.status(404).json({ error: '找不到這塊討論板。' });
    }
    const board = boardSnap.data();
    const teacher = await verifyOptionalTeacher(req);
    const isOwner = Boolean(teacher && teacher.uid === board.ownerId);

    if (!board.isPublic && !isOwner) {
      return res.status(403).json({ error: '這塊討論板目前未公開。' });
    }
    if (board.isLocked && !isOwner) {
      return res.status(423).json({ error: '老師目前已暫停留言與回覆。' });
    }

    const now = Date.now();
    const commentRef = boardRef.collection('comments').doc();
    const commentData = { boardId, postId, authorName, body, createdAt: now };

    await db.runTransaction(async (tx) => {
      const pSnap = await tx.get(postRef);
      if (!pSnap.exists) {
        throw new Error('POST_NOT_FOUND');
      }
      tx.set(commentRef, commentData);
      tx.update(postRef, {
        commentCount: FieldValue.increment(1),
        updatedAt: now,
      });
    });

    res.status(201).json({ id: commentRef.id, ...commentData });
  } catch (err) {
    if (err instanceof Error && err.message === 'POST_NOT_FOUND') {
      return res.status(404).json({ error: '找不到對應的留言卡片。' });
    }
    console.error('Error creating comment:', err);
    res.status(500).json({ error: '送出回覆失敗。' });
  }
});

// Delete a comment (Teacher owner only)
app.delete(
  '/api/boards/:boardId/comments/:commentId',
  requireTeacher,
  async (req, res) => {
    try {
      const boardId = cleanStr(req.params.boardId, 80);
      const commentId = cleanStr(req.params.commentId, 80);
      const boardRef = db.collection('boards').doc(boardId);
      const commentRef = boardRef.collection('comments').doc(commentId);

      const boardSnap = await boardRef.get();
      if (!boardSnap.exists) {
        return res.status(404).json({ error: '找不到討論板。' });
      }
      if (boardSnap.data().ownerId !== req.user.uid) {
        return res.status(403).json({ error: '只有建立討論板的老師可以刪除回覆。' });
      }

      await db.runTransaction(async (tx) => {
        const cSnap = await tx.get(commentRef);
        if (!cSnap.exists) return;
        const { postId } = cSnap.data();
        const postRef = boardRef.collection('posts').doc(postId);
        const pSnap = await tx.get(postRef);
        tx.delete(commentRef);
        if (pSnap.exists) {
          const current = Number(pSnap.data().commentCount || 0);
          tx.update(postRef, { commentCount: Math.max(0, current - 1) });
        }
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Error deleting comment:', err);
      res.status(500).json({ error: '刪除回覆失敗。' });
    }
  }
);

// Toggle reaction (anti-spam deduplicated per deviceId + emoji in Firestore transaction)
app.post(
  '/api/boards/:boardId/posts/:postId/reactions',
  rateLimit(60, 60_000),
  async (req, res) => {
    try {
      const boardId = cleanStr(req.params.boardId, 80);
      const postId = cleanStr(req.params.postId, 80);
      const emoji = cleanStr(req.body?.emoji, 20);
      const deviceId = cleanStr(req.body?.deviceId, 100);

      if (!VALID_EMOJIS.has(emoji)) {
        return res.status(400).json({ error: '不支援的表情反應類型。' });
      }
      if (deviceId.length < 8) {
        return res.status(400).json({ error: '缺少裝置識別碼。' });
      }

      const boardRef = db.collection('boards').doc(boardId);
      const postRef = boardRef.collection('posts').doc(postId);
      const voteId = sha256(`${boardId}:${postId}:${deviceId}:${emoji}`).slice(0, 40);
      const voteRef = db.collection('reactionVotes').doc(voteId);

      const boardSnap = await boardRef.get();
      if (!boardSnap.exists || !boardSnap.data().isPublic) {
        const teacher = await verifyOptionalTeacher(req);
        if (!boardSnap.exists || !teacher || teacher.uid !== boardSnap.data().ownerId) {
          return res.status(404).json({ error: '找不到討論板。' });
        }
      }

      const result = await db.runTransaction(async (tx) => {
        const [pSnap, vSnap] = await Promise.all([tx.get(postRef), tx.get(voteRef)]);
        if (!pSnap.exists) throw new Error('POST_NOT_FOUND');

        const currentReactions = {
          heart: 0,
          banana: 0,
          spark: 0,
          clap: 0,
          ...(pSnap.data().reactions || {}),
        };

        if (vSnap.exists) {
          tx.delete(voteRef);
          const nextCount = Math.max(0, Number(currentReactions[emoji] || 0) - 1);
          tx.update(postRef, { [`reactions.${emoji}`]: nextCount });
          return { active: false, count: nextCount };
        } else {
          tx.set(voteRef, {
            boardId,
            postId,
            emoji,
            createdAt: Date.now(),
          });
          const nextCount = Number(currentReactions[emoji] || 0) + 1;
          tx.update(postRef, { [`reactions.${emoji}`]: nextCount });
          return { active: true, count: nextCount };
        }
      });

      res.json({ ok: true, emoji, ...result });
    } catch (err) {
      if (err instanceof Error && err.message === 'POST_NOT_FOUND') {
        return res.status(404).json({ error: '找不到這則留言。' });
      }
      console.error('Error toggling reaction:', err);
      res.status(500).json({ error: '更新表情反應失敗。' });
    }
  }
);

// Serve built frontend static assets
const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Semi Board listening on http://localhost:${port}`);
});
