#!/bin/bash
# How gate.sh runs its checks: at low priority, several at once where that is
# safe, with every check's output in its own log.
#
# Sourced from the repository root, not run. gate.sh holds the list of checks;
# this file holds nothing about any one of them, so
# scripts/__tests__/gate-runner.test.ts can drive it with stub checks.
#
#   gate_begin                       take on the limits in check-limits.sh; with
#                                    --stop-at-first-failure, end at the first
#                                    check that fails instead of running them all
#   side_by_side "heading"           checks after this run up to CNX_JOBS at once
#   one_at_a_time "heading"          checks after this run alone
#   run_check "job" "name" command   one check, and the CI job that owns it
#   gate_finish                      wait, print the summary, return 0 or 1
#
# Switching between side_by_side and one_at_a_time waits for every check already
# started, so a check that runs alone never overlaps another.
#
# It keeps to what bash 3.2 has, because that is the bash macOS ships. That is
# why it polls for finished checks: `wait -n` needs bash 4.3.

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PASSED=0
FAILED_JOBS=()
FAILED_NAMES=()
FAILED_LOGS=()

# The checks running now. The four arrays share their indexes.
RUNNING_PIDS=()
RUNNING_JOBS=()
RUNNING_NAMES=()
RUNNING_LOGS=()

STARTED=0
SLOTS=1
LOG_DIR=""
STOP_AT_FIRST_FAILURE=no

# shellcheck source=scripts/check-limits.sh
source scripts/check-limits.sh

gate_begin() {
  case "$*" in
    "") ;;
    --stop-at-first-failure) STOP_AT_FIRST_FAILURE=yes ;;
    *)
      echo "The gate has one option, --stop-at-first-failure, not '$*'" >&2
      exit 1
      ;;
  esac
  limit_checks || exit 1

  LOG_DIR="$(mktemp -d)" || exit 1
  trap gate_cleanup EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
}

