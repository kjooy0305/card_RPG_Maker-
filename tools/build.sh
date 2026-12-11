#!/bin/bash
# 사용: build.sh <버전>  — package.json·CE.VERSION 갱신 → electron-packager(win64) → 사용법.txt·기능목록 넣기 → 파이썬 zip (한글 파일명 보존)
set -e
VER=$1; [ -z "$VER" ] && { echo "버전을 주세요"; exit 1; }
cd "$(dirname "$0")/.."
python3 - "$VER" <<'PY'
import re,sys,json
v=sys.argv[1]
p='package.json'; d=json.load(open(p,encoding='utf8')); d['version']=v; open(p,'w',encoding='utf8').write(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
p='app/js/runtime/core.js'; s=open(p,encoding='utf8').read(); s=re.sub(r"CE\.VERSION = '[^']*'", "CE.VERSION = '%s'"%v, s); open(p,'w',encoding='utf8').write(s)
PY
rm -rf /tmp/lic_keep; cp -r dist/CardPixelEngine-win32-x64/licenses /tmp/lic_keep 2>/dev/null || true
npx electron-packager . CardPixelEngine --platform=win32 --arch=x64 --out=dist --overwrite --ignore='^/(dist|test|\.ipynb_checkpoints|.*\.zip)' --prune=true 2>&1 | tail -3
D=dist/CardPixelEngine-win32-x64
[ -d /tmp/lic_keep ] && cp -r /tmp/lic_keep $D/licenses
sed "s/__VER__/$VER/g" 사용법.src.txt | sed 's/$/\r/' > $D/사용법.txt
sed 's/$/\r/' 기능목록.txt > $D/기능목록.txt
sed 's/$/\r/' 카드손맛_말로표현하기.txt > $D/카드손맛_말로표현하기.txt
rm -f CardPixelEngine-win64-v*.zip
python3 - "$VER" <<'PY'
import zipfile,os,sys
v=sys.argv[1]; root='dist/CardPixelEngine-win32-x64'; out='CardPixelEngine-win64-v%s.zip'%v
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for dp,dn,fn in os.walk(root):
        for f in fn:
            full=os.path.join(dp,f); z.write(full, os.path.join('CardPixelEngine-win32-x64', os.path.relpath(full,root)))
print(out, os.path.getsize(out)//1048576,'MB')
PY
