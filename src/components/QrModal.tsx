import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Lock, QrCode, Users, X } from 'lucide-react';
import type { Board } from '../types';

interface QrModalProps {
  open: boolean;
  board: Board | null;
  postCount: number;
  onClose: () => void;
}

export const QrModal: React.FC<QrModalProps> = ({
  open,
  board,
  postCount,
  onClose,
}) => {
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const shareUrl = board
    ? `${window.location.origin}/board/${encodeURIComponent(board.id)}`
    : window.location.href;

  useEffect(() => {
    if (!open || !board) return;
    QRCode.toDataURL(shareUrl, {
      width: 420,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [open, board, shareUrl]);

  if (!open || !board) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c1a]/90 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-lg rounded-[32px] border border-amber-300/30 bg-gradient-to-b from-[#171c34] to-[#0f1326] p-7 text-center text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full bg-white/10 p-2 text-slate-300 hover:bg-white/20 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-300/60 shadow-glow">
          <img
            src="/assets/mascot.jpg"
            alt="Semi Board"
            className="h-full w-full object-cover"
          />
        </div>

        <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
          {board.title}
        </h2>
        <p className="mt-1 text-sm text-amber-200/90">
          請用手機相機掃描下方 QR Code，填寫姓名／學號即可即時留言！
        </p>

        {/* Big high-contrast QR code card */}
        <div className="mx-auto mt-5 inline-flex flex-col items-center rounded-3xl bg-white p-5 shadow-2xl">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt="掃描加入 Semi Board 討論板"
              className="h-64 w-64 sm:h-72 sm:w-72"
            />
          ) : (
            <div className="flex h-64 w-64 items-center justify-center text-slate-400">
              <QrCode className="h-16 w-16 animate-pulse" />
            </div>
          )}
          <div className="mt-2 flex items-center gap-2 text-xs font-extrabold text-slate-700">
            <span>🍌 Semi Board 即時課堂互動牆</span>
          </div>
        </div>

        {/* Status pills */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-emerald-300">
            <Users className="h-3.5 w-3.5" />
            目前已有 {postCount} 則留言同步中
          </span>
          {board.isLocked && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-amber-300">
              <Lock className="h-3.5 w-3.5" />
              目前暫停新留言
            </span>
          )}
        </div>

        {/* Share URL + Copy */}
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-950/60 p-2 pl-3.5">
          <span className="flex-1 truncate text-left font-mono text-xs text-slate-300">
            {shareUrl}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-200"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? '已複製網址' : '複製連結'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
