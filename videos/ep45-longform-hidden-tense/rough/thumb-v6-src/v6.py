src=open('v5.py',encoding='utf8').read(); exec(src[:src.index('P={')])
css=css.replace('</style>','.bar{position:absolute;bottom:0;height:116px;display:flex;align-items:center;justify-content:flex-start;gap:16px;padding-left:28px;font:76px/1 H;color:#fff;white-space:nowrap;padding-bottom:4px}</style>')
X='<svg style="position:static" width=66 height=66 viewBox="0 0 74 74" fill=none stroke="#fff" stroke-width=17 stroke-linecap=round><path d="M12 12L62 62M62 12L12 62"/></svg>'
O='<svg style="position:static" width=66 height=66 viewBox="0 0 78 78" fill=none stroke="#fff" stroke-width=15><circle cx=39 cy=39 r=29 /></svg>'
bars=f'<div class=bar style="left:0;width:640px;background:#D3121F">한국에선 오답{X}</div><div class=bar style="left:640px;width:640px;background:#0A4DFF">미국에선 정답{O}</div>'
def big(s,y,z): return t(s,0,y,z,'','--s:30px;width:1280px;text-align:center;letter-spacing:-4px')
def cup(f): return bg(f).replace('style="','style="filter:brightness(1.16) saturate(1.12);')+t('스<span style="color:#D3121F">따</span>벅스',30,26,214,'','color:#111;-webkit-text-stroke:0;filter:none;letter-spacing:-4px')+wave(40,254,15,13).replace('width=1280 height=720','width=470 height=720')+'<div style="position:absolute;left:0;bottom:0;height:176px;width:850px;background:#111;clip-path:polygon(0 0,100% 0,95% 100%,0 100%)"></div>'+t('오타 아닙니다',34,562,142,'','-webkit-text-stroke:0;filter:none')
P={
'a':bg('b6-tv.jpg',0,-100)+t('미드 자막 끄려면',18,424,124,'','--s:14px;transform:rotate(-1.6deg)')+'<div style="position:absolute;left:0;right:0;bottom:0;height:140px;background:#FFE100"></div>'+t('이 소리 규칙 2개부터',30,590,124,'','color:#111;-webkit-text-stroke:0;filter:none'),
'b':bg('b6-sticker.jpg')+t('콩글리시',428,326,164,'','color:#111;-webkit-text-stroke:0;filter:none;letter-spacing:-6px')+t('티 빼는 <span class=y>규칙 2개</span>',34,548,158),
'c':bg('b6-shh.jpg')+t("'피플'이라고 배우셨죠?",44,24,78,'','font-family:W;-webkit-text-stroke:0;color:#fff;filter:none')+t('학교에선<br>못 들어 본',38,120,146,'','--s:14px;line-height:1.02')+t('영어 소리<br>규칙 2개',38,420,146,'y','--s:14px;line-height:1.02'),
'd':cup('b6-barista-p.jpg'),'d2':cup('b6-nologo-p.jpg'),
'e':bg('bg-spy.jpg')+big('스<span class=y>빠</span>이',372,246)+bars,
'f':bg('bg-judges.jpg')+big('스<span class=y>따</span>벅스',384,226)+bars,
}
for k,v in P.items(): open(f'v6/{k}.html','w',encoding='utf8').write(css+v)
