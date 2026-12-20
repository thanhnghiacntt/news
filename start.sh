#!/bin/sh
set -eu
cd "$(dirname "$0")"
[ -f .env ] || cp .env.example .env
[ -x .venv/bin/python ] || python3 -m venv .venv
if ! cmp -s requirements.txt .venv/installed.txt; then
  .venv/bin/python -m pip install -r requirements.txt
  cp requirements.txt .venv/installed.txt
fi
exec .venv/bin/python run.py
