#!/bin/sh
# How much of the machine the checks may take: the lowest priority, and half the
# cores unless CNX_JOBS names a number. Decided here once, for the gate and for
# the pre-push hook.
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

# Everything started after this inherits both limits. Fails, having said why,
# when CNX_JOBS is not a number of jobs.
limit_checks() {
  # Disk priority follows from it. renice is not everywhere, and a check at
  # normal priority is still a check.
  renice -n 19 -p $$ >/dev/null 2>&1 || true

  checks_limit="$(job_limit)" || return 1
  if [ -z "${CNX_JOBS:-}" ]; then
    checks_limit=$((checks_limit / 2))
    [ "$checks_limit" -ge 1 ] || checks_limit=1
  fi
  export CNX_JOBS="$checks_limit"
}
