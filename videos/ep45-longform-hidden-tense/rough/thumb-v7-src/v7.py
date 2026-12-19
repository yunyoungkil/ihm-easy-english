import os
src=open('v5.py',encoding='utf8').read(); exec(src[:src.index('P={')])
N='-webkit-text-stroke:0;filter:none;'
P={
# 가: 눈을 가린 자막 줄을 뜯는다 (초록)
'ga':bg('b7-blindfold-p.jpg')+t('미드 자막 끄려면',24,278,115,'',N+'letter-spacing:-5px;word-spacing:-8px')+t('규칙',22,410,158,'','--s:24px')+t('2개부터',22,556,158,'','--s:24px'),
# 나: 자막 줄을 격파한다 (주황)
'na':bg('b7-chop.jpg')+t('미드',196,366,156,'',N+'transform:rotate(8.5deg)')+t('자막',780,370,156,'',N+'transform:rotate(-7.5deg)')+t('끄려면 규칙 2개부터',26,574,136,'','--s:26px'),
# 다: 자막만 내려다보는 눈 (분홍)
'da':bg('b7-eyes.jpg',0,-60)+'<div style="position:absolute;left:0;right:0;bottom:0;height:301px;background:#000"></div>'+t('미드 자막 끄려면',30,432,142,'',N)+t('규칙 2개부터',30,572,142,'y',N),
# 13번: 칠판만 밝게
'shh':bg('b7-shh.jpg')+t("'피플'이라고 배우셨죠?",44,24,78,'','font-family:W;-webkit-text-stroke:0;color:#fff;filter:none')+t('학교에선<br>못 들어 본',38,120,146,'','--s:18px;line-height:1.02')+t('영어 소리<br>규칙 2개',38,420,146,'y','--s:18px;line-height:1.02'),
}
for k,v in P.items(): open(f'v7/{k}.html','w',encoding='utf8').write(css+v)
b=open('board6.py',encoding='utf8').read()
T="아는 단어인데 왜 안 들릴까요? 스타벅스와 피플에 답이 있습니다"
i=b.index('items=['); j=b.index("c=''.join")
mini=b[:i]+f"""L=['']+['경쟁','8-가','경쟁','경쟁','8-나','경쟁','경쟁','8-다','경쟁']
def n(k): return ('v7/'+k+'.jpg',{T!r},us)
items=[comp('jeMIRXw-OT8'),n('ga'),comp('YazFSmDW66w'),comp('4_bhzE1r3Lw'),n('na'),comp('_RyM94YUoPs'),comp('p_7llCpMpC0'),n('da'),comp('4cBa8D9P96I')]
"""+b[j:].replace('<b>{i}</b>','<b>{L[i]}</b>').replace('board6.html','board7.html')
open('board7.py','w',encoding='utf8').write(mini)
