import React from "react";
import { motion } from "framer-motion";

interface ScoreBreakdownProps {
  visual: number;
  semantic: number;
  spatiotemporal: number;
}

export const ScoreBreakdown: React.FC<ScoreBreakdownProps> = ({
  visual,
  semantic,
  spatiotemporal,
}) => {
  const rows = [
    { label: "Visual (CLIP ViT-B-32)", value: visual, color: "bg-[#7FA81C]" },
    { label: "Semantic (Gemini AI)", value: semantic, color: "bg-[#D4A017]" },
    { label: "Location & Time", value: spatiotemporal, color: "bg-[#E24A3B]" },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const pct = Math.max(0, Math.min(100, Math.round(row.value * 100)));
        return (
          <div key={row.label}>
            <div className="flex justify-between text-xs font-semibold text-[#5C5349] mb-1.5">
              <span>{row.label}</span>
              <span className="tabular-nums font-bold text-[#1E1C1A]">{pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#1E1C1A]/10 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className={`h-full rounded-full ${row.color}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
