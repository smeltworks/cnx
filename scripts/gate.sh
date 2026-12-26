#!/bin/bash
# Every check CI runs that can run locally, mapped to the job that runs it.
#
# `test:all` is build + unit + test:q + validate:c -- four of these. The rest
# live in CI jobs with no local alias, so a green `test:all` said nothing about
# them and #1399 pushed a branch that turned CI red on
# `docs:throw-citations:check`. This is that missing alias.
#
# Runs everything and summarizes rather than stopping at the first failure:
# when you are chasing green you want the whole list, not one line of it. A push
# needs only yes or no, so the pre-push hook passes --stop-at-first-failure.
#
# The hook has no list of its own (#1704). A pass is recorded for the commit it
# ran on (scripts/gate-record.sh), and pushing that commit runs nothing again.
#
# It runs at the lowest priority and starts at most CNX_JOBS jobs at once, so
# the machine stays usable. CNX_JOBS defaults to the number of physical
# cores (scripts/check-limits.sh); `CNX_JOBS=4 npm run test:gate` sets it. The
# harness, vitest and validate:c read the same setting for their own workers.
# scripts/gate-runner.sh is the runner; this file is the list.
#
# A check goes under `side_by_side` only when it writes nothing another check
# reads. To place a new one, run it and see what it wrote, ignored files
# included: `git status` alone does not show those. The transpiler's cache
# (`.cnx/`) is the one thing checks there share, and it is built for that: a
# reader that finds a torn or missing entry derives it again. A check goes under
# `one_at_a_time` when it writes to the tree or to dist/, or when it starts
# CNX_JOBS workers itself.
#
# This file runs every npm script CI runs. One it deliberately did not run would
# be listed here, as `not-in-gate:`, the script and the reason.
# `npm run gate:roster:check` reads those lines, so a check added to
# `pr-checks.yml` and forgotten here fails the lint job rather than going
# unnoticed -- which is how `headers:standalone:check` sat outside the roster.
#
# Sonar and Deploy Coverage need tokens and run no npm script, so they are not
# npm scripts to exclude -- they never enter the comparison.

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT" || exit 1

# #2563: in a checkout that `npm ci` never ran in, every check fails for a reason
# that does not name this one.
if [ ! -x node_modules/.bin/tsx ]; then
  echo "This checkout is not installed (no node_modules/.bin/tsx). Run: npm ci" >&2
  exit 1
fi

source scripts/gate-runner.sh
source scripts/gate-record.sh
gate_begin "$@"

COMMIT="$(checked_out_commit)"
forget_gate_pass "$COMMIT"

# The transpiler's cache outlives a gate run, and only a new version of its
# format or of the package discards it. So after a change to a C or C++ collector
# a check would see the symbols the old one wrote, while CI starts without a
# cache. A fixture that is a project of its own keeps its cache under tests/.
# Only cache/ goes, since other checks may keep results in .cnx/ too.
drop_transpiler_cache() {
  rm -rf .cnx/cache &&
    find tests -type d -path "*/.cnx/cache" -prune -exec rm -rf {} +
}
export -f drop_transpiler_cache # for the check below that runs in a shell of its own

# For every check, since coverage:matrix:check transpiles too.
drop_transpiler_cache || exit 1

echo -e "${BLUE}=== cnx full gate (every CI check that runs locally) ===${NC}"
echo "At most $CNX_JOBS jobs at once, at low priority. CNX_JOBS changes the number."

# First: prettier:check and format:fidelity load prettier-plugin/dist, and a
# stale copy would have them check the plugin as it used to be.
one_at_a_time "Build"
# Writes the parser in place, so `working tree clean` below catches one that is
# older than its grammar. Before the build, which bundles it.
run_check "Build"             "antlr:all"                    npm run antlr:all
run_check "Build"             "build"                        npm run build

