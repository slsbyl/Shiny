import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { BadgeCheck, Pencil, Star, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import SectionTitle from "@/components/brand/SectionTitle";
import { reviewsApi } from "@/api/reviews";
import { useAuth } from "@/context/AuthContext";
import { queryKeys } from "@/hooks/useCatalog";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Review, ReviewInput } from "@/types";

/** Must match the API (fluffy-backend/models/reviewModel.js). */
const REVIEW_TEXT = { min: 10, max: 600 };

const Stars = ({ value, onChange, size = 16 }: { value: number; onChange?: (rating: number) => void; size?: number }) => (
  <div
    className="flex gap-1"
    role={onChange ? "radiogroup" : "img"}
    aria-label={onChange ? "Rating" : `${value} out of 5 stars`}
  >
    {[1, 2, 3, 4, 5].map((star) => {
      const filled = star <= Math.round(value);
      const icon = <Star size={size} strokeWidth={1.4} className={filled ? "fill-rose text-rose" : "text-ink/30"} />;
      return onChange ? (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={star === value}
          aria-label={`${star} star${star === 1 ? "" : "s"}`}
          data-testid={`review-rating-${star}`}
          onClick={() => onChange(star)}
          className="transition-transform hover:scale-110"
        >
          {icon}
        </button>
      ) : (
        <span key={star}>{icon}</span>
      );
    })}
  </div>
);

