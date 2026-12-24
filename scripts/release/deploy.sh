#!/usr/bin/env bash
# Roll out assets only. The domain and DNS are provisioned independently.
set -euo pipefail
: "${CLOUDFLARE_API_TOKEN:?Missing environment secret}"
: "${CLOUDFLARE_ACCOUNT_ID:?Missing environment variable}"
unset ACTIONS_ID_TOKEN_REQUEST_URL ACTIONS_ID_TOKEN_REQUEST_TOKEN
config=scripts/release/wrangler.jsonc
wrangler=node_modules/.bin/wrangler
"$wrangler" deployments list --config "$config" --json |
  jq -er 'sort_by(.created_on) | last | .versions[] | "Previous version: \(.version_id) (\(.percentage)%)"' >> "$GITHUB_STEP_SUMMARY"

# Use the upload receipt, never whichever version happens to be newest.
receipt=$(mktemp)
WRANGLER_OUTPUT_FILE_PATH="$receipt" "$wrangler" versions upload --config "$config" --message "$RELEASE_TAG $GITHUB_SHA"
version=$(jq -ser '
  map(select(.type == "version-upload")) |
  if length == 1 and .[0].worker_name == "screenjoy" and .[0].version == 1
  then .[0].version_id else error("Missing or ambiguous Screenjoy upload receipt") end |
  select(test("^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$"))
' "$receipt")
echo "Uploaded version: $version" >> "$GITHUB_STEP_SUMMARY"
"$wrangler" versions deploy "$version@100%" --config "$config" --yes
echo "Deployed version: $version (100%)" >> "$GITHUB_STEP_SUMMARY"
