import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * The hand-drawn heart from the hero mockup: one continuous pen stroke that starts in the
 * centre dip, rises into the taller right lobe, runs down to a point that leans left, then
 * climbs the smaller left lobe and curls back into the dip.
 *
 * It draws itself in, then beats softly forever. The beat is a CSS animation
 * (Tailwind `animate-heart-beat`) and is switched off for reduced-motion users by index.css.
 */
const HEART_PATH =
  "M17 29.5C17.4 21 21 8 28.6 4.2c4.6-2.3 7.6 1.4 7 7.4-1 10.6-7.8 28.6-14.4 45.6" +
  "C17.4 51 10 43.4 6.6 35.4 3.6 28.4 3.4 20.6 7.4 16.6c4-3.8 8.8-1.2 9.6 4.6.4 2.8.3 5.6 0 8.3";

/** Sized in em: set the font size on `className` to scale it. */
const HeartDoodle = ({ className, delay = 0 }: { className?: string; delay?: number }) => (
  // Outer span takes the caller's placement/tilt; the inner one beats (both use `transform`).
  <span className={cn("inline-block", className)} aria-hidden>
    <span className="block origin-center animate-heart-beat" style={{ animationDelay: `${delay + 1.6}s` } as CSSProperties}>
      <svg viewBox="0 0 42 62" className="block h-[4.4em] w-[3em] text-[#d2adb9]" fill="none">
        <motion.path
          d={HEART_PATH}
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.6, delay, ease: "easeInOut" }}
        />
      </svg>
    </span>
  </span>
);

export default HeartDoodle;
