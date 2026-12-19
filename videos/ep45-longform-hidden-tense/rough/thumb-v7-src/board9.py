import json,html
H='C:/Users/yunyo/Downloads/project/data/youtube/competitor-hub-v2/items/'
def comp(v):
    j=json.load(open(H+v+'.json',encoding='utf8'));r=j['ratio']['outlierRatio'];c=j['stats']['viewCount']
    return ('comp/'+v+'.jpg',j['title'],f"{j['channelTitle']} · 조회 {round(c/1e4)}만 · 평소의 {round(r)}배")
us='이해하면 쉬운영어 · 새 영상'
T1='스타벅스보다 스따벅스가 원어민 소리에 가깝습니다. 피플은 피쁠'
def u(k,x): return ('v6/'+k+'.jpg',x,us)
items=[comp('_RyM94YUoPs'),u('d',T1),comp('p_7llCpMpC0'),
u('b','스타벅스, 글자대로 읽으면 콩글리시입니다. P와 T는 이 두 자리에서만 바꿔 보세요'),comp('jeMIRXw-OT8'),u('e',"'스빠이'라고 쓰면 틀리지만, 원어민 소리는 이쪽에 가깝습니다"),
comp('4_bhzE1r3Lw'),('v7/ga.jpg','아는 단어인데 왜 안 들릴까요? 스타벅스와 피플에 답이 있습니다',us),comp('YazFSmDW66w'),
comp('0VjYs9FE8R0'),comp('HsO2Oi6QBvI'),u('f',T1),
('v7/shh.jpg','피플, 스타벅스를 글자대로 읽고 계셨다면 들어 보세요',us),comp('Y6u-UKWKFiU'),comp('4cBa8D9P96I')]
c=''.join(f'<div class=c><div class=t style="background-image:url({a})"></div><h3><b>{i}</b>{html.escape(t)}</h3><p>{html.escape(m)}</p></div>' for i,(a,t,m) in enumerate(items,1))
open('board9.html','w',encoding='utf8').write('<meta charset=utf8><style>@font-face{font-family:P;src:url(IBMPlexSansKR-Bold.ttf)}@font-face{font-family:M;src:url(IBMPlexSansKR-Medium.ttf)}*{margin:0;box-sizing:border-box}body{width:1500px;padding:32px;background:#fff;display:grid;grid-template-columns:repeat(3,1fr);gap:30px 34px}.t{aspect-ratio:16/9;border-radius:12px;background-size:cover;background-position:center}h3{font:21px/1.4 M;color:#0f0f0f;margin:10px 2px 4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}b{font-family:P;background:#1B1C1E;color:#fff;border-radius:5px;padding:0 9px;margin-right:8px;font-size:17px}p{font:15px M;color:#606060;margin:0 2px}</style>'+c)
