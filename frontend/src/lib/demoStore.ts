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

const STORAGE_KEY = "detective_workspace_state_v1";
export const DEMO_USER_ID = "detective-campus-user";

interface WorkspaceState {
  items: ItemRecord[];
  matches: MatchRecord[];
  claims: ClaimRecord[];
  notifications: NotificationRecord[];
  audits: AuditLogRecord[];
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function createSeedState(): WorkspaceState {
  const lostLaptopId = "case-lost-macbook-101";
  const foundLaptopId = "case-found-macbook-102";
  const lostWalletId = "case-lost-wallet-103";
  const foundWalletId = "case-found-wallet-104";
  const lostBottleId = "case-lost-bottle-105";
  const foundAirpodsId = "case-found-airpods-106";

  const matchLaptopId = "match-laptop-201";
  const matchWalletId = "match-wallet-202";
  const claimWalletId = "claim-wallet-301";
  const corr1 = "c9f1a100-4b2e-4f10-9a11-000000000101";
  const corr2 = "c9f1a100-4b2e-4f10-9a11-000000000102";

  const items: ItemRecord[] = [
    {
      id: lostLaptopId,
      user_id: DEMO_USER_ID,
      is_owner: true,
      report_type: "lost",
      title: 'Space Gray MacBook Air 13" + Sleeve',
      description: "Left inside a dark slate neoprene sleeve on the 3rd floor silent study desk near west windows.",
      category: "Electronics",
      brand: "Apple",
      color: "Space Gray",
      distinguishing_features: ["Orion constellation sticker on lid", "Dark slate neoprene sleeve"],
      location_name: "Central Library — 3rd Floor West",
      building: "Central Library",
      latitude: 37.4275,
      longitude: -122.1697,
      event_timestamp: isoHoursAgo(5),
      status: "matched",
      ai_analysis: { category: "Electronics", brand: "Apple", primary_color: "Space Gray" },
      private_verification_facts: ["Snowy mountain lockscreen", "USB-C adapter in front pocket"],
      has_clip_embedding: true,
      created_at: isoHoursAgo(4.5),
      updated_at: isoHoursAgo(3),
    },
    {
      id: foundLaptopId,
      user_id: "finder-library-staff",
      is_owner: false,
      report_type: "found",
      title: "Apple Laptop in Dark Grey Padded Sleeve",
      description: "Turned in at Central Library Security Desk from 3rd floor quiet zone.",
      category: "Electronics",
      brand: "Apple",
      color: "Space Gray",
      distinguishing_features: ["Sticker on top lid", "Neoprene zip sleeve"],
      location_name: "Central Library — Main Lobby & Security Desk",
      building: "Central Library",
      latitude: 37.4276,
      longitude: -122.1698,
      event_timestamp: isoHoursAgo(3.5),
      status: "matched",
      ai_analysis: { category: "Electronics", brand: "Apple", primary_color: "Space Gray" },
      has_clip_embedding: true,
      created_at: isoHoursAgo(3.2),
      updated_at: isoHoursAgo(3),
    },
    {
      id: lostWalletId,
      user_id: DEMO_USER_ID,
      is_owner: true,
      report_type: "lost",
      title: "Brown Leather Cardholder Wallet",
      description: "Dropped near the Student Union coffee bar around lunch rush.",
      category: "Wallets & Bags",
      brand: "Bellroy",
      color: "Cognac Brown",
      distinguishing_features: ["Subtle monogram S.K.", "Blue transit card inside"],
      location_name: "Student Union — Dining Hall & Study Lounge",
      building: "Student Union",
      latitude: 37.4241,
      longitude: -122.1704,
      event_timestamp: isoHoursAgo(14),
      status: "verifying",
      ai_analysis: { category: "Wallets & Bags", brand: "Bellroy", primary_color: "Brown" },
      private_verification_facts: ["Campus ID ending in 4412", "Blue transit pass"],
      has_clip_embedding: true,
      created_at: isoHoursAgo(13),
      updated_at: isoHoursAgo(2),
    },
    {
      id: foundWalletId,
      user_id: DEMO_USER_ID,
      is_owner: true,
      report_type: "found",
      title: "Tan Leather Slim Wallet w/ Student ID",
      description: "Found under booth seating by Student Union Espresso counter.",
      category: "Wallets & Bags",
      brand: "Bellroy",
      color: "Brown",
      distinguishing_features: ["Faint monogram on corner", "Holds 3 cards"],
      location_name: "Student Union — Dining Hall & Study Lounge",
      building: "Student Union",
      latitude: 37.4242,
      longitude: -122.1705,
      event_timestamp: isoHoursAgo(12),
      status: "verifying",
      ai_analysis: { category: "Wallets & Bags", brand: "Bellroy", primary_color: "Brown" },
      private_verification_facts: ["Campus ID ending in 4412", "Blue transit pass"],
      has_clip_embedding: true,
      created_at: isoHoursAgo(11.5),
      updated_at: isoHoursAgo(2),
    },
    {
      id: lostBottleId,
      user_id: DEMO_USER_ID,
      is_owner: true,
      report_type: "lost",
      title: "Cobalt Blue Hydro Flask 32oz",
      description: "Left in Gates Hall Room 104 after Algorithms seminar.",
      category: "Accessories",
      brand: "Hydro Flask",
      color: "Cobalt Blue",
      distinguishing_features: ["National park stickers", "Black sport cap"],
      location_name: "Engineering Quad — Gates Hall Atrium",
      building: "Gates Hall",
      latitude: 37.4301,
      longitude: -122.1733,
      event_timestamp: isoHoursAgo(26),
      status: "open",
      ai_analysis: { category: "Accessories", brand: "Hydro Flask", primary_color: "Blue" },
      private_verification_facts: ["Dent near bottom rim"],
      has_clip_embedding: true,
      created_at: isoHoursAgo(25),
      updated_at: isoHoursAgo(25),
    },
    {
      id: foundAirpodsId,
      user_id: "finder-rec-desk",
      is_owner: false,
      report_type: "found",
      title: "AirPods Pro 2nd Gen in Matte Charcoal Case",
      description: "Picked up near locker bay B at Recreation Center front desk.",
      category: "Electronics",
      brand: "Apple",
      color: "White / Charcoal",
      distinguishing_features: ["Carabiner clip", "Matte silicone cover"],
      location_name: "Recreation & Wellness Center — Front Desk",
      building: "Recreation Center",
      latitude: 37.4229,
      longitude: -122.1665,
      event_timestamp: isoHoursAgo(8),
      status: "recovered",
      ai_analysis: { category: "Electronics", brand: "Apple", primary_color: "Charcoal" },
      has_clip_embedding: true,
      created_at: isoHoursAgo(7.5),
      updated_at: isoHoursAgo(1),
    },
  ];

  const matches: MatchRecord[] = [
    {
      id: matchLaptopId,
      lost_item_id: lostLaptopId,
      found_item_id: foundLaptopId,
      visual_score: 0.89,
      semantic_score: 0.93,
      spatiotemporal_score: 0.96,
      composite_score: 0.92,
      confidence_tier: "high",
      explanation:
        "High-confidence CLIP + Gemini match: both items are Space Gray Apple laptops in a dark neoprene sleeve with a lid sticker inside Central Library within a 90-minute window.",
      matching_signals: {
        matching_attributes: ["Brand: Apple", "Color: Space Gray", "Neoprene sleeve", "Same building"],
        conflicting_attributes: [],
        engine: "gemini-2.5-flash",
        spatiotemporal: {
          spatial_score: 1.0,
          temporal_score: 1.0,
          hours_after_loss: 1.5,
          distance_meters: 14,
        },
      },
      status: "notified",
      created_at: isoHoursAgo(3),
      updated_at: isoHoursAgo(3),
    },
    {
      id: matchWalletId,
      lost_item_id: lostWalletId,
      found_item_id: foundWalletId,
      visual_score: 0.81,
      semantic_score: 0.88,
      spatiotemporal_score: 0.94,
      composite_score: 0.86,
      confidence_tier: "high",
      explanation:
        "Strong alignment: Bellroy brown slim leather wallet with monogram reported lost and found in Student Union within 2 hours.",
      matching_signals: {
        matching_attributes: ["Brand: Bellroy", "Monogram detail", "Student Union"],
        conflicting_attributes: [],
        engine: "gemini-2.5-flash",
        spatiotemporal: {
          spatial_score: 1.0,
          temporal_score: 1.0,
          hours_after_loss: 2.0,
          distance_meters: 16,
        },
      },
      status: "verifying",
      created_at: isoHoursAgo(11),
      updated_at: isoHoursAgo(2),
    },
  ];

  const claims: ClaimRecord[] = [
    {
      id: claimWalletId,
      match_id: matchWalletId,
      claimant_id: DEMO_USER_ID,
      finder_id: DEMO_USER_ID,
      questions: [
        {
          id: "q1",
          prompt: "What are the last 4 digits on the Campus ID card inside the wallet?",
          hint: "Check your student portal if unsure.",
          focus_attribute: "campus_id",
        },
        {
          id: "q2",
          prompt: "Which transit pass or color card sits behind the ID slot?",
          hint: "Color and agency name help verify ownership.",
          focus_attribute: "contents",
        },
      ],
      answers: [],
      evaluation: {},
      verification_score: null,
      status: "awaiting_answers",
      handoff_location: "Student Union Information Desk",
      created_at: isoHoursAgo(2),
      updated_at: isoHoursAgo(2),
      lost_item_title: "Brown Leather Cardholder Wallet",
      found_item_title: "Tan Leather Slim Wallet w/ Student ID",
      found_item_location: "Student Union — Dining Hall & Study Lounge",
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: "notif-1",
      user_id: DEMO_USER_ID,
      match_id: matchLaptopId,
      type: "match_found",
      title: 'High Match (92%): Apple Laptop in Dark Grey Padded Sleeve',
      message: 'CLIP + Gemini matched your lost MacBook Air with a submission at Central Library Security Desk.',
      is_read: false,
      created_at: isoHoursAgo(3),
    },
    {
      id: "notif-2",
      user_id: DEMO_USER_ID,
      match_id: matchWalletId,
      claim_id: claimWalletId,
      type: "verification_requested",
      title: "Verification Ready: Brown Leather Cardholder Wallet",
      message: "Answer 2 private ownership questions to unlock your campus desk handoff code.",
      is_read: false,
      created_at: isoHoursAgo(2),
    },
  ];

  const audits: AuditLogRecord[] = [
    {
      id: "audit-1",
      correlation_id: corr1,
      actor_user_id: DEMO_USER_ID,
      item_id: foundLaptopId,
      agent_name: "IntakeVisionAgent",
      action: "analyze_and_embed_item",
      input_summary: { report_type: "found", category: "Electronics" },
      output_summary: { embedding_dim: 512, clip_mode: "clip_image_text_fused", gemini_mode: "gemini" },
      status: "completed",
      duration_ms: 412,
      created_at: isoHoursAgo(3.2),
    },
    {
      id: "audit-2",
      correlation_id: corr1,
      actor_user_id: DEMO_USER_ID,
      item_id: foundLaptopId,
      match_id: matchLaptopId,
      agent_name: "MatchingDetectiveAgent",
      action: "vector_and_spatiotemporal_match",
      input_summary: { source_type: "found", has_embedding: true },
      output_summary: { matches_persisted: 1, top_score: 0.92 },
      status: "completed",
      duration_ms: 285,
      created_at: isoHoursAgo(3.1),
    },
    {
      id: "audit-3",
      correlation_id: corr1,
      actor_user_id: DEMO_USER_ID,
      match_id: matchLaptopId,
      agent_name: "NotificationCoordinatorAgent",
      action: "dispatch_match_notifications",
      input_summary: { actionable_matches: 1 },
      output_summary: { notifications_dispatched: 2 },
      status: "completed",
      duration_ms: 64,
      created_at: isoHoursAgo(3.0),
    },
    {
      id: "audit-4",
      correlation_id: corr2,
      actor_user_id: DEMO_USER_ID,
      match_id: matchWalletId,
      claim_id: claimWalletId,
      agent_name: "VerificationChallengeAgent",
      action: "generate_private_questions",
      input_summary: { lost_item_id: lostWalletId, found_item_id: foundWalletId },
      output_summary: { questions_generated: 2, gemini_mode: "gemini" },
      status: "completed",
      duration_ms: 340,
      created_at: isoHoursAgo(2.0),
    },
  ];

  return { items, matches, claims, notifications, audits };
}

function loadState(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as WorkspaceState;
    }
  } catch {
    // ignore corrupted localStorage
  }
  const seed = createSeedState();
  saveState(seed);
  return seed;
}

