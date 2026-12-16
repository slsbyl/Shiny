import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const StatCard = ({ label, value, icon, tone, index = 0 }: { label: string; value: string; icon: ReactNode; tone?: string; index?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: index * 0.06, duration: 0.5 }}
    className="panel p-4 md:p-5"
  >
    <div className={cn("mb-3 grid h-10 w-10 place-items-center rounded-full bg-blush text-ink", tone)}>{icon}</div>
    <p className="font-serif text-2xl font-semibold leading-none text-ink">{value}</p>
    <p className="eyebrow mt-2 text-[0.55rem] tracking-[0.2em] text-ink/60">{label}</p>
  </motion.div>
);

export default StatCard;
