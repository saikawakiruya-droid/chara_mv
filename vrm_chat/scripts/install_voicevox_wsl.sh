#!/bin/sh
# Install the VOICEVOX engine (Linux CPU build) inside WSL Ubuntu.
# Run it yourself in the Ubuntu terminal (sudo asks for your password):
#   sh <path to this file as /mnt/c/...>
# Windows tar cannot create the archive's symlinks, so it is extracted inside WSL.
set -e
ARCHIVE="${VOICEVOX_ARCHIVE:-/mnt/d/WorkSpaceclaude_code/local_tts/voicevox_engine-linux-cpu-x64-0.26.1.7z.001}"
DEST="$HOME/local_tts/voicevox_engine-0.26.1"

if ! command -v 7z >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y 7zip
fi

if [ -x "$DEST/linux-cpu-x64/run" ]; then
  echo "already installed: $DEST"
  exit 0
fi

rm -rf "$DEST.part"
mkdir -p "$DEST.part"
7z x -y -o"$DEST.part" "$ARCHIVE" >/dev/null
rm -rf "$DEST"
mv "$DEST.part" "$DEST"
RUN=$(find "$DEST" -maxdepth 3 -name run -type f | head -1)
echo "installed: $RUN"
