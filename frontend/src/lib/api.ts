import { demoStore } from "./demoStore";
import { supabase } from "./supabase";
import type {
  AnalyticsOverview,
  AuditLogRecord,
  ClaimRecord,
  ItemRecord,
  ItemSubmitPipelineResponse,
  MatchRecord,
  NotificationRecord,
  ReportType,
} from "../types";

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "").replace(/\/$/, "");

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function isBackendSessionActive(): Promise<boolean> {
  const isLocalDev =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  if (!API_BASE && !isLocalDev) {
    return false;
  }
  const token = await getAccessToken();
  return Boolean(token);
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("No active Supabase JWT session.");
  }
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const payload = await res.json();
      message = payload.detail || payload.message || message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export async function fetchHealthStatus() {
  const res = await fetch(`${API_BASE}/api/health`);
  return res.json();
}

export async function uploadItemImage(
  file: File
): Promise<{ image_path: string; signed_url: string | null }> {
  if (!(await isBackendSessionActive())) {
    return demoStore.uploadImage(file);
  }
  const form = new FormData();
  form.append("file", file);
  return apiFetch("/api/items/upload", { method: "POST", body: form });
}

export async function createItemReport(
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
  },
  localPreviewUrl?: string | null
): Promise<ItemSubmitPipelineResponse> {
  if (!(await isBackendSessionActive())) {
    return demoStore.createItem(payload, localPreviewUrl);
  }
  return apiFetch("/api/items", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchItems(params?: {
  report_type?: string;
  status?: string;
  category?: string;
  mine?: boolean;
  search?: string;
}): Promise<ItemRecord[]> {
  if (!(await isBackendSessionActive())) {
    return demoStore.listItems(params);
  }
  const qs = new URLSearchParams();
  if (params?.report_type && params.report_type !== "all") qs.set("report_type", params.report_type);
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.category && params.category !== "All") qs.set("category", params.category);
  if (params?.mine) qs.set("mine", "true");
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString();
  return apiFetch(`/api/items${query ? `?${query}` : ""}`);
}

export async function fetchMatches(tier?: string): Promise<MatchRecord[]> {
  if (!(await isBackendSessionActive())) {
    return demoStore.listMatches(tier);
  }
  const qs = tier && tier !== "all" ? `?tier=${encodeURIComponent(tier)}` : "";
  return apiFetch(`/api/matches${qs}`);
}

export async function rerunMatching(itemId: string) {
  if (!(await isBackendSessionActive())) {
    return demoStore.rerunMatching(itemId);
  }
  return apiFetch(`/api/matches/run/${itemId}`, { method: "POST" });
}

export async function dismissMatch(matchId: string) {
  if (!(await isBackendSessionActive())) {
    return demoStore.dismissMatch(matchId);
  }
  return apiFetch(`/api/matches/${matchId}/dismiss`, { method: "POST" });
}

export async function fetchClaims(): Promise<ClaimRecord[]> {
  if (!(await isBackendSessionActive())) {
    return demoStore.listClaims();
  }
  return apiFetch("/api/claims");
}

export async function initiateClaim(matchId: string, handoffLocation?: string): Promise<ClaimRecord> {
  if (!(await isBackendSessionActive())) {
    return demoStore.initiateClaim(matchId, handoffLocation);
  }
  return apiFetch("/api/claims", {
    method: "POST",
    body: JSON.stringify({ match_id: matchId, handoff_location: handoffLocation }),
  });
}

export async function submitClaimAnswers(
  claimId: string,
  answers: { question_id: string; answer: string }[]
): Promise<ClaimRecord> {
  if (!(await isBackendSessionActive())) {
    return demoStore.submitClaimAnswers(claimId, answers);
  }
  return apiFetch(`/api/claims/${claimId}/answer`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });
}

export async function confirmClaimHandoff(claimId: string, handoffCode: string): Promise<ClaimRecord> {
  if (!(await isBackendSessionActive())) {
    return demoStore.confirmHandoff(claimId, handoffCode);
  }
  return apiFetch(`/api/claims/${claimId}/confirm-handoff`, {
    method: "POST",
    body: JSON.stringify({ handoff_code: handoffCode }),
  });
}

export async function fetchNotifications(): Promise<NotificationRecord[]> {
  if (!(await isBackendSessionActive())) {
    return demoStore.listNotifications();
  }
  return apiFetch("/api/notifications");
}

export async function markNotificationRead(id: string) {
  if (!(await isBackendSessionActive())) {
    return demoStore.markNotificationRead(id);
  }
  return apiFetch(`/api/notifications/${id}/read`, { method: "POST" });
}

export async function markAllNotificationsRead() {
  if (!(await isBackendSessionActive())) {
    return demoStore.markAllNotificationsRead();
  }
  return apiFetch("/api/notifications/read-all", { method: "POST" });
}

export async function fetchAnalyticsOverview(): Promise<AnalyticsOverview> {
  if (!(await isBackendSessionActive())) {
    return demoStore.getAnalyticsOverview();
  }
  return apiFetch("/api/analytics/overview");
}

export async function fetchAuditLogs(correlationId?: string): Promise<AuditLogRecord[]> {
  if (!(await isBackendSessionActive())) {
    return demoStore.listAuditLogs(correlationId);
  }
  const qs = correlationId ? `?correlation_id=${encodeURIComponent(correlationId)}` : "";
  return apiFetch(`/api/audit${qs}`);
}
