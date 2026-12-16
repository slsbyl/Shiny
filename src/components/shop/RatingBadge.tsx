import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** "★★★★☆ 4.3 (12)" for products that have reviews; nothing for products that have none yet. */
const RatingBadge = ({ rating, count, className, size = 13 }: { rating?: number; count?: number; className?: string; size?: number }) => {
  if (!count || !rating) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} data-testid="rating-badge">
      <span className="flex gap-0.5" role="img" aria-label={`Rated ${rating} out of 5 from ${count} review${count === 1 ? "" : "s"}`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star key={star} size={size} strokeWidth={1.4} className={star <= Math.round(rating) ? "fill-rose text-rose" : "text-ink/25"} aria-hidden />
        ))}
      </span>
      <span className="font-body text-[0.75rem] text-ink/65" aria-hidden>
        {rating.toFixed(1)} ({count})
      </span>
    </span>
  );
};

export default RatingBadge;
