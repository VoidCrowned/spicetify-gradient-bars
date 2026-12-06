#!/usr/bin/env bash
# The checks CI runs. Run before every push: ./verify.sh
# CI calls this too, so both stay identical.
# npm run check builds in memory: it fails if dist/ is out of date or a build
# check fails, and never writes dist/.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
start=$(date +%s)
step() { printf '\n== %s\n' "$*"; "$@"; }

[[ -d node_modules ]] || npm ci
step npm run check

# ROADMAP.md ticks match the issues (needs gh, signed in, and network)
py=$(command -v python3 || command -v python)
step "$py" scripts/roadmap-check.py --self-test
step "$py" scripts/roadmap-check.py

printf '{"verify":"spicetify-gradient-bars","ok":true,"secs":%d}\n' "$(( $(date +%s) - start ))"
