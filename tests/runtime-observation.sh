#!/bin/bash
# Fail closed when observing the suite container is impossible. The fixture
# provides only deterministic Docker control-plane failures, no actual runtime.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
cat > "$fixture/docker" <<'DOCKER'
#!/bin/sh
case "$1" in
  create) printf 'fixture-container\n' ;;
  start) exit "$SUITE_STATUS" ;;
  container)
    case "$INSPECTION" in
      error) exit 125 ;;
      empty) exit 0 ;;
      unstarted) printf '0001-01-01T00:00:00Z\n' ;;
      started) printf '2026-01-01T00:00:00Z\n' ;;
    esac ;;
  image) exit 125 ;;
  rm) exit 0 ;;
  *) exit 125 ;;
esac
DOCKER
chmod +x "$fixture/docker"
export PATH="$fixture:$PATH" GNOSTOA_ADOPTION_OBSERVATION_PATH="$fixture/sidecar" GNOSTOA_ADOPTION_INVOCATION_BINDING=fixture
export LNG_VERIFY_IN_RUNTIME=1
for inspection in error empty unstarted started; do
  for suite_status in 0 42; do
    status=0
    INSPECTION="$inspection" SUITE_STATUS="$suite_status" "$root/ci/verify" fast > "$fixture/log" 2>&1 || status=$?
    expected=1
    if [[ $suite_status != 0 ]]; then expected=$suite_status; fi
    if [[ $status != "$expected" || -e "$GNOSTOA_ADOPTION_OBSERVATION_PATH" ]]; then
      printf 'FAIL: inspection=%s suite=%s actual=%s expected=%s\n' "$inspection" "$suite_status" "$status" "$expected" >&2
      cat "$fixture/log" >&2
      exit 1
    fi
  done
done
echo 'PASS: failed, empty, unstarted and unwritable runtime observations cannot pass; suite failure preserved'