const ReviewForm = ({
  initial,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: ReviewInput;
  busy: boolean;
  onSubmit: (input: ReviewInput) => void;
  onCancel?: () => void;
}) => {
  const [rating, setRating] = useState(initial?.rating ?? 5);
  const [text, setText] = useState(initial?.text ?? "");
  const length = text.trim().length;
  const tooShort = length < REVIEW_TEXT.min;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!tooShort) onSubmit({ rating, text: text.trim() });
  };

  return (
    <form onSubmit={submit} className="grid gap-4 border border-ink/10 bg-white/70 p-7" data-testid="review-form" noValidate>
      <div>
        <span className="field-label">Your rating</span>
        <div className="flex h-11 items-center">
          <Stars value={rating} onChange={setRating} size={20} />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="review-text">Your review</label>
        <textarea
          id="review-text"
          data-testid="review-text"
          className="field h-28 resize-none py-2.5"
          value={text}
          maxLength={REVIEW_TEXT.max}
          onChange={(e) => setText(e.target.value)}
          aria-describedby="review-text-hint"
          required
        />
        <p id="review-text-hint" className={cn("mt-1.5 font-body text-[0.7rem]", tooShort && length > 0 ? "text-rose" : "text-ink/50")}>
          {tooShort ? `At least ${REVIEW_TEXT.min} characters (${length}/${REVIEW_TEXT.min})` : `${length}/${REVIEW_TEXT.max}`}
        </p>
      </div>
      <div className="flex gap-3">
        <button type="submit" className="btn-outline-shiny" disabled={busy || tooShort} data-testid="review-submit">
          {busy ? "Saving…" : initial ? "Save changes" : "Post review"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="font-display text-[0.75rem] uppercase tracking-[0.2em] text-ink/60 hover:text-ink">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

const ReviewItem = ({ review, mine, onEdit, onDelete }: { review: Review; mine: boolean; onEdit?: () => void; onDelete?: () => void }) => (
  <motion.li
    layout
    initial={{ opacity: 0, y: -8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, height: 0 }}
    className={cn("border-b border-ink/10 pb-4", mine && "border-l-2 border-l-petal-deep pl-4")}
    data-testid="review-item"
  >
    <div className="flex items-center justify-between gap-4">
      <p className="flex items-center gap-2 font-serif text-lg font-semibold text-ink">
        {review.name}
        {mine && <span className="eyebrow text-[0.6rem] tracking-[0.2em] text-ink/50">You</span>}
        {review.verifiedBuyer && (
          <span className="flex items-center gap-1 font-body text-[0.68rem] font-normal text-emerald-700">
            <BadgeCheck size={14} strokeWidth={1.6} /> Verified buyer
          </span>
        )}
      </p>
      <Stars value={review.rating} />
    </div>
    <p className="mt-1 whitespace-pre-line font-serif text-base text-ink/80">{review.text}</p>
    <div className="mt-2 flex items-center gap-4 font-body text-[0.7rem] text-ink/45">
      <span>{formatDate(review.createdAt)}</span>
      {onEdit && (
        <button type="button" onClick={onEdit} className="flex items-center gap-1 hover:text-ink" data-testid="review-edit">
          <Pencil size={12} /> Edit
        </button>
      )}
      {onDelete && (
        <button type="button" onClick={onDelete} className="flex items-center gap-1 hover:text-rose" data-testid="review-delete">
          <Trash2 size={12} /> Delete
        </button>
      )}
    </div>
  </motion.li>
);

/** Reviews for one product, stored by the API. Anyone can read them; signed-in customers can write one each. */
const ProductReviews = ({ productId }: { productId: string }) => {
  const { user, isStaff } = useAuth();
  const location = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);

  const key = queryKeys.reviews(productId);
  const { data, isLoading, isError } = useQuery({ queryKey: key, queryFn: () => reviewsApi.list(productId), staleTime: 30_000 });
  const reviews = data?.reviews ?? [];
  const summary = data?.summary ?? { count: 0, average: 0 };
  const own = user ? reviews.find((review) => review.user === user._id) : undefined;

  // The product's star rating (cards, product page) changes with its reviews too.
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: key }), queryClient.invalidateQueries({ queryKey: queryKeys.products })]);
  const fail = (error: unknown) => toast({ title: "Could not save your review", description: getErrorMessage(error), variant: "destructive" });

  const create = useMutation({
    mutationFn: (input: ReviewInput) => reviewsApi.create(productId, input),
    onSuccess: () => {
      toast({ title: "Thank you for your review" });
      refresh();
    },
    onError: fail,
  });
  const update = useMutation({
    mutationFn: (input: ReviewInput) => reviewsApi.update(own!._id, input),
    onSuccess: () => {
      setEditing(false);
      toast({ title: "Review updated" });
      refresh();
    },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (id: string) => reviewsApi.remove(id),
    onSuccess: () => {
      toast({ title: "Review deleted" });
      refresh();
    },
    onError: fail,
  });

  const confirmDelete = (id: string) => {
    if (window.confirm("Delete this review?")) remove.mutate(id);
  };

  return (
    <section className="mx-auto max-w-[760px] px-5 py-14" aria-labelledby="reviews-title" data-testid="reviews">
      <SectionTitle id="reviews-title" title="Reviews" subtitle="What our shiny girls say" />

      {summary.count > 0 && (
        <div className="mt-6 flex items-center justify-center gap-3" data-testid="review-summary">
          <Stars value={summary.average} size={18} />
          <p className="font-serif text-base text-ink/70">
            <span className="font-semibold text-ink">{summary.average.toFixed(1)}</span> · {summary.count} review{summary.count === 1 ? "" : "s"}
          </p>
        </div>
      )}

      <div className="mt-10">
        {!user ? (
          <p className="text-center font-serif text-base text-ink/70">
            <Link to="/login" state={{ from: location.pathname }} className="text-ink underline decoration-petal-deep underline-offset-4 hover:text-rose" data-testid="review-sign-in">
              Sign in
            </Link>{" "}
            to write a review.
          </p>
        ) : !own ? (
          <ReviewForm busy={create.isPending} onSubmit={(input) => create.mutate(input)} />
        ) : editing ? (
          <ReviewForm
            initial={{ rating: own.rating, text: own.text }}
            busy={update.isPending}
            onSubmit={(input) => update.mutate(input)}
            onCancel={() => setEditing(false)}
          />
        ) : null}
      </div>

      <ul className="mt-8 space-y-4" aria-live="polite">
        <AnimatePresence initial={false}>
          {reviews.map((review) => {
            const mine = review._id === own?._id;
            if (mine && editing) return null;
            return (
              <ReviewItem
                key={review._id}
                review={review}
                mine={mine}
                onEdit={mine ? () => setEditing(true) : undefined}
                onDelete={mine || isStaff ? () => confirmDelete(review._id) : undefined}
              />
            );
          })}
        </AnimatePresence>
      </ul>
      {isLoading && <p className="text-center font-serif text-base text-ink/50">Loading reviews…</p>}
      {isError && <p className="text-center font-serif text-base text-rose">Reviews could not be loaded.</p>}
      {!isLoading && !isError && reviews.length === 0 && (
        <p className="text-center font-serif text-base text-ink/60">Be the first to review this piece.</p>
      )}
    </section>
  );
};

export default ProductReviews;
