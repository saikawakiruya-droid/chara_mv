#!/bin/sh
# 検証用の VRM(three-vrm のサンプル、pixiv Inc.、再配布・改変可)を public/models/ に取ってくる。
set -e
cd "$(dirname "$0")/../public"
mkdir -p models
curl -sSL -o models/VRM1_Constraint_Twist_Sample.vrm \
  https://raw.githubusercontent.com/pixiv/three-vrm/v3.5.5/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm
echo "saved: public/models/VRM1_Constraint_Twist_Sample.vrm"