# Runs however the gate ends. The logs go only when they hold nothing anyone
# needs (#1617).
gate_cleanup() {
  # A second Ctrl-C would end the shell here, with checks still running.
  trap '' INT TERM HUP
  stop_running_checks
  if [ ${#FAILED_NAMES[@]} -eq 0 ]; then
    rm -rf "${LOG_DIR:?}"
  else
    echo -e "\nLogs of every check: $LOG_DIR"
  fi
}

# Stop everything the running checks started: ask, wait up to five seconds, then
# force. A signal to the wrong process can end the user's whole session, so only
# a check's own group is ever signaled, and a group seen empty is dropped at
# once, before anything else can take its number.
stop_running_checks() {
  local pid groups=() left tries=0
  for pid in ${RUNNING_PIDS[@]+"${RUNNING_PIDS[@]}"}; do
    is_own_check "$pid" || continue
    kill -TERM -- "-$pid" 2>/dev/null && groups+=("$pid")
  done
  while [ ${#groups[@]} -gt 0 ]; do
    left=()
    for pid in "${groups[@]}"; do
      kill -0 -- "-$pid" 2>/dev/null && left+=("$pid")
    done
    groups=(${left[@]+"${left[@]}"})
    tries=$((tries + 1))
    [ "$tries" -le 25 ] || break
    sleep 0.2
  done
  for pid in ${groups[@]+"${groups[@]}"}; do
    kill -KILL -- "-$pid" 2>/dev/null
  done
}

# True for a process this shell started: a whole number above 1 whose parent is
# this shell. `kill -- -1` would signal every process the user has.
is_own_check() {
  [[ "$1" =~ ^[1-9][0-9]*$ ]] && [ "$1" -gt 1 ] || return 1
  [ "$(ps -o ppid= -p "$1" 2>/dev/null | tr -d ' ')" = "$$" ]
}

side_by_side() {
  start_group "$CNX_JOBS" "$1"
}

one_at_a_time() {
  start_group 1 "$1"
}

# The heading comes after the wait, or the last results of one group would print
# under the heading of the next.
start_group() {
  wait_for_running_below 1
  SLOTS="$1"
  echo -e "\n${YELLOW}$2${NC}"
}

run_check() {
  local job="$1" name="$2"
  shift 2
  wait_for_running_below "$SLOTS"
  # A check with nothing beside it is named while it runs.
  [ "$SLOTS" -eq 1 ] && printf "  %-34s " "$name"

  # Numbered, because two names can differ only in characters a file name drops.
  # Sharing a file, the second would be read as the first one's result.
  STARTED=$((STARTED + 1))
  local log
  log="$(printf '%s/%02d-%s.log' "$LOG_DIR" "$STARTED" "${name//[^a-zA-Z0-9]/_}")"
  # Job control gives the check its own process group, so stopping the gate
  # stops everything the check started and not only its first process. On for
  # this one command: left on, `sleep` would hold the terminal and take the
  # Ctrl-C meant for the gate.
  set -m
  (
    started=$SECONDS
    "$@" >"$log" 2>&1 </dev/null
    status=$?
    # Renamed into place, so a reader never sees half of it.
    echo "$status $((SECONDS - started))" >"$log.writing"
    mv "$log.writing" "$log.status"
  ) &
  set +m
  RUNNING_PIDS+=("$!")
  RUNNING_JOBS+=("$job")
  RUNNING_NAMES+=("$name")
  RUNNING_LOGS+=("$log")
}

# Report finished checks until fewer than $1 are running.
wait_for_running_below() {
  report_finished
  while [ ${#RUNNING_PIDS[@]} -ge "$1" ]; do
    sleep 0.2
    report_finished
  done
}

report_finished() {
  local pids=() jobs=() names=() logs=() index
  for index in ${RUNNING_PIDS[@]+"${!RUNNING_PIDS[@]}"}; do
    local pid="${RUNNING_PIDS[$index]}" log="${RUNNING_LOGS[$index]}"
    # Asked before the status file is looked for: a check that ends between
    # the two questions is then read as finished, not as killed.
    local alive=no
    kill -0 "$pid" 2>/dev/null && alive=yes
    if [ "$alive" = yes ] && [ ! -f "$log.status" ]; then
      pids+=("$pid")
      jobs+=("${RUNNING_JOBS[$index]}")
      names+=("${RUNNING_NAMES[$index]}")
      logs+=("$log")
      continue
    fi
    report "${RUNNING_JOBS[$index]}" "${RUNNING_NAMES[$index]}" "$log"
  done
  RUNNING_PIDS=(${pids[@]+"${pids[@]}"})
  RUNNING_JOBS=(${jobs[@]+"${jobs[@]}"})
  RUNNING_NAMES=(${names[@]+"${names[@]}"})
  RUNNING_LOGS=(${logs[@]+"${logs[@]}"})

  if [ "$STOP_AT_FIRST_FAILURE" = yes ] && [ ${#FAILED_NAMES[@]} -gt 0 ]; then
    summarize
    echo "The checks after it did not finish. For the whole list: npm run test:gate"
    exit 1 # gate_cleanup stops the checks still running
  fi
}

report() {
  local job="$1" name="$2" log="$3" status="killed" seconds="?"
  [ -f "$log.status" ] && read -r status seconds <"$log.status"
  [ "$SLOTS" -eq 1 ] || printf "  %-34s " "$name"
  if [ "$status" = 0 ]; then
    PASSED=$((PASSED + 1))
    printf "${GREEN}pass${NC} %5ss\n" "$seconds"
    return
  fi
  FAILED_JOBS+=("$job")
  FAILED_NAMES+=("$name")
  FAILED_LOGS+=("$log")
  printf "${RED}FAIL${NC} %5ss\n" "$seconds"
}

gate_finish() {
  wait_for_running_below 1
  summarize
}

summarize() {
  local total="$((SECONDS / 60))m$((SECONDS % 60))s" index
  echo ""
  if [ ${#FAILED_NAMES[@]} -eq 0 ]; then
    echo -e "${GREEN}All $PASSED checks passed.${NC} ($total)"
    return 0
  fi

  echo -e "${RED}${#FAILED_NAMES[@]} failed, $PASSED passed:${NC} ($total)"
  for index in "${!FAILED_NAMES[@]}"; do
    echo -e "  ${RED}✗${NC} ${FAILED_NAMES[$index]}  ${BLUE}(CI job: ${FAILED_JOBS[$index]})${NC}"
    echo "      full output: ${FAILED_LOGS[$index]}"
    tail -6 "${FAILED_LOGS[$index]}" | sed 's/^/      /'
  done
  return 1
}
