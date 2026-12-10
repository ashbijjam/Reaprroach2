-- ============================================================================
-- Migration 001: Core Schema, pgvector, Indexes, and Row-Level Security (RLS)
-- Project: The Lost & Found Detective
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ----------------------------------------------------------------------------
-- 1. Profiles (extends auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  campus_id text,
  department text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'staff', 'admin')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. Lost & Found Items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_type text NOT NULL CHECK (report_type IN ('lost', 'found')),
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL DEFAULT 'Other',
  brand text,
  color text,
  distinguishing_features text[] NOT NULL DEFAULT '{}',
  location_name text NOT NULL,
  building text,
  latitude double precision,
  longitude double precision,
  event_timestamp timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'matched', 'verifying', 'claim_approved', 'recovered', 'closed')),
  image_path text,
  ai_analysis jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Hidden facts used by VerificationChallengeAgent; column SELECT is revoked from anon/authenticated
  private_verification_facts jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- 512-dimensional CLIP ViT-B-32 normalized embedding
  clip_embedding vector(512),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. AI Candidate Matches
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  found_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  visual_score double precision NOT NULL DEFAULT 0,
  semantic_score double precision NOT NULL DEFAULT 0,
  spatiotemporal_score double precision NOT NULL DEFAULT 0,
  composite_score double precision NOT NULL DEFAULT 0,
  confidence_tier text NOT NULL DEFAULT 'low' CHECK (confidence_tier IN ('high', 'medium', 'low')),
  explanation text NOT NULL DEFAULT '',
  matching_signals jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'candidate'
    CHECK (status IN ('candidate', 'notified', 'verifying', 'verified', 'rejected', 'recovered')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_match_pair UNIQUE (lost_item_id, found_item_id),
  CONSTRAINT chk_distinct_items CHECK (lost_item_id <> found_item_id)
);

-- ----------------------------------------------------------------------------
-- 4. Ownership Verification Claims & Recovery Handoff
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.verification_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  finder_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  evaluation jsonb NOT NULL DEFAULT '{}'::jsonb,
  verification_score double precision,
  status text NOT NULL DEFAULT 'awaiting_answers'
    CHECK (status IN ('pending_questions', 'awaiting_answers', 'under_review', 'approved', 'rejected', 'completed')),
  handoff_code text,
  handoff_location text,
  handoff_scheduled_at timestamptz,
  recovered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. User Notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  match_id uuid REFERENCES public.matches(id) ON DELETE CASCADE,
  claim_id uuid REFERENCES public.verification_claims(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. Auditable Multi-Agent Workflow Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agent_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_id uuid NOT NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE,
  match_id uuid REFERENCES public.matches(id) ON DELETE CASCADE,
  claim_id uuid REFERENCES public.verification_claims(id) ON DELETE CASCADE,
  agent_name text NOT NULL,
  action text NOT NULL,
  input_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('started', 'completed', 'failed')),
  duration_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. Indexes (including pgvector HNSW for 512-d CLIP embeddings)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_items_user_id ON public.items(user_id);
