#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${NOTES_REPO_URL:-https://github.com/ravirajkarn/Notes.git}"
NOTES_BRANCH="${NOTES_BRANCH:-main}"
TARGET_DIR="${NOTES_DIR:-src/content/notes}"

if [ -d "$TARGET_DIR/.git" ]; then
  git -C "$TARGET_DIR" pull --ff-only
else
  mkdir -p "$(dirname "$TARGET_DIR")"
  git clone --depth 1 --branch "$NOTES_BRANCH" "$REPO_URL" "$TARGET_DIR"
fi
