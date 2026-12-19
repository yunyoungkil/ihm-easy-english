css='''<meta charset=utf8><style>@font-face{font-family:H;src:url(../BlackHanSans-Regular.ttf)}@font-face{font-family:W;src:url(../Gaegu-Bold.ttf)}@font-face{font-family:G;src:url(../GothicA1-Black.ttf)}
*{margin:0;padding:0;box-sizing:border-box}body{width:1280px;height:720px;overflow:hidden;position:relative;background:#111}
.b{position:absolute;background-size:100% 100%}.t{position:absolute;white-space:nowrap;font-family:H;line-height:1;color:#fff;-webkit-text-stroke:var(--s,22px) #0d0d0d;paint-order:stroke fill;filter:drop-shadow(0 8px 10px rgba(0,0,0,.55))}
.y{color:#FFD21F}.r{color:#FF3B2B}svg{position:absolute;left:0;top:0}</style>'''
def bg(f,x=0,y=0,w=1280,h=720): return f'<div class=b style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background-image:url(../{f})"></div>'
def t(s,x,y,z,c='',st='',right=False): return f'<div class="t {c}" style="{"right" if right else "left"}:{x}px;top:{y}px;font-size:{z}px;{st}">{s}</div>'
def wave(x,y,n,sw=12): return f'<svg width=1280 height=720 fill=none><path d="M{x} {y} q15 -26 30 0'+' t30 0'*(n-1)+f'" stroke="#FF2A1A" stroke-width={sw} stroke-linecap=round /></svg>'
P={
'a':bg('bg-remote.jpg')+t('글자로 보면 다 아는 단어',40,22,62,'','--s:14px')+t('미드 자막 끄려면',34,92,152)+t('이 소리 규칙 2개부터',34,570,138,'y'),
'b':bg('bg-sticker.jpg')+t('스파이? 피플? 스타벅스?',26,26,64,'','--s:14px',True)+t('콩글리시',528,428,116,'','color:#111;-webkit-text-stroke:0;filter:none;letter-spacing:-2px;transform:rotate(4deg) skewY(-1deg)')+t('티 빼는 <span class=y>규칙 2개</span>',34,556,150),
'c':bg('bg-shh.jpg')+t("'피플'이라고<br>배우셨죠?",52,132,82,'','font-family:W;-webkit-text-stroke:0;color:#F3F6EE;line-height:1.1;transform:rotate(-3deg);filter:none')+t('학교에선 못 들어 본',34,452,124)+t('영어 소리 규칙 2개',34,580,132,'y'),
'd':bg('bg-cup.jpg',-200,0,1664,936)+t('스따<br>벅스',140,206,192,'','font-family:H;color:#141414;-webkit-text-stroke:0;filter:none;line-height:1.2;letter-spacing:-4px;transform:rotate(-2deg)')+wave(146,428,12,10)+wave(154,660,9,10)+t('오타 아닙니다',30,566,142,'y','',True),
'e':bg('bg-spy.jpg')+t('한국에선<br><span class=r>오답 ✕</span>',24,24,92,'','--s:18px;line-height:1.04')+t('미국에선<br><span class=y>정답 ◯</span>',24,24,92,'','--s:18px;line-height:1.04',True)+t('스<span class=y>빠</span>이',0,430,280,'','--s:30px;width:1280px;text-align:center;letter-spacing:-4px'),
'f':bg('bg-judges.jpg',0,78)+bg('bg-judges-top.jpg',0,0,1280,80)+t('한국에선 <span class=r>오답</span>',36,16,92,'','--s:18px')+t('미국에선 <span class=y>정답</span>',36,16,92,'','--s:18px',True)+t('스<span class=y>따</span>벅스',0,462,262,'','--s:30px;width:1280px;text-align:center;letter-spacing:-4px'),
}
for k,v in P.items(): open(f'v5/{k}.html','w',encoding='utf8').write(css+v)