CREATE INDEX IF NOT EXISTS idx_items_type_status ON public.items(report_type, status);
CREATE INDEX IF NOT EXISTS idx_items_category ON public.items(category);
CREATE INDEX IF NOT EXISTS idx_items_event_ts ON public.items(event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_items_clip_hnsw
  ON public.items USING hnsw (clip_embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_matches_lost_item ON public.matches(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_found_item ON public.matches(found_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_score ON public.matches(composite_score DESC);
CREATE INDEX IF NOT EXISTS idx_matches_status ON public.matches(status);

CREATE INDEX IF NOT EXISTS idx_claims_match_id ON public.verification_claims(match_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant ON public.verification_claims(claimant_id);
CREATE INDEX IF NOT EXISTS idx_claims_finder ON public.verification_claims(finder_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_correlation ON public.agent_audit_logs(correlation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_item ON public.agent_audit_logs(item_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. Triggers & Helper Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_items_updated_at ON public.items;
CREATE TRIGGER trg_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_matches_updated_at ON public.matches;
CREATE TRIGGER trg_matches_updated_at
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_claims_updated_at ON public.verification_claims;
CREATE TRIGGER trg_claims_updated_at
  BEFORE UPDATE ON public.verification_claims
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role IN ('staff', 'admin')
  );
$$;

-- Vector similarity search RPC (called by FastAPI MatchingDetectiveAgent)
CREATE OR REPLACE FUNCTION public.match_items_by_clip(
  query_embedding vector(512),
  target_report_type text,
  match_limit int DEFAULT 15,
  min_similarity float DEFAULT 0.15
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  report_type text,
  title text,
  description text,
  category text,
  brand text,
  color text,
  distinguishing_features text[],
  location_name text,
  building text,
  latitude double precision,
  longitude double precision,
  event_timestamp timestamptz,
  status text,
  image_path text,
  ai_analysis jsonb,
  similarity float
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id,
    i.user_id,
    i.report_type,
    i.title,
    i.description,
    i.category,
    i.brand,
    i.color,
    i.distinguishing_features,
    i.location_name,
    i.building,
    i.latitude,
    i.longitude,
    i.event_timestamp,
    i.status,
    i.image_path,
    i.ai_analysis,
    (1 - (i.clip_embedding <=> query_embedding))::float AS similarity
  FROM public.items i
  WHERE i.report_type = target_report_type
    AND i.status IN ('open', 'matched')
    AND i.clip_embedding IS NOT NULL
    AND (1 - (i.clip_embedding <=> query_embedding)) >= min_similarity
  ORDER BY i.clip_embedding <=> query_embedding ASC
  LIMIT match_limit;
$$;

REVOKE ALL ON FUNCTION public.match_items_by_clip(vector(512), text, int, float) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_items_by_clip(vector(512), text, int, float) TO service_role;

-- ----------------------------------------------------------------------------
-- 9. Row-Level Security (RLS) & Column Privacy
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_audit_logs ENABLE ROW LEVEL SECURITY;

-- Protect hidden verification anchors even from authenticated browser queries
REVOKE SELECT (private_verification_facts) ON public.items FROM anon, authenticated;

-- Profiles policies
CREATE POLICY "Users can view own profile or staff can view all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_staff());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Items policies
CREATE POLICY "Authenticated users can view active items or own items"
  ON public.items FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR status IN ('open', 'matched', 'verifying', 'claim_approved', 'recovered')
    OR public.is_staff()
  );

CREATE POLICY "Users can insert own items"
  ON public.items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own items or staff"
  ON public.items FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_staff())
  WITH CHECK (auth.uid() = user_id OR public.is_staff());

CREATE POLICY "Users can delete own items or staff"
  ON public.items FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_staff());

-- Matches policies (only parties involved in either item, or staff)
CREATE POLICY "Involved users or staff can view matches"
  ON public.matches FOR SELECT
  TO authenticated
  USING (
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.items i
      WHERE (i.id = matches.lost_item_id OR i.id = matches.found_item_id)
        AND i.user_id = auth.uid()
    )
  );

-- Verification claims policies (only claimant, finder, or staff)
CREATE POLICY "Claim participants or staff can view claims"
  ON public.verification_claims FOR SELECT
  TO authenticated
  USING (
    auth.uid() = claimant_id
    OR auth.uid() = finder_id
    OR public.is_staff()
  );

-- Notifications policies
CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can mark own notifications read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Agent audit logs policies (read-only for involved user or staff; writes via service_role only)
CREATE POLICY "Users can view audit logs for own cases or staff"
  ON public.agent_audit_logs FOR SELECT
  TO authenticated
  USING (
    public.is_staff()
    OR actor_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.items i
      WHERE i.id = agent_audit_logs.item_id AND i.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.matches m
      JOIN public.items i ON (i.id = m.lost_item_id OR i.id = m.found_item_id)
      WHERE m.id = agent_audit_logs.match_id AND i.user_id = auth.uid()
    )
  );
