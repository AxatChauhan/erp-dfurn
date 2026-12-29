'use client';

import React, { useEffect, useState } from 'react';
import { Heart, Star, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useShowcase } from './ShowcaseContext';

interface ReviewItem {
  id: string;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedBuyer: boolean;
  createdAt: string;
}

export function ProductReviewsAndWishlist({
  slug,
  productName,
}: {
  slug: string;
  productName: string;
}) {
  const { user } = useShowcase();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [wishlisted, setWishlisted] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/showcase/reviews?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok) {
          setReviews(d.reviews || []);
          setAverageRating(Number(d.averageRating || 0));
        }
      })
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (!user) return;
    fetch('/api/showcase/wishlist')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.items)) {
          setWishlisted(d.items.some((x: any) => x.product?.slug === slug));
        }
      })
      .catch(() => {});
  }, [user, slug]);

  const toggleWishlist = async () => {
    if (!user) {
      toast.error('Sign in with your mobile OTP to save pieces to your wishlist.');
      return;
    }
    const method = wishlisted ? 'DELETE' : 'POST';
    const url = wishlisted
      ? `/api/showcase/wishlist?slug=${encodeURIComponent(slug)}`
      : '/api/showcase/wishlist';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      ...(method === 'POST' ? { body: JSON.stringify({ slug }) } : {}),
    });
    if (res.ok) {
      setWishlisted(!wishlisted);
      toast.success(wishlisted ? 'Removed from wishlist.' : `Saved ${productName} to wishlist.`);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/showcase/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, rating, title, comment }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || 'Could not submit review.');
        return;
      }
      toast.success('Review submitted for moderation. Thank you!');
      setFormOpen(false);
      setTitle('');
      setComment('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="border-t border-[#e6e3dd] bg-[#FAF8F5] px-5 sm:px-8 lg:px-12 py-12">
      <div className="max-w-[1440px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Client Feedback
            </p>
            <h2 className="text-[22px] sm:text-[26px] font-medium tracking-[-0.02em]">
              Reviews ({reviews.length}){averageRating > 0 ? ` · ${averageRating} ★` : ''}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleWishlist}
              className={`h-10 px-4 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                wishlisted
                  ? 'bg-[#000000] text-white border-[#000000]'
                  : 'bg-white text-[#141311] border-[#cfc7b8]'
              }`}
            >
              <Heart className="w-3.5 h-3.5" fill={wishlisted ? 'currentColor' : 'none'} />
              <span>{wishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFormOpen((o) => !o)}
              className="h-10 px-5 rounded-full bg-[#FF7700] text-white text-xs font-semibold cursor-pointer"
            >
              Write a Review
            </button>
          </div>
        </div>

        {formOpen && (
          <form onSubmit={submitReview} className="bg-white border border-[#e6e3dd] p-5 space-y-3 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold">Rating:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1 cursor-pointer"
                  aria-label={`${n} stars`}
                >
                  <Star
                    className="w-4 h-4"
                    fill={n <= rating ? '#FF7700' : 'none'}
                    color={n <= rating ? '#FF7700' : '#9CA3AF'}
                  />
                </button>
              ))}
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline (optional)"
              className="w-full h-10 px-3 border border-[#cfc7b8] text-xs"
            />
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share build quality, upholstery feel, and delivery experience (min 10 chars)..."
              className="w-full p-3 border border-[#cfc7b8] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-9 px-4 rounded-full border border-[#cfc7b8] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-9 px-5 rounded-full bg-[#000000] text-white text-xs font-semibold cursor-pointer"
              >
                Submit Review
              </button>
            </div>
          </form>
        )}

        {reviews.length === 0 ? (
          <p className="text-sm text-[#5a564f]">
            No published reviews yet for {productName}. Verified buyers can leave feedback after delivery.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="bg-white border border-[#e6e3dd] p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#141311]">{rev.reviewerName}</span>
                  <span className="text-[#FF7700] font-bold">{'★'.repeat(rev.rating)}</span>
                </div>
                {rev.isVerifiedBuyer && (
                  <div className="inline-flex items-center gap-1 text-[11px] text-[#27AE60] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verified Buyer</span>
                  </div>
                )}
                {rev.title && <div className="text-sm font-semibold text-[#141311]">{rev.title}</div>}
                <p className="text-xs text-[#4b4842] leading-relaxed">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
