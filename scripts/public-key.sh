#!/usr/bin/env bash
# Reads the API keys of a Supabase project (Management API JSON) on stdin and
# prints the public one only: publishable, or the legacy anon key.
set -euo pipefail
jq -er '(map(select(.type == "publishable")) + map(select(.name == "anon")))[0].api_key'
