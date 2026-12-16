import { motion, type HTMLMotionProps } from "framer-motion";

/** Fades and lifts its children into place the first time they scroll into view. */
const Reveal = ({ delay = 0, y = 24, children, ...rest }: HTMLMotionProps<"div"> & { delay?: number; y?: number }) => (
  <motion.div
    initial={{ opacity: 0, y }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-60px" }}
    transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    {...rest}
  >
    {children}
  </motion.div>
);

export default Reveal;
