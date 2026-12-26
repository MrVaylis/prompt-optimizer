#!/usr/bin/env bash
# Distribution acceptance runs on Linux/macOS (or Windows with Git Bash).
set -euo pipefail

root=$(pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT

pnpm --filter @prompt-optimizer/mcp-server pack:npm --out-dir "$tmp"
cd "$tmp"
packages=(prompt-optimizer-mcp-server-*.tgz)
[[ ${#packages[@]} == 1 && -f ${packages[0]} ]]
archive=$(pwd -P)/${packages[0]}
node "$root/packages/mcp-server/tests/npm-package.acceptance.mjs" "$archive"
tar -xzf "$archive"
mkdir package/tests
cp "$root"/packages/mcp-server/tests/desktop*.acceptance.mjs package/tests/
ln -s "$root/packages/mcp-server/node_modules" package/node_modules
for version in 24.0.0 25.0.0 26.0.0; do
  npm exec --yes --package="node@$version" -- npm install --dry-run --engine-strict --no-audit --no-fund "$archive"
  npm exec --yes --package="node@$version" -- node --test --test-concurrency=1 package/tests/*.mjs
done
