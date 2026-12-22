#!/bin/bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
# A hook may be invoked from Git with repository-local variables set.
unset $(git rev-parse --local-env-vars)
cd "$fixture"
git init -q --template=
git config core.hooksPath /dev/null
git config user.name 'Hook Test'
git config user.email 'hook-test@example.invalid'
mkdir -p ci .githooks
cp "$root"/.githooks/{pre-commit,pre-push,verify-snapshot} .githooks/
cat > ci/verify <<'VERIFY'
#!/bin/sh
set -eu
[ "$1" = fast ] && [ "$LNG_VERIFY_USE_CACHED_IMAGE" = 1 ] && [ "$(cat verdict)" = pass ]
VERIFY
chmod +x ci/verify
printf pass > verdict
git add .
git commit -qm pass
pass=$(git rev-parse HEAD)
printf fail > verdict
git add verdict
# The staged bad revision must fail even though its working copy passes.
printf pass > verdict
if .githooks/pre-commit; then echo 'bad staged snapshot passed' >&2; exit 1; fi
git -c core.hooksPath=/dev/null commit -qm fail
fail=$(git rev-parse HEAD)
# The staged good revision must pass even though its working copy fails.
git add verdict
printf fail > verdict
.githooks/pre-commit
# Push an earlier good commit from a bad HEAD and working tree.
zero=$(printf '%040d' 0)
printf 'refs/heads/good %s refs/heads/good %s\n' "$pass" "$zero" | .githooks/pre-push
# A good working tree and good first outgoing ref must not hide a bad second ref.
printf pass > verdict
if printf 'refs/heads/good %s refs/heads/good %s\nrefs/heads/bad %s refs/heads/bad %s\n' "$pass" "$zero" "$fail" "$zero" | .githooks/pre-push; then
  echo 'bad outgoing snapshot passed' >&2; exit 1
fi
printf '(delete) %s refs/heads/gone %s\n' "$zero" "$fail" | .githooks/pre-push
echo 'PASS: staged snapshots, outgoing revisions, multiple refs and deletion'
