#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${NOTES_REPO_URL:-https://github.com/ravirajkarn/Notes.git}"
REQUESTED_BRANCH="${NOTES_BRANCH:-}"
NOTES_DIR="${NOTES_DIR:-src/content/notes}"

detect_remote_branch() {
  local symref=""
  if symref=$(git ls-remote --symref "$REPO_URL" HEAD 2>/dev/null); then
    local parsed=""
    parsed=$(printf '%s\n' "$symref" | awk '/^ref: refs\/heads\// { sub(/^refs\/heads\//, "", $2); print $2; exit }')
    if [ -n "$parsed" ]; then
      printf '%s' "$parsed"
      return 0
    fi
  fi

  if [ -d "$NOTES_DIR/.git" ]; then
    local origin_head=""
    if origin_head=$(git -C "$NOTES_DIR" symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null); then
      printf '%s' "${origin_head#origin/}"
      return 0
    fi
    local local_branch=""
    if local_branch=$(git -C "$NOTES_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null) && [ "$local_branch" != "HEAD" ]; then
      printf '%s' "$local_branch"
      return 0
    fi
  fi

  printf 'main'
}

resolve_sync_branch() {
  if [ -n "$REQUESTED_BRANCH" ]; then
    printf '%s' "$REQUESTED_BRANCH"
    return 0
  fi
  detect_remote_branch
}

handle_offline_fallback() {
  local reason="$1"
  if [ -d "$NOTES_DIR/.git" ] || { [ -d "$NOTES_DIR" ] && [ -n "$(find "$NOTES_DIR" -maxdepth 2 -name '*.md' 2>/dev/null | head -n 1)" ]; }; then
    echo "Warning: Notes sync failed (${reason}). Using existing cached notes in ${NOTES_DIR}." >&2
  else
    mkdir -p "$NOTES_DIR"
    echo "Warning: Notes sync failed (${reason}) and no cached notes exist. Created empty fallback directory at ${NOTES_DIR}." >&2
  fi
}

BRANCH=$(resolve_sync_branch)

if [ -d "$NOTES_DIR/.git" ]; then
  if git -C "$NOTES_DIR" fetch --depth 1 origin "$BRANCH"; then
    if [ -d "$NOTES_DIR/.git" ]; then
      git -C "$NOTES_DIR" checkout -B "$BRANCH" "origin/${BRANCH}" >/dev/null 2>&1 || true
      git -C "$NOTES_DIR" reset --hard "origin/${BRANCH}"
      git -C "$NOTES_DIR" clean -fd
    fi
  else
    handle_offline_fallback "unable to fetch ${REPO_URL} (${BRANCH})"
  fi
else
  mkdir -p "$(dirname "$NOTES_DIR")"
  TEMP_CLONE="${NOTES_DIR}.tmp.$$"
  rm -rf "$TEMP_CLONE"
  if git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$TEMP_CLONE"; then
    rm -rf "$NOTES_DIR"
    mv "$TEMP_CLONE" "$NOTES_DIR"
  else
    rm -rf "$TEMP_CLONE"
    handle_offline_fallback "unable to clone ${REPO_URL} (${BRANCH})"
  fi
fi
