#!/bin/sh
# How much of the machine the checks may take: the lowest priority, and one job
# per physical core unless CNX_JOBS names a number. Decided here once, for the
# gate and for the pre-push hook.
#
# The priority is what keeps the machine usable: a program at normal priority
# gets nearly all of a core it shares with a check. It does nothing for a program
# whose core has a check on its other thread, so the jobs stop at one per core.
#
# Sourced, from the root of an installed checkout, because reading CNX_JOBS needs
# tsx. POSIX sh, because husky runs the hook as `sh -e`, and that sh is dash on
# Debian and Ubuntu.

# What CNX_JOBS allows, or every available core when it is unset. JobLimit.ts is
# the one reader of the setting, so a value that a check would refuse is refused
# here, before any check starts.
job_limit() {
  node --import tsx --input-type=module -e '
    import JobLimit from "./scripts/utils/JobLimit.ts";
    try {
      console.log(JobLimit.of(process.env.CNX_JOBS));
    } catch (error) {
      console.error(error.message);
      process.exit(1);
    }'
}

# Where Linux says which threads share a core. Named, so that a test can describe
# another machine.
cpu_topology=/sys/devices/system/cpu

# The physical cores, or nothing when the system does not say. The threads of one
# core all name the same siblings. sysctl answers on macOS.
physical_cores() {
  # Under `sh -e` a failed assignment ends the shell before sysctl is asked.
  siblings="$(cat "$cpu_topology"/cpu[0-9]*/topology/thread_siblings_list 2>/dev/null)" ||
    siblings=""
  if [ -n "$siblings" ]; then
    printf '%s\n' "$siblings" | sort -u | grep -c .
  else
    sysctl -n hw.physicalcpu 2>/dev/null || true
  fi
}

# Everything started after this inherits both limits. Fails, having said why,
# when CNX_JOBS is not a number of jobs.
limit_checks() {
  # Disk priority follows from it. renice is not everywhere, and a check at
  # normal priority is still a check.
  renice -n 19 -p $$ >/dev/null 2>&1 || true

  checks_limit="$(job_limit)" || return 1
  if [ -z "${CNX_JOBS:-}" ]; then
    checks_cores="$(physical_cores)"
    case "$checks_cores" in
      "" | 0 | *[!0-9]*)
        # As if every core had two threads, which is the careful guess.
        checks_cores=$((checks_limit / 2))
        [ "$checks_cores" -ge 1 ] || checks_cores=1
        ;;
    esac
    # A process pinned to fewer cores than the machine has keeps to those.
    [ "$checks_cores" -ge "$checks_limit" ] || checks_limit="$checks_cores"
  fi
  export CNX_JOBS="$checks_limit"
}
