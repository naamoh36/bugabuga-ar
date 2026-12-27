#!/bin/sh
# ติดเลขรุ่นใหม่ให้ทุกไฟล์โค้ด มือถือที่เคยเปิดจะโหลดของใหม่ทันที รันก่อน commit ทุกครั้งที่แก้โค้ด
cd "$(dirname "$0")" || exit 1
V=$(date +%y%m%d%H%M%S)
for f in index.html app.js scene.js vision.js portrait.js group.js; do
  sed -E -i '' "s#(['\"](\./)?(app|scene|vision|portrait|group|config)\.js|\"style\.css)(\?v=[0-9]+)?(['\"])#\1?v=$V\5#g" "$f"
done
echo "$V"
