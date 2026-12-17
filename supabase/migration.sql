-- =============================================================================
-- LidlyArts Website - Supabase Security & QoL Migration
-- Run this once in the Supabase Dashboard -> SQL Editor.
-- Safe to re-run (idempotent).
--
-- IMPORTANT MANUAL STEP IN SUPABASE DASHBOARD:
--   Authentication -> Providers -> Email -> DISABLE "Enable Email Signup"
--   (or "Allow new users to sign up") so only your existing admin account
--   can authenticate as `authenticated`.
-- =============================================================================

-- 1. Drop insecure client-callable IP-ban RPCs and lock down legacy banned_ips table if present
DROP FUNCTION IF EXISTS public.ban_ip(text);
DROP FUNCTION IF EXISTS public.is_ip_banned(text);

DO $$
DECLARE
  v_pol record;
BEGIN
  IF to_regclass('public.banned_ips') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.banned_ips ENABLE ROW LEVEL SECURITY;';
    FOR v_pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'banned_ips'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.banned_ips;', v_pol.policyname);
    END LOOP;
  END IF;
END
$$;

-- 2. Add optional Admin QoL columns (alt text & manual ordering)
ALTER TABLE public.art_pieces
  ADD COLUMN IF NOT EXISTS alt_text text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sort_order integer;

ALTER TABLE public.archive_artwork
  ADD COLUMN IF NOT EXISTS alt_text text NOT NULL DEFAULT '';

ALTER TABLE public.fan_art
  ADD COLUMN IF NOT EXISTS alt_text text NOT NULL DEFAULT '';

-- 3. Create secure atomic blog reaction increment RPC
-- Replaces any public/anon UPDATE policy on public.blog_posts
CREATE OR REPLACE FUNCTION public.increment_blog_reaction(
  p_post_id bigint,
  p_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allowed text[] := ARRAY[
    'thumbs_up',
    'thumbs_down',
    'heart',
    'hug',
    'fire',
    'sobbing',
    'rofl',
    'skull',
    'thinking'
  ];
  v_updated jsonb;
BEGIN
  IF NOT (p_key = ANY(v_allowed)) THEN
    RAISE EXCEPTION 'Invalid reaction key: %', p_key
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.blog_posts
  SET reactions = jsonb_set(
    COALESCE(reactions, '{}'::jsonb),
    ARRAY[p_key],
    to_jsonb(COALESCE((reactions ->> p_key)::integer, 0) + 1),
    true
  )
  WHERE id = p_post_id
  RETURNING reactions INTO v_updated;

  RETURN COALESCE(v_updated, '{}'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.increment_blog_reaction(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_blog_reaction(bigint, text) TO anon, authenticated;

-- 4. Lock down Row-Level Security (RLS) across all 11 public tables:
--    - Public SELECT for anon + authenticated
--    - INSERT / UPDATE / DELETE restricted to authenticated admin only
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'commission_board',
    'commission_pricing',
    'blog_posts',
    'art_pieces',
    'fan_art',
    'oc_characters',
    'archive_videos',
    'archive_artwork',
    'archive_tags',
    'archive_video_tags',
    'archive_artwork_tags'
  ];
  v_pol record;
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_table);

    -- Drop any existing policies on this table so no permissive anon/public write policy survives
    FOR v_pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = v_table
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_pol.policyname, v_table);
    END LOOP;

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING (true);',
      'public_read_' || v_table, v_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (true);',
      'auth_insert_' || v_table, v_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (true) WITH CHECK (true);',
      'auth_update_' || v_table, v_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (true);',
      'auth_delete_' || v_table, v_table
    );
  END LOOP;
END
$$;

-- 5. Harden Supabase Storage buckets (MIME allowlist & file size limits) and storage.objects policies
UPDATE storage.buckets
SET
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  file_size_limit = 26214400
WHERE id = 'site-images';

UPDATE storage.buckets
SET
  allowed_mime_types = ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
  file_size_limit = 209715200
WHERE id = 'archive-videos';

DO $$
DECLARE
  v_pol record;
BEGIN
  FOR v_pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND (
        policyname LIKE 'lidly_%'
        OR qual::text LIKE '%site-images%'
        OR qual::text LIKE '%archive-videos%'
        OR with_check::text LIKE '%site-images%'
        OR with_check::text LIKE '%archive-videos%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects;', v_pol.policyname);
  END LOOP;

  CREATE POLICY lidly_public_read_media
    ON storage.objects FOR SELECT TO anon, authenticated
    USING (bucket_id IN ('site-images', 'archive-videos'));

  CREATE POLICY lidly_auth_insert_media
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id IN ('site-images', 'archive-videos'));

  CREATE POLICY lidly_auth_update_media
    ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id IN ('site-images', 'archive-videos'))
    WITH CHECK (bucket_id IN ('site-images', 'archive-videos'));

  CREATE POLICY lidly_auth_delete_media
    ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id IN ('site-images', 'archive-videos'));
END
$$;
