#!/usr/bin/env bash
# Changes the big E logo on the home and name pages, then puts it online.
#   bash switch-logo.sh 2    Metallic
#   bash switch-logo.sh 3    Spotlight
#   bash switch-logo.sh 4    Metallic Spotlight
set -euo pipefail
cd "$(dirname "$0")"
case "${1:-}" in
  2) to=metallic ;;
  3) to=spotlight ;;
  4) to=stage ;;
  *) echo "Type 2 for Metallic, 3 for Spotlight or 4 for Metallic Spotlight: bash switch-logo.sh 2"; exit 1 ;;
esac
perl -pi -e "s#img/mark-(metallic|spotlight|stage)\.webp#img/mark-$to.webp#g" index.html name.html
if git diff --quiet -- index.html name.html; then echo "The $to logo is already on."; exit 0; fi
git commit -qm "Use the $to logo" -- index.html name.html
git push -q origin HEAD
echo "Switched to the $to logo. The site updates in a minute or two."
