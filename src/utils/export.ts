import type { Board, Comment, Post } from '../types';

function formatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(ms);
  }
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBoardToMarkdown(
  board: Board,
  posts: Post[],
  comments: Comment[]
) {
  const colMap = new Map(board.columns.map((c) => [c.id, c.title]));
  const commentsByPost = new Map<string, Comment[]>();
  for (const c of comments) {
    const list = commentsByPost.get(c.postId) || [];
    list.push(c);
    commentsByPost.set(c.postId, list);
  }

  const lines: string[] = [
    `# ${board.title}`,
    '',
    board.description ? `> ${board.description}` : '',
    `- 建立者：${board.ownerName}`,
    `- 匯出時間：${formatTime(Date.now())}`,
    `- 總留言數：${posts.length}`,
    '',
  ];

  for (const col of board.columns) {
    const colPosts = posts.filter((p) => p.columnId === col.id);
    lines.push(`## ${col.title} (${colPosts.length})`);
    lines.push('');
    if (colPosts.length === 0) {
      lines.push('_此欄位尚無留言_');
      lines.push('');
      continue;
    }
    for (const p of colPosts) {
      lines.push(
        `### ${p.isPinned ? '📌 ' : ''}${p.title || '(無標題)'} — ${p.authorName}${
          p.authorTag ? ` [${p.authorTag}]` : ''
        }`
      );
      if (p.body) lines.push(p.body);
      if (p.linkUrl) lines.push(`- 參考連結：[${p.linkLabel || p.linkUrl}](${p.linkUrl})`);
      lines.push(
        `- 反應：❤️ ${p.reactions?.heart || 0} / 🍌 ${p.reactions?.banana || 0} / ✨ ${
          p.reactions?.spark || 0
        } / 👏 ${p.reactions?.clap || 0} · ${formatTime(p.createdAt)}`
      );
      const replies = (commentsByPost.get(p.id) || []).sort(
        (a, b) => a.createdAt - b.createdAt
      );
      if (replies.length > 0) {
        lines.push('- 回覆：');
        for (const r of replies) {
          lines.push(`  - **${r.authorName}**：${r.body}`);
        }
      }
      lines.push('');
    }
  }

  // Fallback for posts whose columnId isn't in board.columns
  const orphanPosts = posts.filter((p) => !colMap.has(p.columnId));
  if (orphanPosts.length > 0) {
    lines.push('## 其他留言');
    for (const p of orphanPosts) {
      lines.push(`- **${p.authorName}**：${p.title} ${p.body}`);
    }
  }

  const safeName = board.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'semi-board';
  downloadBlob(lines.join('\n'), `${safeName}_討論紀錄.md`, 'text/markdown;charset=utf-8');
}

function csvCell(val: string | number | boolean): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function exportBoardToCsv(board: Board, posts: Post[], comments: Comment[]) {
  const colMap = new Map(board.columns.map((c) => [c.id, c.title]));
  const commentsByPost = new Map<string, Comment[]>();
  for (const c of comments) {
    const list = commentsByPost.get(c.postId) || [];
    list.push(c);
    commentsByPost.set(c.postId, list);
  }

  const header = [
    '欄位',
    '釘選',
    '姓名／學號',
    '標籤',
    '標題',
    '內文',
    '連結',
    '愛心',
    'Nano Banana',
    '靈感',
    '鼓掌',
    '回覆內容',
    '時間',
  ];

  const rows = posts.map((p) => {
    const replies = (commentsByPost.get(p.id) || [])
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((r) => `${r.authorName}: ${r.body}`)
      .join(' | ');
    return [
      colMap.get(p.columnId) || p.columnId,
      p.isPinned ? '是' : '否',
      p.authorName,
      p.authorTag || '',
      p.title || '',
      p.body || '',
      p.linkUrl || '',
      p.reactions?.heart || 0,
      p.reactions?.banana || 0,
      p.reactions?.spark || 0,
      p.reactions?.clap || 0,
      replies,
      formatTime(p.createdAt),
    ]
      .map(csvCell)
      .join(',');
  });

  const bom = '\uFEFF';
  const safeName = board.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'semi-board';
  downloadBlob(
    bom + [header.map(csvCell).join(','), ...rows].join('\n'),
    `${safeName}_討論紀錄.csv`,
    'text/csv;charset=utf-8'
  );
}
