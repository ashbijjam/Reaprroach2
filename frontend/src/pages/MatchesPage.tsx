import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Clock, MapPin, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import {
  useDismissMatchMutation,
  useInitiateClaimMutation,
  useMatches,
} from "../hooks/useDetectiveData";
import { ScoreBreakdown } from "../components/ScoreBreakdown";
import { StatusBadge } from "../components/StatusBadge";

export const MatchesPage: React.FC = () => {
  const [tier, setTier] = useState("all");
  const navigate = useNavigate();
  const { data: matches = [], isLoading } = useMatches(tier);
  const initiateClaim = useInitiateClaimMutation();
  const dismissMatch = useDismissMatchMutation();
  const [actionError, setActionError] = useState<string | null>(null);

  const handleStartVerification = async (matchId: string) => {
    setActionError(null);
    try {
      await initiateClaim.mutateAsync({ matchId });
      navigate("/claims");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not start verification.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1E1C1A] tracking-tight">Detective Match Studio</h1>
          <p className="text-xs font-medium text-[#6B6257] mt-1">
            CLIP visual, Gemini semantic, and spatiotemporal evidence comparisons.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "high", "medium", "low"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTier(t)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold capitalize transition ${
                tier === t
                  ? "bg-[#FAD25A] text-[#1E1C1A] border border-white/80 shadow-sm"
                  : "glass-pill text-[#524940] hover:text-[#1E1C1A]"
              }`}
            >
              {t === "all" ? "All Tiers" : t}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-2xl bg-[#F15B4C]/20 backdrop-blur-xl border border-[#F15B4C]/50 text-sm text-[#9B291E] font-semibold">
          {actionError}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="obsidian-panel h-56 animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="obsidian-panel p-12 text-center text-sm text-[#6B6257]">
          No candidate matches yet. Click <span className="text-[#1E1C1A] font-bold">+ Create New Case</span> to report an item.
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((match) => {
            const compositePct = Math.round(match.composite_score * 100);
            const canClaim =
              match.lost_item?.is_owner &&
              match.status !== "rejected" &&
              match.status !== "recovered";

            return (
              <div key={match.id} className="obsidian-panel p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1E1C1A]/10">
                  <div className="flex items-center gap-2.5">
                    <span className="px-4 py-1.5 rounded-full bg-[#CCE86D] text-[#1E1C1A] font-extrabold text-sm tabular-nums border border-white/70">
                      {compositePct}% Match
                    </span>
                    <StatusBadge value={match.confidence_tier} />
                    <StatusBadge value={match.status} />
                  </div>

                  <div className="flex items-center gap-2">
                    {match.status !== "rejected" && match.status !== "recovered" && (
                      <button
                        type="button"
                        onClick={() => dismissMatch.mutate(match.id)}
                        disabled={dismissMatch.isPending}
                        className="px-3.5 py-2 rounded-full glass-pill text-xs font-bold text-[#524940] hover:bg-white/90 inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Dismiss
                      </button>
                    )}
                    {canClaim && (
                      <button
                        type="button"
                        onClick={() => handleStartVerification(match.id)}
                        disabled={initiateClaim.isPending}
                        className="px-4 py-2 rounded-full bg-[#1E1C1A] hover:bg-black text-[#FAD25A] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Verify Ownership
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid lg:grid-cols-3 gap-4">
                  {[
                    { label: "Lost Report", item: match.lost_item, card: "glass-coral" },
                    { label: "Found Item", item: match.found_item, card: "glass-lime" },
                  ].map(({ label, item, card }) => (
                    <div key={label} className={`${card} rounded-[24px] p-4 space-y-2.5`}>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1E1C1A] text-white text-[10px] font-bold uppercase">
                        {label}
                      </span>
                      {item?.image_signed_url && (
                        <img
                          src={item.image_signed_url}
                          alt={item.title}
                          className="w-full h-32 object-cover rounded-2xl border border-white/70"
                        />
                      )}
                      <h3 className="text-base font-extrabold text-[#1E1C1A]">{item?.title ?? "Unknown"}</h3>
                      <p className="text-xs font-medium text-[#1E1C1A]/80 line-clamp-3">{item?.description}</p>
                      {item && (
                        <div className="text-[11px] font-semibold text-[#1E1C1A]/75 pt-2 border-t border-[#1E1C1A]/10 space-y-1">
                          <div className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {item.location_name}
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {new Date(item.event_timestamp).toLocaleString()}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="rounded-[24px] bg-white/65 backdrop-blur-xl border border-white/85 p-4 space-y-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#7A5900]">
                      <Sparkles className="w-4 h-4" />
                      Detective AI Evidence
                    </div>
                    <ScoreBreakdown
                      visual={match.visual_score}
                      semantic={match.semantic_score}
                      spatiotemporal={match.spatiotemporal_score}
                    />
                    <p className="text-xs text-[#3B352E] leading-relaxed bg-[#F3EDE2]/75 p-3 rounded-2xl border border-white/80">
                      {match.explanation}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
