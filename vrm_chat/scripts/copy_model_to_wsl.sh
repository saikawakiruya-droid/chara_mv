#!/bin/sh
# Copy the 7B GGUF from D:\ into the WSL filesystem (loads much faster than /mnt/d).
# Each part is written as *.part and renamed only after its SHA-256 matches,
# so start_llm_wsl.sh never picks up a half-copied model.
set -e
SRC=/mnt/d/WorkSpaceclaude_code/local_llm/models
DST="$HOME/local_llm/models"
mkdir -p "$DST"
cd "$DST"
rm -f ./*.part

copy_one() {
  name="$1"
  sum="$2"
  if [ -f "$name" ]; then echo "skip $name (already there)"; return 0; fi
  dd if="$SRC/$name" of="$name.part" bs=1M status=none
  echo "$sum  $name.part" | sha256sum -c --quiet
  mv "$name.part" "$name"
  echo "ok $name"
}

# Part 2 first: start_llm_wsl.sh switches to the WSL copy when part 1 exists.
copy_one qwen2.5-7b-instruct-q4_k_m-00002-of-00002.gguf 539cf93f78e887edea1c04e2d7d8cdaca9d01dae9c9025bcb8accbe29df3d72a
copy_one qwen2.5-7b-instruct-q4_k_m-00001-of-00002.gguf dfce12e3862a5283ccfb88221b48480e58745165de856439950d0f22590580db
