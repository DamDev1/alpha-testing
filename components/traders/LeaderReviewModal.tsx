'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare, Star, X } from 'lucide-react';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Excellent',
};

interface LeaderReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  traderName: string;
  rating: number;
  onRatingChange: (value: number) => void;
  comment: string;
  onCommentChange: (value: string) => void;
  isSubmitting?: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function LeaderReviewModal({
  isOpen,
  onClose,
  traderName,
  rating,
  onRatingChange,
  comment,
  onCommentChange,
  isSubmitting = false,
  onSubmit,
}: LeaderReviewModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leader-review-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !isSubmitting && onClose()}
            className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
          />

          {/* Dialog Card */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] text-[#111614] shadow-2xl"
          >
            {/* Forest-Green Hero Header */}
            <div className="relative shrink-0 overflow-hidden bg-[#0B5B37] px-6 pb-5 pt-6 text-white">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-white/8"
              />
              <button
                type="button"
                onClick={() => !isSubmitting && onClose()}
                aria-label="Close modal"
                className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
              >
                <X className="size-4" />
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3 py-1 text-[11px] font-extrabold text-[#111614]">
                <MessageSquare className="size-3" />
                <span>Copier review</span>
              </span>

              <h3
                id="leader-review-modal-title"
                className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white"
              >
                Review {traderName}
              </h3>
              <p className="mt-1 text-xs text-white/80">
                Share how this leader performed on your MT5 account.
              </p>
            </div>

            {/* Warm Cream Body */}
            <form onSubmit={onSubmit} className="space-y-4 overflow-y-auto p-6 text-xs">
              {/* Interactive Star Rating Card */}
              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#111614]">Your rating</span>
                  <span className="rounded-full bg-[#FBF1CC] px-2.5 py-0.5 font-mono-nums text-[11px] font-extrabold text-[#6F5C16]">
                    {rating} / 5 · {RATING_LABELS[rating] || 'Great'}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-1">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= rating;
                    return (
                      <motion.button
                        key={star}
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => onRatingChange(star)}
                        aria-label={`Rate ${star} out of 5`}
                        className={`flex h-11 flex-1 items-center justify-center rounded-2xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#F3D56A] bg-[#FEF9E3]'
                            : 'border-[#EFEAE0] bg-[#FAF7F0] hover:border-[#DDD7C8]'
                        }`}
                      >
                        <Star
                          className={`size-5 ${
                            active
                              ? 'fill-[#F7C948] text-[#F5B700]'
                              : 'text-[#CFC8B8]'
                          }`}
                        />
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Feedback Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="leader-review-comment"
                    className="font-bold text-[#111614]"
                  >
                    Your feedback
                  </label>
                  <span className="font-mono-nums text-[11px] text-[#7A827D]">
                    {comment.length} chars
                  </span>
                </div>
                <textarea
                  id="leader-review-comment"
                  rows={4}
                  required
                  value={comment}
                  onChange={(e) => onCommentChange(e.target.value)}
                  placeholder={`What was your experience copying ${traderName}?`}
                  className="w-full resize-none rounded-2xl border border-[#DDD7C8] bg-white p-3.5 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                />
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-1">
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  disabled={isSubmitting || !comment.trim()}
                  className="h-12 w-full rounded-full bg-[#0B5B37] px-6 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                >
                  {isSubmitting ? 'Posting review...' : 'Submit review'}
                </motion.button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="h-10 w-full rounded-full text-xs font-bold text-[#6B726D] transition-colors hover:bg-[#EFEAE0] hover:text-[#111614] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