# The longest first: the group ends when its slowest check does, so a long check
# that starts late is time added.
side_by_side "Side by side"
run_check "Static Analysis"   "coverage:matrix:check"        npm run coverage:matrix:check
run_check "Static Analysis"   "knip"                         npx knip
run_check "Static Analysis"   "prettier:check"               npm run prettier:check
run_check "Static Analysis"   "unused-code:check"            npm run unused-code:check
run_check "Format Fidelity"   "format:fidelity"              npm run format:fidelity
run_check "Static Analysis"   "depcruise"                    npm run depcruise
run_check "Static Analysis"   "parse-tree:check"             npm run parse-tree:check
run_check "Static Analysis"   "layout:check"                 npm run layout:check
run_check "Static Analysis"   "cspell:check"                 npm run cspell:check
run_check "Build"             "typecheck"                    npm run typecheck
run_check "Build"             "typecheck (scripts)"          npm run typecheck:scripts
run_check "Static Analysis"   "plan-render-state:check"      npm run plan-render-state:check
run_check "Grammar Coverage"  "coverage:grammar:check"       npm run coverage:grammar:check
run_check "Static Analysis"   "docs:misra-guards:check"      npm run docs:misra-guards:check
run_check "Static Analysis"   "plugin:test"                  npm run plugin:test
run_check "Build"             "typecheck (prettier-plugin)"  npx tsc --noEmit -p prettier-plugin/tsconfig.json
run_check "Static Analysis"   "analyze:duplication"          npm run analyze:duplication
run_check "Static Analysis"   "gh:pagination:check"          npm run gh:pagination:check
run_check "Static Analysis"   "oxlint:check"                 npm run oxlint:check
run_check "Static Analysis"   "docs:toolchain:check"         npm run docs:toolchain:check
run_check "Static Analysis"   "diagnostics:manifest:check"   npm run diagnostics:manifest:check
run_check "Static Analysis"   "docs:throw-citations:check"   npm run docs:throw-citations:check
run_check "Static Analysis"   "scope-joins:check"            npm run scope-joins:check
run_check "Static Analysis"   "adr:independence:check"       npm run adr:independence:check
run_check "Static Analysis"   "typedef-const:parity:check"   npm run typedef-const:parity:check
run_check "Static Analysis"   "test:hooks"                   npm run test:hooks
run_check "Static Analysis"   "lint:test-location"           npm run lint:test-location
run_check "Static Analysis"   "error-codes:check"            npm run error-codes:check
run_check "Static Analysis"   "gate:roster:check"            npm run gate:roster:check

one_at_a_time "One at a time"
run_check "Unit Tests"        "unit"                         npm run unit
# Cold, as CI's is: the checks above have filled the cache again.
run_check "Integration Tests" "test" \
  bash -c 'drop_transpiler_cache && npm test'
# Issue #1225: the run above populates .cnx/, so this one reads it. A cold
# cache is all CI used to see, which is how four cache-fidelity bugs reached
# main green. --transpile-only skips compile/execute: the divergence is in
# generated text, so transpile plus snapshot comparison catches it in full.
run_check "Integration Tests" "re-run warm" \
  bash -c 'npm test -- --transpile-only && git diff --exit-code tests/'
run_check "CLI Tests"         "test:cli"                     npm run test:cli
# Writes into examples/ ON PURPOSE, matching what CI's "Verify transpiler CLI"
# step does. The committed example output is generated but nothing compared it,
# so it drifted: a bitmap comment block moved from the .h to the .c and
# examples/teensy4 kept the old shape. Writing in place makes `working tree
# clean` below catch that; a temp directory would run the CLI and prove nothing
# about the committed files.
#
# #1450: the outputs are REMOVED first, and the HEADER is asserted too. `test -f`
# over a committed file proves it exists, not that this run wrote it -- so a
# break in the header write path passed here with the stale file sitting on
# disk, and `working tree clean` saw nothing because an unwritten file is an
# unchanged file. Measured: suppressing the Stage 6 header write left 1247/1247
# fixtures green and this check passing. Deleting first turns "did not write"
# into a missing file, which both this assertion and `working tree clean` catch.
run_check "CLI Tests"         "cli smoke" \
  bash -c 'rm -f examples/nucleo-f446re/blink.c examples/nucleo-f446re/blink.h && node dist/index.js examples/nucleo-f446re/blink.cnx && test -f examples/nucleo-f446re/blink.c && test -f examples/nucleo-f446re/blink.h'
# #2563: deletes dist/ and runs the harness from there. Every other check
# that runs the harness has a bundle already, as every CI job does. This
# check leaves a freshly built bundle behind for the checks after it.
run_check "CLI Tests"         "test:fresh-bundle"            npm run test:fresh-bundle
# After the suite: both read the files it regenerated.
run_check "C Static Analysis" "validate:c"                   npm run validate:c -- --require-all
run_check "Integration Tests" "headers:standalone:check"     npm run headers:standalone:check

# Mirrors the Verify Clean job: the suite regenerates .test.c/.test.h, and a
# generated file that is missing, stale or untracked shows up here. This is what
# catches a `rm` glob that swept a committed artifact into a deletion.
#
# Goes through run_check like every other check, rather than open-coding the
# pass/fail bookkeeping. Hand-rolled, it was the one check `grep -c '^run_check'`
# could not see -- which is how that command came to be wrong twice in ways that
# cancelled: it counted the function definition and missed this.
# Last, with nothing beside it: it reports on what every other check left.
export -f uncommitted_changes # for the check below that runs in a shell of its own
run_check "Verify Clean" "working tree clean" \
  bash -c 'DIRTY="$(uncommitted_changes)" || exit 1; [ -z "$DIRTY" ] || { echo "$DIRTY"; echo "-- $(echo "$DIRTY" | wc -l) entries; run: git status"; exit 1; }'

gate_finish || exit 1
record_gate_pass "$COMMIT"
