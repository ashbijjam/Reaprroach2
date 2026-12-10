import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  confirmClaimHandoff,
  createItemReport,
  dismissMatch,
  fetchAnalyticsOverview,
  fetchAuditLogs,
  fetchClaims,
  fetchItems,
  fetchMatches,
  fetchNotifications,
  initiateClaim,
  markAllNotificationsRead,
  markNotificationRead,
  rerunMatching,
  submitClaimAnswers,
} from "../lib/api";
import type { ReportType } from "../types";

export function useItems(filters?: {
  report_type?: string;
  status?: string;
  category?: string;
  mine?: boolean;
  search?: string;
}) {
  return useQuery({
    queryKey: ["items", filters],
    queryFn: () => fetchItems(filters),
  });
}

export function useMatches(tier?: string) {
  return useQuery({
    queryKey: ["matches", tier],
    queryFn: () => fetchMatches(tier),
  });
}

export function useClaims() {
  return useQuery({
    queryKey: ["claims"],
    queryFn: fetchClaims,
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    refetchInterval: 20_000,
  });
}

export function useAnalytics() {
  return useQuery({
    queryKey: ["analytics"],
    queryFn: fetchAnalyticsOverview,
  });
}

export function useAuditLogs(correlationId?: string) {
  return useQuery({
    queryKey: ["audit", correlationId],
    queryFn: () => fetchAuditLogs(correlationId),
  });
}

export function useSubmitReportMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      payload,
      localPreviewUrl,
    }: {
      payload: {
        report_type: ReportType;
        title: string;
        description: string;
        category: string;
        brand?: string;
        color?: string;
        distinguishing_features: string[];
        location_name: string;
        building?: string;
        latitude?: number;
        longitude?: number;
        event_timestamp: string;
        image_path?: string;
        private_verification_facts: string[];
      };
      localPreviewUrl?: string | null;
    }) => createItemReport(payload, localPreviewUrl),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["items"] });
      qc.invalidateQueries({ queryKey: ["matches"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useRerunMatchMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rerunMatching,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["matches"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useDismissMatchMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: dismissMatch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["matches"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useInitiateClaimMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ matchId, handoffLocation }: { matchId: string; handoffLocation?: string }) =>
      initiateClaim(matchId, handoffLocation),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["claims"] });
      qc.invalidateQueries({ queryKey: ["matches"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useSubmitAnswersMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      claimId,
      answers,
    }: {
      claimId: string;
      answers: { question_id: string; answer: string }[];
    }) => submitClaimAnswers(claimId, answers),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["claims"] });
      qc.invalidateQueries({ queryKey: ["matches"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useConfirmHandoffMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ claimId, code }: { claimId: string; code: string }) =>
      confirmClaimHandoff(claimId, code),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["claims"] });
      qc.invalidateQueries({ queryKey: ["matches"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useNotificationActions() {
  const qc = useQueryClient();
  const markRead = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  return { markRead, markAll };
}
