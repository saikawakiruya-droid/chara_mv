#!/bin/sh
# Start the VOICEVOX engine inside WSL Ubuntu (installed by install_voicevox_wsl.sh).
# From Windows:  wsl -d Ubuntu -- sh <path to this file as /mnt/c/...>
# Windows reaches it at http://127.0.0.1:50021
DEST="${VOICEVOX_DIR:-$HOME/local_tts/voicevox_engine-0.26.1}"
RUN=$(find "$DEST" -maxdepth 3 -name run -type f | head -1)
if [ -z "$RUN" ]; then
  echo "VOICEVOX not found in $DEST. Run install_voicevox_wsl.sh first." >&2
  exit 1
fi
cd "$(dirname "$RUN")"
exec ./run --host 127.0.0.1 --port 50021
