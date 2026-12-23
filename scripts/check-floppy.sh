#!/usr/bin/env bash
# Read-only check of a Floppy instance: reachability, token and film counts.
# Needs FLOPPY_URL and FLOPPY_TOKEN. Prints no titles and no token.
set -euo pipefail
: "${FLOPPY_URL:?}" "${FLOPPY_TOKEN:?}"

total=0 kept=0 rated=0 posters=0 years=0 started=$SECONDS
while true; do
  page=$(curl --fail --silent --show-error --max-time 20 -H "X-API-Key: $FLOPPY_TOKEN" \
    "${FLOPPY_URL%/}/api/v1/media/movie/?limit=100&offset=$total")
  read -r n k r p y more < <(jq -r '
    (.results | map(select(.status == 3 or .score != null))) as $kept
    | [ (.results | length), ($kept | length),
        ($kept | map(select(.score != null)) | length),
        ($kept | map(select((.item.image // "") | . != "" and (startswith("data:") | not))) | length),
        ($kept | map(select(.item.release_datetime != null)) | length),
        (.pagination.next != null) ] | @tsv' <<<"$page")
  total=$((total + n)) kept=$((kept + k)) rated=$((rated + r))
  posters=$((posters + p)) years=$((years + y))
  [[ $more == true && $n -gt 0 ]] || break
done

echo "Floppy OK in $((SECONDS - started))s: $total films tracked, $kept rankable," \
  "$rated rated, $posters with a poster, $years with a year"
