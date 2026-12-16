import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Paw from "@/components/brand/Paw";

const NotFound = () => (
  <section className="leopard-paper grid min-h-[60vh] place-items-center px-6 py-20 text-center">
    <div>
      <div className="flex justify-center gap-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.span key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.25 }}>
            <Paw className="h-7 w-7 text-petal" />
          </motion.span>
        ))}
      </div>
      <h1 className="mt-6 font-display text-[clamp(3rem,8vw,5.5rem)] leading-none text-ink">404</h1>
      <p className="eyebrow mt-4 text-[0.72rem] tracking-[0.36em] text-ink/80">This page wandered off</p>
      <Link to="/" className="btn-shiny mt-9">
        Back home
      </Link>
    </div>
  </section>
);

export default NotFound;
