#!/bin/sh
# Copies the production build to /tmp/site/my-expenses (served at http://127.0.0.1:4173/my-expenses/).
set -e
mkdir -p /tmp/site
if [ -d /tmp/site/my-expenses ]; then rm -r /tmp/site/my-expenses; fi
cp -r dist /tmp/site/my-expenses
echo "copied"
