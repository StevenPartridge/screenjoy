#!/usr/bin/env bash
# Keep registry code out of the job that holds OIDC and deployment permissions.
set -euo pipefail
case "$1" in
  candidate) check=(scripts/release/consumer.mjs --candidate) ;;
  runtime|registry) check=(scripts/release/verify-release.mjs "$1") ;;
  *) exit 2 ;;
esac
image=node:24.19.0-bookworm-slim@sha256:a9f5f7c91a432850b2a8a7797adf5eadb6c733ceed61167806cee7ea7fbc29df
mounts=()
for path in scripts/release packages tests/pocket-golf-package.test.mjs tests/consumer-api.test.mjs outputs/candidate \
            package.json package-lock.json release.config.example.json LICENSE; do
  mounts+=(--mount "type=bind,src=$PWD/$path,dst=/app/$path,readonly")
done
docker run --rm --user node --cap-drop ALL --security-opt no-new-privileges \
  --workdir /app "${mounts[@]}" --env GITHUB_SHA --env RELEASE_TAG --env MANIFEST_SHA256 \
  "$image" node "${check[@]}"
