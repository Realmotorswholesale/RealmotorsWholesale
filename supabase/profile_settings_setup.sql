-- REAL MOTORS: profile photo storage setup
-- Run once in Supabase SQL Editor. This does not modify products, invoices, or stock.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('profile-photos', 'profile-photos', true, 5242880, ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/png','image/jpeg','image/webp'];

DROP POLICY IF EXISTS "REAL MOTORS profile photos public read" ON storage.objects;
CREATE POLICY "REAL MOTORS profile photos public read"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'profile-photos');

DROP POLICY IF EXISTS "REAL MOTORS users upload own profile photo" ON storage.objects;
CREATE POLICY "REAL MOTORS users upload own profile photo"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'profile-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "REAL MOTORS users update own profile photo" ON storage.objects;
CREATE POLICY "REAL MOTORS users update own profile photo"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'profile-photos' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'profile-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "REAL MOTORS users delete own profile photo" ON storage.objects;
CREATE POLICY "REAL MOTORS users delete own profile photo"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'profile-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
