#!/bin/bash
# Long enough to hit Kill on stage. Safe: stdout only, no file writes.
set -euo pipefail
echo "slow-task start"
for i in $(seq 1 90); do
  echo "tick $i / 90"
  sleep 1
done
echo "slow-task done"