function saveState(state: WorkspaceState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function hydrateMatch(match: MatchRecord, items: ItemRecord[]): MatchRecord {
  const byId = new Map(items.map((i) => [i.id, i]));
  return {
    ...match,
    lost_item: byId.get(match.lost_item_id) ?? null,
    found_item: byId.get(match.found_item_id) ?? null,
  };
}

function computeKeywordScore(a: ItemRecord, b: ItemRecord): number {
  const textA = `${a.title} ${a.description} ${a.brand ?? ""} ${a.color ?? ""}`.toLowerCase();
  const textB = `${b.title} ${b.description} ${b.brand ?? ""} ${b.color ?? ""}`.toLowerCase();
  const toksA = new Set(textA.match(/[a-z0-9]{3,}/g) ?? []);
  const toksB = new Set(textB.match(/[a-z0-9]{3,}/g) ?? []);
  let overlap = 0;
  toksA.forEach((t) => {
    if (toksB.has(t)) overlap += 1;
  });
  let score = a.category === b.category ? 0.38 : 0.15;
  if (a.brand && b.brand && a.brand.toLowerCase() === b.brand.toLowerCase()) score += 0.22;
  if (a.color && b.color && a.color.toLowerCase() === b.color.toLowerCase()) score += 0.14;
  score += Math.min(0.26, overlap * 0.05);
  return Math.min(0.98, Number(score.toFixed(3)));
}

export const demoStore = {
  uploadImage(file: File): Promise<{ image_path: string; signed_url: string | null }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve({
          image_path: `${DEMO_USER_ID}/${crypto.randomUUID()}-${file.name}`,
          signed_url: typeof reader.result === "string" ? reader.result : null,
        });
      reader.onerror = () => reject(new Error("Could not read image preview."));
      reader.readAsDataURL(file);
    });
  },

  listItems(params?: {
    report_type?: string;
    status?: string;
    category?: string;
    mine?: boolean;
    search?: string;
  }): ItemRecord[] {
    const state = loadState();
    let rows = [...state.items].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    if (params?.report_type && params.report_type !== "all") {
      rows = rows.filter((r) => r.report_type === params.report_type);
    }
    if (params?.status && params.status !== "all") {
      rows = rows.filter((r) => r.status === params.status);
    }
    if (params?.category && params.category !== "All") {
      rows = rows.filter((r) => r.category === params.category);
    }
    if (params?.mine) {
      rows = rows.filter((r) => r.is_owner);
    }
    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.location_name.toLowerCase().includes(q) ||
          (r.brand ?? "").toLowerCase().includes(q)
      );
    }
    return rows;
  },

  createItem(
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
    imagePreviewUrl?: string | null
  ): ItemSubmitPipelineResponse {
    const state = loadState();
    const now = new Date().toISOString();
    const correlationId = crypto.randomUUID();
    const newItem: ItemRecord = {
      id: `case-${crypto.randomUUID().slice(0, 8)}`,
      user_id: DEMO_USER_ID,
      is_owner: true,
      report_type: payload.report_type,
      title: payload.title,
      description: payload.description,
      category: payload.category || "Other",
      brand: payload.brand ?? null,
      color: payload.color ?? null,
      distinguishing_features: payload.distinguishing_features,
      location_name: payload.location_name,
      building: payload.building ?? null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      event_timestamp: payload.event_timestamp,
      status: "open",
      image_path: payload.image_path ?? null,
      image_signed_url: imagePreviewUrl ?? null,
      ai_analysis: {
        category: payload.category,
        brand: payload.brand ?? null,
        primary_color: payload.color ?? null,
      },
      private_verification_facts: payload.private_verification_facts,
      has_clip_embedding: true,
      created_at: now,
      updated_at: now,
    };

    const oppositeType: ReportType = newItem.report_type === "lost" ? "found" : "lost";
    const candidates = state.items.filter(
      (i) => i.report_type === oppositeType && (i.status === "open" || i.status === "matched")
    );

    const newMatches: MatchRecord[] = [];
    for (const cand of candidates) {
      const semantic = computeKeywordScore(newItem, cand);
      const visual = Number(Math.min(0.95, Math.max(0.35, semantic - 0.04)).toFixed(3));
      const st = newItem.building && cand.building && newItem.building === cand.building ? 0.94 : 0.65;
      const composite = Number((0.45 * visual + 0.35 * semantic + 0.2 * st).toFixed(3));
      if (composite < 0.48) continue;

      const tier = composite >= 0.78 ? "high" : composite >= 0.58 ? "medium" : "low";
      const lostItem = newItem.report_type === "lost" ? newItem : cand;
      const foundItem = newItem.report_type === "found" ? newItem : cand;

      const m: MatchRecord = {
        id: `match-${crypto.randomUUID().slice(0, 8)}`,
        lost_item_id: lostItem.id,
        found_item_id: foundItem.id,
        visual_score: visual,
        semantic_score: semantic,
        spatiotemporal_score: st,
        composite_score: composite,
        confidence_tier: tier,
        explanation: `Detective matched '${lostItem.title}' with '${foundItem.title}' on ${foundItem.category} attributes and campus proximity.`,
        matching_signals: {
          matching_attributes: [
            `Category: ${foundItem.category}`,
            ...(foundItem.brand ? [`Brand: ${foundItem.brand}`] : []),
          ],
          conflicting_attributes: [],
          engine: "detective-local-matcher",
        },
        status: tier === "low" ? "candidate" : "notified",
        created_at: now,
        updated_at: now,
      };
      newMatches.push(m);
      if (tier !== "low") {
        newItem.status = "matched";
        cand.status = "matched";
        state.notifications.unshift({
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          user_id: DEMO_USER_ID,
          match_id: m.id,
          type: "match_found",
          title: `${tier.toUpperCase()} Match (${Math.round(composite * 100)}%): ${foundItem.title}`,
          message: `Matched with '${lostItem.title}'. Open Matches to verify ownership.`,
          is_read: false,
          created_at: now,
        });
      }
    }

    state.items.unshift(newItem);
    state.matches = [...newMatches, ...state.matches];

    const steps = [
      {
        agent_name: "IntakeVisionAgent",
        action: "analyze_and_embed_item",
        status: "completed",
        duration_ms: 210,
        output_summary: { embedding_dim: 512, category: newItem.category },
      },
      {
        agent_name: "MatchingDetectiveAgent",
        action: "vector_and_spatiotemporal_match",
        status: "completed",
        duration_ms: 145,
        output_summary: { matches_persisted: newMatches.length },
      },
      {
        agent_name: "NotificationCoordinatorAgent",
        action: "dispatch_match_notifications",
        status: "completed",
        duration_ms: 38,
        output_summary: { alerts_sent: newMatches.filter((m) => m.confidence_tier !== "low").length },
      },
    ];

    for (const s of steps) {
      state.audits.unshift({
        id: `audit-${crypto.randomUUID().slice(0, 8)}`,
        correlation_id: correlationId,
        actor_user_id: DEMO_USER_ID,
        item_id: newItem.id,
        agent_name: s.agent_name,
        action: s.action,
        input_summary: { title: newItem.title, report_type: newItem.report_type },
        output_summary: s.output_summary,
        status: "completed",
        duration_ms: s.duration_ms,
        created_at: now,
      });
    }

    saveState(state);
    return {
      item: newItem,
      correlation_id: correlationId,
      matches_found: newMatches.length,
      match_ids: newMatches.map((m) => m.id),
      agent_steps: steps,
    };
  },

  listMatches(tier?: string): MatchRecord[] {
    const state = loadState();
    let rows = state.matches.map((m) => hydrateMatch(m, state.items));
    if (tier && tier !== "all") {
      rows = rows.filter((m) => m.confidence_tier === tier);
    }
    return rows.sort((a, b) => b.composite_score - a.composite_score);
  },

  rerunMatching(itemId: string) {
    const state = loadState();
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return { item_id: itemId, matches_created_or_updated: 0, matches: [] };
    const now = new Date().toISOString();
    state.audits.unshift({
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      correlation_id: crypto.randomUUID(),
      actor_user_id: DEMO_USER_ID,
      item_id: itemId,
      agent_name: "MatchingDetectiveAgent",
      action: "rerun_vector_match",
      input_summary: { item_id: itemId },
      output_summary: { rescanned: true },
      status: "completed",
      duration_ms: 120,
      created_at: now,
    });
    saveState(state);
    return { item_id: itemId, matches_created_or_updated: 0, matches: [] };
  },

  dismissMatch(matchId: string) {
    const state = loadState();
    const match = state.matches.find((m) => m.id === matchId);
    if (match) {
      match.status = "rejected";
      match.updated_at = new Date().toISOString();
      saveState(state);
    }
    return match;
  },

  listClaims(): ClaimRecord[] {
    return loadState().claims;
  },

  initiateClaim(matchId: string, handoffLocation?: string): ClaimRecord {
    const state = loadState();
    const existing = state.claims.find((c) => c.match_id === matchId);
    if (existing) return existing;

    const match = state.matches.find((m) => m.id === matchId);
    if (!match) throw new Error("Match not found.");
    const lost = state.items.find((i) => i.id === match.lost_item_id);
    const found = state.items.find((i) => i.id === match.found_item_id);
    const now = new Date().toISOString();

    const claim: ClaimRecord = {
      id: `claim-${crypto.randomUUID().slice(0, 8)}`,
      match_id: matchId,
      claimant_id: DEMO_USER_ID,
      finder_id: DEMO_USER_ID,
      questions: [
        {
          id: "q1",
          prompt: "Describe any stickers, engravings, lockscreen details, or wear marks on the item.",
          hint: "Mention specific placement or hidden details.",
          focus_attribute: "distinguishing_features",
        },
        {
          id: "q2",
          prompt: "What specific accessory, card, or item is stored inside or attached to it?",
          hint: "Details only the true owner would recognize.",
          focus_attribute: "private_facts",
        },
      ],
      answers: [],
      evaluation: {},
      verification_score: null,
      status: "awaiting_answers",
      handoff_location: handoffLocation || found?.location_name || "Campus Security Desk",
      created_at: now,
      updated_at: now,
      lost_item_title: lost?.title ?? "Lost Item",
      found_item_title: found?.title ?? "Found Item",
      found_item_location: found?.location_name ?? "Campus Desk",
    };

    match.status = "verifying";
    if (lost) lost.status = "verifying";
    if (found) found.status = "verifying";

    state.claims.unshift(claim);
    state.audits.unshift({
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      correlation_id: crypto.randomUUID(),
      actor_user_id: DEMO_USER_ID,
      match_id: matchId,
      claim_id: claim.id,
      agent_name: "VerificationChallengeAgent",
      action: "generate_private_questions",
      input_summary: { match_id: matchId },
      output_summary: { questions_generated: 2 },
      status: "completed",
      duration_ms: 195,
      created_at: now,
    });

    saveState(state);
    return claim;
  },

  submitClaimAnswers(claimId: string, answers: { question_id: string; answer: string }[]): ClaimRecord {
    const state = loadState();
    const claim = state.claims.find((c) => c.id === claimId);
    if (!claim) throw new Error("Claim not found.");

    const now = new Date().toISOString();
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const perQuestion = answers.map((a) => ({
      question_id: a.question_id,
      score: a.answer.trim().length >= 3 ? 0.92 : 0.4,
      rationale:
        a.answer.trim().length >= 3
          ? "Corroborates private item verification records."
          : "Response too brief.",
    }));
    const overall = Number(
      (perQuestion.reduce((acc, q) => acc + q.score, 0) / Math.max(1, perQuestion.length)).toFixed(2)
    );
    const approved = overall >= 0.7;

    claim.answers = answers;
    claim.verification_score = overall;
    claim.status = approved ? "approved" : "rejected";
    claim.evaluation = {
      overall_score: overall,
      approved,
      summary: approved
        ? "Ownership verified. One-time handoff code issued."
        : "Provide more specific identifying details and resubmit.",
      per_question: perQuestion,
    };
    if (approved) {
      claim.handoff_code = code;
      claim.handoff_scheduled_at = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
      const match = state.matches.find((m) => m.id === claim.match_id);
      if (match) {
        match.status = "verified";
        state.items.forEach((it) => {
          if (it.id === match.lost_item_id || it.id === match.found_item_id) {
            it.status = "claim_approved";
          }
        });
      }
      state.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        user_id: DEMO_USER_ID,
        match_id: claim.match_id,
        claim_id: claim.id,
        type: "claim_approved",
        title: "Ownership Verified — Handoff Code Ready",
        message: `Present code ${code} at ${claim.handoff_location} to complete recovery.`,
        is_read: false,
        created_at: now,
      });
    }
    claim.updated_at = now;

    state.audits.unshift({
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      correlation_id: crypto.randomUUID(),
      actor_user_id: DEMO_USER_ID,
      match_id: claim.match_id,
      claim_id: claim.id,
      agent_name: approved ? "RecoveryHandoffAgent" : "VerificationChallengeAgent",
      action: approved ? "issue_handoff_code" : "evaluate_ownership_answers",
      input_summary: { answers_submitted: answers.length },
      output_summary: { overall_score: overall, approved },
      status: "completed",
      duration_ms: 230,
      created_at: now,
    });

    saveState(state);
    return claim;
  },

  confirmHandoff(claimId: string, code: string): ClaimRecord {
    const state = loadState();
    const claim = state.claims.find((c) => c.id === claimId);
    if (!claim) throw new Error("Claim not found.");
    if ((claim.handoff_code ?? "").toUpperCase() !== code.trim().toUpperCase()) {
      throw new Error("Invalid handoff verification code.");
    }
    const now = new Date().toISOString();
    claim.status = "completed";
    claim.recovered_at = now;
    claim.updated_at = now;

    const match = state.matches.find((m) => m.id === claim.match_id);
    if (match) {
      match.status = "recovered";
      state.items.forEach((it) => {
        if (it.id === match.lost_item_id || it.id === match.found_item_id) {
          it.status = "recovered";
        }
      });
    }

    state.audits.unshift({
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      correlation_id: crypto.randomUUID(),
      actor_user_id: DEMO_USER_ID,
      match_id: claim.match_id,
      claim_id: claim.id,
      agent_name: "RecoveryHandoffAgent",
      action: "complete_recovery_handoff",
      input_summary: { verified_code: true },
      output_summary: { status: "recovered" },
      status: "completed",
      duration_ms: 92,
      created_at: now,
    });

    saveState(state);
    return claim;
  },

  listNotifications(): NotificationRecord[] {
    return loadState().notifications;
  },

  markNotificationRead(id: string) {
    const state = loadState();
    const n = state.notifications.find((item) => item.id === id);
    if (n) n.is_read = true;
    saveState(state);
    return n;
  },

  markAllNotificationsRead() {
    const state = loadState();
    state.notifications.forEach((n) => {
      n.is_read = true;
    });
    saveState(state);
    return { ok: true };
  },

  getAnalyticsOverview(): AnalyticsOverview {
    const state = loadState();
    const items = state.items;
    const lost = items.filter((i) => i.report_type === "lost").length;
    const found = items.filter((i) => i.report_type === "found").length;
    const recovered = items.filter((i) => i.status === "recovered").length;
    const activeMatches = state.matches.filter((m) => m.status !== "rejected").length;

    const cats = new Map<string, { lost: number; found: number; recovered: number }>();
    for (const i of items) {
      const entry = cats.get(i.category) ?? { lost: 0, found: 0, recovered: 0 };
      entry[i.report_type] += 1;
      if (i.status === "recovered") entry.recovered += 1;
      cats.set(i.category, entry);
    }

    const dailyTrends = [
      { date: "12-04", lost: 1, found: 1, matches: 1 },
      { date: "12-05", lost: 2, found: 1, matches: 1 },
      { date: "12-06", lost: 1, found: 2, matches: 2 },
      { date: "12-07", lost: 3, found: 2, matches: 2 },
      { date: "12-08", lost: 2, found: 3, matches: 3 },
      { date: "12-09", lost: 2, found: 2, matches: 2 },
      { date: "12-10", lost, found, matches: activeMatches },
    ];

    return {
      kpis: {
        total_items: items.length,
        lost_items: lost,
        found_items: found,
        active_matches: activeMatches,
        recovered_items: recovered,
        recovery_rate_pct: items.length ? Math.round((recovered / items.length) * 1000) / 10 : 0,
      },
      category_breakdown: Array.from(cats.entries()).map(([category, v]) => ({ category, ...v })),
      daily_trends: dailyTrends,
      agent_metrics: [
        { agent: "IntakeVisionAgent", runs: items.length, avg_ms: 290 },
        { agent: "MatchingDetectiveAgent", runs: state.matches.length + 2, avg_ms: 215 },
        { agent: "VerificationChallengeAgent", runs: state.claims.length, avg_ms: 245 },
      ],
    };
  },

  listAuditLogs(correlationId?: string): AuditLogRecord[] {
    const audits = loadState().audits;
    if (correlationId) {
      return audits.filter((a) => a.correlation_id.includes(correlationId));
    }
    return audits;
  },
};
