import React from "react";

const STYLES: Record<string, string> = {
  lost: "bg-[#F15B4C]/20 text-[#9B291E] border-[#F15B4C]/35",
  found: "bg-[#CCE86D]/55 text-[#2E4206] border-[#96B830]/40",
  open: "bg-white/65 text-[#3B352E] border-[#1E1C1A]/15",
  matched: "bg-[#FAD25A]/55 text-[#594100] border-[#D1A317]/40",
  verifying: "bg-[#FAD25A]/65 text-[#594100] border-[#D1A317]/50",
  claim_approved: "bg-[#CCE86D]/70 text-[#2E4206] border-[#96B830]/50",
  recovered: "bg-[#CCE86D] text-[#1E1C1A] border-[#8FB329]",
  closed: "bg-[#E2DBD0] text-[#524940] border-[#1E1C1A]/15",
  high: "bg-[#CCE86D] text-[#1E1C1A] border-[#8FB329]",
  medium: "bg-[#FAD25A] text-[#1E1C1A] border-[#D1A317]",
  low: "bg-white/65 text-[#524940] border-[#1E1C1A]/15",
  approved: "bg-[#CCE86D] text-[#1E1C1A] border-[#8FB329]",
  rejected: "bg-[#F15B4C] text-white border-[#D64435]",
  awaiting_answers: "bg-[#FAD25A] text-[#1E1C1A] border-[#D1A317]",
  completed: "bg-[#CCE86D] text-[#1E1C1A] border-[#8FB329]",
  notified: "bg-[#FAD25A]/75 text-[#1E1C1A] border-[#D1A317]",
  verified: "bg-[#CCE86D] text-[#1E1C1A] border-[#8FB329]",
  candidate: "bg-white/65 text-[#524940] border-[#1E1C1A]/15",
};

const LABELS: Record<string, string> = {
  lost: "Lost",
  found: "Found",
  open: "Open",
  matched: "Matched",
  verifying: "Verifying",
  claim_approved: "Approved",
  recovered: "Recovered",
  closed: "Closed",
  high: "High",
  medium: "Medium",
  low: "Low",
  approved: "Verified",
  rejected: "Needs Review",
  awaiting_answers: "Awaiting Q&A",
  completed: "Recovered",
  notified: "Notified",
  verified: "Verified",
  candidate: "Candidate",
};

export const StatusBadge: React.FC<{ value: string; label?: string; onLight?: boolean }> = ({
  value,
  label,
  onLight = false,
}) => {
  const lightFallback = "bg-white/60 text-[#1E1C1A] border-[#1E1C1A]/15";
  const style = onLight ? lightFallback : STYLES[value] ?? "bg-white/65 text-[#1E1C1A] border-[#1E1C1A]/15";
  const text = label ?? LABELS[value] ?? value.replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border backdrop-blur-md ${style}`}
    >
      {text}
    </span>
  );
};
