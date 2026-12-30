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
export HOOK_TEST_LOG="$fixture/verification.log"
export LNG_VERIFY_IN_RUNTIME=1
cp "$root"/.githooks/{pre-commit,pre-push,verify-snapshot} .githooks/
cat > ci/verify <<'VERIFY'
#!/bin/sh
set -eu
# Verify stdin isolation: any ref line here is a failure, not evidence.
if read -r ignored; then exit 3; fi
# The quick host-runtime override must not reach a hook.
[ -z "${LNG_VERIFY_IN_RUNTIME:-}" ]
printf 'checked\n' >> "$HOOK_TEST_LOG"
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
: > "$HOOK_TEST_LOG"
printf '(delete) %s refs/heads/gone %s\n' "$zero" "$fail" | .githooks/pre-push
[[ ! -s "$HOOK_TEST_LOG" ]]
# Multiple refs (including annotated tags) to one commit run once.
git tag -a -m test-tag test-tag "$pass"
tag=$(git rev-parse test-tag)
: > "$HOOK_TEST_LOG"
printf 'refs/heads/good %s refs/heads/good %s\nrefs/tags/test-tag %s refs/tags/test-tag %s\n' "$pass" "$zero" "$tag" "$zero" | .githooks/pre-push
[[ $(wc -l < "$HOOK_TEST_LOG") -eq 1 ]]
# The helper cleans the temporary archive when interrupted on a slow verify.
mkdir "$fixture/snapshots"
cat > ci/verify <<'VERIFY'
#!/bin/sh
printf started > "$HOOK_TEST_LOG"
sleep 30
VERIFY
git add ci/verify
: > "$HOOK_TEST_LOG"
status=0
if command -v gtimeout >/dev/null 2>&1 && gtimeout --help 2>&1 | grep -q -- "--kill-after"; then limiter=gtimeout
elif command -v timeout >/dev/null 2>&1 && timeout --help 2>&1 | grep -q -- "--kill-after"; then limiter=timeout
else echo "GNU timeout or gtimeout required" >&2; exit 127; fi
TMPDIR="$fixture/snapshots" "$limiter" --kill-after=2s 1s bash .githooks/verify-snapshot commit || status=$?
[[ $status -eq 124 && $(cat "$HOOK_TEST_LOG") = started ]]
[[ -z $(find "$fixture/snapshots" -mindepth 1 -maxdepth 1 -print -quit) ]]
echo 'PASS: staged snapshots, outgoing revisions, multiple refs, deduplication, stdin isolation, deletion and timed cleanup'
