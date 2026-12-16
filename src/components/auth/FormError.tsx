import { AnimatePresence, motion } from "framer-motion";

const FormError = ({ message }: { message: string | null }) => (
  <AnimatePresence>
    {message && (
      <motion.p
        role="alert"
        data-testid="form-error"
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0, x: [0, -6, 6, -3, 0] }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        className="border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 font-body text-sm text-destructive"
      >
        {message}
      </motion.p>
    )}
  </AnimatePresence>
);

export default FormError;
