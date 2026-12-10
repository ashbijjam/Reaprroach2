export type ReportType = "lost" | "found";
export type ItemStatus =
  | "open"
  | "matched"
  | "verifying"
  | "claim_approved"
  | "recovered"
  | "closed";

export type ConfidenceTier = "high" | "medium" | "low";
export type MatchStatus =
  | "candidate"
  | "notified"
  | "verifying"
  | "verified"
  | "rejected"
  | "recovered";

export type ClaimStatus =
  | "pending_questions"
  | "awaiting_answers"
  | "under_review"
  | "approved"
  | "rejected"
  | "completed";

export interface ItemRecord {
  id: string;
  user_id: string;
  is_owner: boolean;
  report_type: ReportType;
  title: string;
  description: string;
  category: string;
  brand?: string | null;
  color?: string | null;
  distinguishing_features: string[];
  location_name: string;
  building?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  event_timestamp: string;
  status: ItemStatus;
  image_path?: string | null;
  image_signed_url?: string | null;
  ai_analysis: Record<string, unknown>;
  private_verification_facts?: string[] | null;
  has_clip_embedding: boolean;
  created_at: string;
  updated_at: string;
}

export interface PipelineStep {
  agent_name: string;
  action: string;
  status: string;
  duration_ms: number;
  output_summary: Record<string, unknown>;
  audit_id?: string | null;
}

export interface ItemSubmitPipelineResponse {
  item: ItemRecord;
  correlation_id: string;
  matches_found: number;
  match_ids: string[];
  agent_steps: PipelineStep[];
}

export interface MatchRecord {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  visual_score: number;
  semantic_score: number;
  spatiotemporal_score: number;
  composite_score: number;
  confidence_tier: ConfidenceTier;
  explanation: string;
  matching_signals: {
    matching_attributes?: string[];
    conflicting_attributes?: string[];
    engine?: string;
    spatiotemporal?: {
      spatial_score?: number;
      temporal_score?: number;
      hours_after_loss?: number | null;
      distance_meters?: number | null;
    };
  };
  status: MatchStatus;
  created_at: string;
  updated_at: string;
  lost_item?: ItemRecord | null;
  found_item?: ItemRecord | null;
}

export interface ChallengeQuestion {
  id: string;
  prompt: string;
  hint?: string | null;
  focus_attribute: string;
}

export interface ClaimRecord {
  id: string;
  match_id: string;
  claimant_id: string;
  finder_id: string;
  questions: ChallengeQuestion[];
  answers: { question_id: string; answer: string }[];
  evaluation: {
    overall_score?: number;
    approved?: boolean;
    summary?: string;
    per_question?: { question_id: string; score: number; rationale: string }[];
    engine?: string;
  };
  verification_score?: number | null;
  status: ClaimStatus;
  handoff_code?: string | null;
  handoff_location?: string | null;
  handoff_scheduled_at?: string | null;
  recovered_at?: string | null;
  created_at: string;
  updated_at: string;
  lost_item_title?: string | null;
  found_item_title?: string | null;
  found_item_location?: string | null;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  match_id?: string | null;
  claim_id?: string | null;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  correlation_id: string;
  actor_user_id?: string | null;
  item_id?: string | null;
  match_id?: string | null;
  claim_id?: string | null;
  agent_name: string;
  action: string;
  input_summary: Record<string, unknown>;
  output_summary: Record<string, unknown>;
  status: "started" | "completed" | "failed";
  duration_ms?: number | null;
  created_at: string;
}

export interface AnalyticsOverview {
  kpis: {
    total_items: number;
    lost_items: number;
    found_items: number;
    active_matches: number;
    recovered_items: number;
    recovery_rate_pct: number;
  };
  category_breakdown: { category: string; lost: number; found: number; recovered: number }[];
  daily_trends: { date: string; lost: number; found: number; matches: number }[];
  agent_metrics: { agent: string; runs: number; avg_ms: number }[];
}
