#!/bin/sh
# Run only from a dedicated clean preview checkout. Never update main.
set -eu
cd "$(dirname "$0")/.."
branch=feat/akin-pracas-rfq
test "$(git branch --show-current)" = "$branch"
test -z "$(git status --porcelain)"
git pull --ff-only origin "$branch"
python3 scripts/salvador.py
python3 -m unittest discover -s tests -p test_salvador.py
if ! git diff --quiet -- data/salvador.json; then
 git commit -m 'Atualiza boletins SDE-BA em revisão' -- data/salvador.json
fi
git push origin "HEAD:refs/heads/$branch"
