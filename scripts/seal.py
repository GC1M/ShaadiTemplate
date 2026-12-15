# Makes the Maroon Seal wax seal for a couple: python3 scripts/seal.py <frames dir with t0.2.png> public/site-art/seal J R
import sys, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
S,O,A,B=sys.argv[1:5]
e=cv2.imread(f'{S}/t0.2.png').astype(np.float32)
cx,cy,R=354,648,118
crop=e[cy-R:cy+R, cx-R:cx+R]
K=3  # work at 3x
crop=cv2.resize(crop,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC)
hole=np.zeros(crop.shape[:2],np.uint8)
for (px,py) in [(192,178),(530,503)]: cv2.circle(hole,(px,py),48,255,-1)
crop=cv2.inpaint(np.clip(crop,0,255).astype(np.uint8),hole,20,cv2.INPAINT_NS).astype(np.float32)
# the old letter's serif touched the rim at the top left: patch that stretch of rim with the rim a little round from it
_c=(118.0*K,119.5*K); _yy,_xx=np.mgrid[:crop.shape[0],:crop.shape[1]]
_a=np.degrees(np.arctan2(_yy-_c[1],_xx-_c[0])); _d=np.hypot(_xx-_c[0],_yy-_c[1])
for lo,hi,rot in [(-150,-112,-35),(30,62,35)]:
    M=cv2.getRotationMatrix2D(_c,rot,1.0); rotd=cv2.warpAffine(crop,M,crop.shape[1::-1],flags=cv2.INTER_CUBIC)
    sec=np.clip(np.minimum(_a-lo,hi-_a)/6,0,1)*((_d>103.5*K*0.6)&(_d<103.5*K*1.02))
    crop=crop*(1-sec[...,None])+rotd*sec[...,None]
N=crop.shape[0]; ccx,ccy,r=118.0*K,119.5*K,103.5*K
yy,xx=np.mgrid[:N,:N].astype(np.float32); d=np.hypot(xx-ccx,yy-ccy)
# the flat face: a smooth plane fitted to the clean ring just inside the raised rim
ring=(d>r*0.60)&(d<r*0.69)
ang=np.degrees(np.arctan2(yy-ccy,xx-ccx))
ring&=~(((ang>-170)&(ang<-120))|((ang>15)&(ang<60)))  # where the old letters touched the rim
Xs=np.stack([xx[ring],yy[ring],np.ones(ring.sum())],1)
face=np.zeros_like(crop)
for ch in range(3):
    coef,*_=np.linalg.lstsq(Xs,crop[...,ch][ring],rcond=None)
    face[...,ch]=xx*coef[0]+yy*coef[1]+coef[2]
inner=np.clip((r*0.715-d)/(r*0.03),0,1)[...,None]
base=crop*(1-inner)+face*inner
# letters: raised in the same wax, lit from the top left
F='/System/Library/Fonts/Supplemental/Bodoni 72.ttc'
img=Image.new('L',(N,N),0); dr=ImageDraw.Draw(img)
fs=int(r*1.16)
f=ImageFont.truetype(F,fs,index=0)
def put(ch,x,y):
    bb=dr.textbbox((0,0),ch,font=f); dr.text((x-bb[0],y-bb[1]),ch,font=f,fill=255,stroke_width=4,stroke_fill=255); return bb
ba=dr.textbbox((0,0),A,font=f); bbB=dr.textbbox((0,0),B,font=f)
wa,ha=ba[2]-ba[0],ba[3]-ba[1]; wb,hb=bbB[2]-bbB[0],bbB[3]-bbB[1]
ov=0.22*min(wa,wb)  # the letters overlap a little, as a monogram
tw=wa+wb-ov; th=max(ha,hb)
x0=ccx-tw/2; y0=ccy-th/2+r*0.02
put(A,x0,y0+(th-ha)); put(B,x0+wa-ov,y0+(th-hb))
m=np.asarray(img).astype(np.float32)/255
h=cv2.GaussianBlur(m,(0,0),2.2*K/3*1.0)
gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=5); gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=5)
light=-(gx*-0.7+gy*-0.7)  # light from the top left
light/= (np.abs(light).max()+1e-6)
shade=1+light[...,None]*0.42
out=base*(1-m[...,None]*0.0)
out=out*shade
# soft contact shadow to the bottom right of the letters
sh=cv2.GaussianBlur(np.roll(np.roll(m,int(2*K),0),int(2*K),1),(0,0),2*K)
out=out*(1-0.12*np.clip(sh-m,0,1)[...,None])
out=np.clip(out,0,255).astype(np.uint8)
a=np.clip((r+2*K-d)/(1.5*K),0,1)*255
out=cv2.resize(np.dstack([out,a.astype(np.uint8)]),(N*2//K,N*2//K),interpolation=cv2.INTER_AREA)
cv2.imwrite(f'{O}/seal-{A}{B}.webp',out,[cv2.IMWRITE_WEBP_QUALITY,92])
cv2.imwrite(f'{S}/seal-new.png',out[...,:3])
