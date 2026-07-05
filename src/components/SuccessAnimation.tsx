import { motion, AnimatePresence } from "framer-motion";
import { Check, Sparkles, PartyPopper, Zap } from "lucide-react";

type AnimationType = "check" | "sparkles" | "party" | "zap";

interface SuccessAnimationProps {
  isVisible: boolean;
  type?: AnimationType;
  message?: string;
  onComplete?: () => void;
}

const icons = {
  check: Check,
  sparkles: Sparkles,
  party: PartyPopper,
  zap: Zap,
};

export function SuccessAnimation({ 
  isVisible, 
  type = "check", 
  message,
  onComplete 
}: SuccessAnimationProps) {
  const Icon = icons[type];

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="flex flex-col items-center gap-3 rounded-2xl bg-background/95 px-8 py-6 shadow-notion-lg border border-border"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.05, type: "spring", stiffness: 400, damping: 18 }}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10"
            >
              <Icon className="h-7 w-7 text-primary" strokeWidth={2.5} />
            </motion.div>

            {message && (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-sm font-medium text-foreground"
              >
                {message}
              </motion.p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
