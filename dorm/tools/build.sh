#!/bin/sh
# 打包要上線的檔案到 dorm/dist（只放網頁需要的，不放 raw 原圖、工具、測試）
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/assets
cp index.html dist/ && cp -r css js dist/
cp -r assets/chars assets/places dist/assets/
echo "dist 準備好了：$(du -sh dist | cut -f1)"
