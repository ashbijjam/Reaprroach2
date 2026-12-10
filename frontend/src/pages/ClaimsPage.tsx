import React, { useState } from "react";
import { CheckCircle2, KeyRound, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { DEMO_USER_ID } from "../lib/demoStore";
import { useAuth } from "../hooks/useAuth";
import {
  useClaims,
  useConfirmHandoffMutation,
  useSubmitAnswersMutation,
} from "../hooks/useDetectiveData";
import { StatusBadge } from "../components/StatusBadge";

export const ClaimsPage: React.FC = () => {
  const { user } = useAuth();
  const activeUserId = user?.id ?? DEMO_USER_ID;
  const { data: claims = [], isLoading } = useClaims();
  const submitAnswers = useSubmitAnswersMutation();
  const confirmHandoff = useConfirmHandoffMutation();

  const [draftAnswers, setDraftAnswers] = useState<Record<string, Record<string, string>>>({});
  const [handoffCodes, setHandoffCodes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const setAnswer = (claimId: string, qId: string, val: string) => {
    setDraftAnswers((prev) => ({
      ...prev,
      [claimId]: { ...(prev[claimId] ?? {}), [qId]: val },
    }));
  };

  const handleSubmitAnswers = async (claimId: string, questionIds: string[]) => {
    setError(null);
    const map = draftAnswers[claimId] ?? {};
    const answers = questionIds.map((id) => ({
      question_id: id,
      answer: (map[id] ?? "").trim(),
    }));
    if (answers.some((a) => !a.answer)) {
      setError("Please answer all private verification questions before submitting.");
      return;
    }
    try {
      await submitAnswers.mutateAsync({ claimId, answers });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit verification answers.");
    }
  };

  const handleConfirmHandoff = async (claimId: string) => {
    setError(null);
    const code = (handoffCodes[claimId] ?? "").trim();
    if (!code) {
      setError("Enter the 6-character handoff code to confirm recovery.");
      return;
    }
    try {
      await confirmHandoff.mutateAsync({ claimId, code });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm handoff.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1E1C1A] tracking-tight">Verify &amp; Recover</h1>
        <p className="text-xs font-medium text-[#6B6257] mt-1">
          Private ownership verification challenges and one-time campus handoff codes.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-[#F15B4C]/20 backdrop-blur-xl border border-[#F15B4C]/50 text-sm text-[#9B291E] font-semibold">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="obsidian-panel h-48 animate-pulse" />
      ) : claims.length === 0 ? (
        <div className="obsidian-panel p-12 text-center text-sm text-[#6B6257]">
          No active verification claims yet. Open Matches and click <span className="text-[#1E1C1A] font-bold">Verify Ownership</span>.
        </div>
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const isClaimant = claim.claimant_id === activeUserId;
            const isFinder = claim.finder_id === activeUserId;
            const canAnswer =
              isClaimant && (claim.status === "awaiting_answers" || claim.status === "rejected");

            return (
              <div key={claim.id} className="obsidian-panel p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1E1C1A]/10">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#A87A00]" />
                      <h2 className="text-base font-extrabold text-[#1E1C1A]">
                        {claim.lost_item_title || "Lost Item"} ↔ {claim.found_item_title || "Found Item"}
                      </h2>
                    </div>
                    <p className="text-xs font-medium text-[#524940] mt-1 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#4B6B12]" />
                      {claim.handoff_location || claim.found_item_location || "Campus Security Desk"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {claim.verification_score != null && (
                      <span className="text-xs font-bold text-[#1E1C1A] px-3 py-1 rounded-full bg-[#CCE86D] tabular-nums">
                        {Math.round(claim.verification_score * 100)}% Verified
                      </span>
                    )}
                    <StatusBadge value={claim.status} />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7A5900]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Private Ownership Challenge Questions
                  </div>

                  {claim.questions.map((q, idx) => {
                    const existingAns = claim.answers.find((a) => a.question_id === q.id)?.answer;
                    const verdict = claim.evaluation?.per_question?.find((v) => v.question_id === q.id);

                    return (
                      <div key={q.id} className="p-4 rounded-[20px] bg-white/65 backdrop-blur-xl border border-white/85 space-y-2">
                        <p className="text-sm font-bold text-[#1E1C1A]">
                          {idx + 1}. {q.prompt}
                        </p>
                        {q.hint && <p className="text-xs text-[#6B6257]">Hint: {q.hint}</p>}

                        {canAnswer ? (
                          <input
                            type="text"
                            value={draftAnswers[claim.id]?.[q.id] ?? existingAns ?? ""}
                            onChange={(e) => setAnswer(claim.id, q.id, e.target.value)}
                            placeholder="Type your private verification answer..."
                            className="w-full px-4 py-2.5 rounded-full border border-[#1E1C1A]/15 bg-white/80 text-sm text-[#1E1C1A] placeholder:text-[#7A7064] focus:outline-none focus:border-[#1E1C1A]"
                          />
                        ) : (
                          <p className="text-xs text-[#1E1C1A] bg-[#F3EDE2]/80 px-3.5 py-2 rounded-xl border border-white/80">
                            <span className="font-bold text-[#7A5900]">Submitted:</span> {existingAns || "Awaiting response"}
                          </p>
                        )}

                        {verdict && (
                          <p className="text-xs text-[#4B6B12] font-bold">
                            AI Assessment ({Math.round(verdict.score * 100)}%): {verdict.rationale}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {canAnswer && (
                    <button
                      type="button"
                      disabled={submitAnswers.isPending}
                      onClick={() =>
                        handleSubmitAnswers(
                          claim.id,
                          claim.questions.map((q) => q.id)
                        )
                      }
                      className="px-6 py-3 rounded-full bg-[#1E1C1A] hover:bg-black text-[#FAD25A] text-xs font-extrabold shadow-sm transition"
                    >
                      {submitAnswers.isPending ? "Evaluating..." : "Submit Verification Answers"}
                    </button>
                  )}
                </div>

                {claim.status === "approved" && (
                  <div className="p-5 rounded-[24px] glass-lime space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 font-extrabold text-sm text-[#1E1C1A]">
                        <KeyRound className="w-5 h-5 text-[#3D5708]" />
                        Ownership Approved — Ready for Safe Handoff
                      </div>
                      {claim.handoff_code && (
                        <div className="px-4 py-1.5 rounded-full bg-[#1E1C1A] text-[#FAD25A] font-mono text-lg font-extrabold tracking-widest">
                          {claim.handoff_code}
                        </div>
                      )}
                    </div>

                    {isFinder && (
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={handoffCodes[claim.id] ?? ""}
                          onChange={(e) =>
                            setHandoffCodes((prev) => ({ ...prev, [claim.id]: e.target.value }))
                          }
                          placeholder="Enter 6-char handoff code"
                          className="px-4 py-2 rounded-full bg-white/85 border border-white text-[#1E1C1A] text-xs font-mono font-bold uppercase focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={confirmHandoff.isPending}
                          onClick={() => handleConfirmHandoff(claim.id)}
                          className="px-5 py-2 rounded-full bg-[#1E1C1A] text-[#CCE86D] text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Confirm Item Handoff
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {claim.status === "completed" && (
                  <div className="p-4 rounded-full bg-[#CCE86D]/55 backdrop-blur-xl border border-white/80 flex items-center gap-2 text-xs font-bold text-[#1E1C1A]">
                    <CheckCircle2 className="w-4 h-4 text-[#3D5708]" />
                    Recovery completed and logged in the multi-agent audit trail.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
