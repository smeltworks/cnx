#!/bin/sh
# Which commits the gate has passed on, so that a push reads the answer instead of
# working it out again. gate.sh writes the record and the pre-push hook reads it.
#
# A commit and not only its files, because a check may read the history too.
#
# Sourced from the repository root. POSIX sh, because husky runs the hook as
# `sh -e`, and that sh is dash on Debian and Ubuntu.

gate_record=.cnx/gate-passed

# What differs here from the commit that is checked out. Untracked files count
# even where git is set to hide them: a check reads one like any other file.
uncommitted_changes() {
  git status --porcelain --untracked-files=normal
}

# The commit that is checked out, or nothing when the files here differ from it.
checked_out_commit() {
  # A git that fails prints nothing either, and that is not a clean tree.
  uncommitted="$(uncommitted_changes)" || return 0
  [ -z "$uncommitted" ] || return 0
  git rev-parse --verify --quiet HEAD || true
}

gate_has_passed() {
  [ -n "$1" ] && [ -f "$gate_record/$1" ]
}

# When a new run starts, its answer is the one that counts.
forget_gate_pass() {
  [ -z "$1" ] || rm -f "$gate_record/$1"
}

# Record the commit a run started on, if that is still what is here.
record_gate_pass() {
  if [ -z "$1" ] || [ "$(checked_out_commit)" != "$1" ]; then
    echo "Not recorded for a push: the files were not one commit from start to end."
    return 0
  fi
  mkdir -p "$gate_record" && : >"$gate_record/$1" &&
    echo "Recorded: a push of $1 does not run the gate again."
}
