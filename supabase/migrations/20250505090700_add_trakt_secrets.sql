-- Add columns for storing encrypted Trakt OAuth tokens and metadata
alter table public.user_preferences
  add column trakt_access_token text null,
  add column trakt_access_token_iv text null,
  add column trakt_refresh_token text null,
  add column trakt_refresh_token_iv text null,
  add column trakt_token_created_at timestamptz null,
  add column trakt_token_expires_in integer null,
  add column trakt_linked_at timestamptz null;

-- Remove the old plain text trakt_username column
alter table public.user_preferences
  drop column if exists trakt_username;

-- Optional: Add comments to the new columns for clarity in the Supabase UI/schema viewers
comment on column public.user_preferences.trakt_access_token is 'Encrypted Trakt.tv Access Token';
comment on column public.user_preferences.trakt_access_token_iv is 'Initialization Vector for Trakt Access Token encryption';
comment on column public.user_preferences.trakt_refresh_token is 'Encrypted Trakt.tv Refresh Token';
comment on column public.user_preferences.trakt_refresh_token_iv is 'Initialization Vector for Trakt Refresh Token encryption';
comment on column public.user_preferences.trakt_token_created_at is 'Timestamp when the Trakt tokens were originally issued (UTC)';
comment on column public.user_preferences.trakt_token_expires_in is 'Duration in seconds for which the Trakt access token is valid';
comment on column public.user_preferences.trakt_linked_at is 'Timestamp when the user linked their Trakt account';