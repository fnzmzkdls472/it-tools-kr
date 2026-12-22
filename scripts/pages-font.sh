#!/bin/sh
# 새 화면에 쓰는 글자만 담은 작은 글꼴을 만든다. 글을 고쳐 새 글자가 생겼을 때만 돌린다.
# 준비: npm pack pretendard 로 받은 PretendardVariable.woff2 와 나눔명조 ExtraBold(ttf 나 woff2), python 패키지 fonttools 와 brotli
# 쓰는 법: scripts/pages-font.sh <Pretendard 파일> <나눔명조 파일>
set -e
cd "$(dirname "$0")/.."
node scripts/pages.mjs --chars > pages/font-chars.txt
printf '%s' ' !"#%&()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz{|}~‹›₩×÷' >> pages/font-chars.txt
python3 - "$1" "$2" <<'PY'
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
def make(src, out, text, family):
    font = TTFont(src)
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'calt', 'tnum', 'ccmp', 'locl', 'mark', 'mkmk']; o.hinting = False; o.name_IDs = ['*']; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(text=text); s.subset(font)
    # 두 글꼴은 SIL OFL 1.1 이다. 고친 판에는 원래 이름을 쓸 수 없어 이름을 바꾼다.
    for r in list(font['name'].names):
        if r.nameID in (1, 3, 4, 6, 16, 17, 21, 22, 25): font['name'].setName(family.replace(' ', '') if r.nameID in (6, 25) else family, r.nameID, r.platformID, r.platEncID, r.langID)
    font.flavor = 'woff2'; font.save(out)
make(sys.argv[1], 'pages/assets/font/sans.woff2', open('pages/font-chars.txt', encoding='utf-8').read(), 'TL Sans')
make(sys.argv[2], 'pages/assets/font/form.woff2', '거래명세서견적예시도장', 'TL Form')
PY
ls -l pages/assets/font
