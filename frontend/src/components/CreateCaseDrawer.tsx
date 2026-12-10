import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CreateCaseFormCard } from "./CreateCaseFormCard";

interface CreateCaseDrawerProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (matchesFound: number) => void;
}

export const CreateCaseDrawer: React.FC<CreateCaseDrawerProps> = ({
  open,
  onClose,
  onCreated,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-md"
          />

          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-xl max-h-[92vh] overflow-y-auto"
          >
            <CreateCaseFormCard
              onClose={onClose}
              onCreated={(n) => {
                onCreated?.(n);
                onClose();
              }}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
