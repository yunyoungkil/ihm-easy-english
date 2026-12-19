# 칠판(초록빛 어두운 부분)만 골라 밝은 초록으로 올린다. 사람·양복은 그대로.
import numpy as np
from PIL import Image, ImageFilter
im=Image.open('b6-shh.jpg').convert('RGB'); a=np.asarray(im).astype(float); R,G,B=a[...,0],a[...,1],a[...,2]
sm=np.asarray(im.filter(ImageFilter.GaussianBlur(4))).astype(float)
m=np.clip((sm[...,1]-sm[...,0]-5)/9,0,1)*np.clip((sm[...,1]-sm[...,2]+6)/6,0,1)
yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]
m=np.where((xx<750)|((xx<888)&(yy<500))|((yy>385)&(yy<500)&(xx<935+(yy-385)*.35)),1.0,m)  # 사람 왼쪽은 전부 칠판(빛 반사 자리 포함)
M=Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(2)); m=np.asarray(M)/255.
L=(0.2126*R+0.7152*G+0.0722*B)/255.
T=np.array([22.,128.,84.]); k=(0.74+1.5*np.clip(L,0,.45))[...,None]
out=a*(1-m[...,None])+np.clip(T*k+18*np.clip(L-.2,0,1)[...,None],0,255)*m[...,None]
Image.fromarray(np.clip(out,0,255).astype('uint8')).resize((1280,720),Image.Resampling.LANCZOS).save('b7-shh.jpg',quality=95)
M.resize((640,360)).save('mask.jpg')
