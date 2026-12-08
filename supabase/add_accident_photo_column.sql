-- Run this in Supabase SQL Editor if your accidents table was already created earlier:
ALTER TABLE accidents ADD COLUMN IF NOT EXISTS photo_url TEXT;
