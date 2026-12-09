import cv2, numpy as np, subprocess, sys
from pathlib import Path
base=Path(sys.argv[1]); out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
def region(a,x0,y0,x1,y1):
 h,w=a.shape[:2];return (round(x0*w),round(y0*h),round(x1*w),round(y1*h))
def names(a):
 b=a.copy();h,w=a.shape[:2]
 for rect in [(0.026,.405,.285,.585),(.775,.405,.977,.585)]:
  x0,y0,x1,y1=region(a,*rect);r=b[y0:y1,x0:x1];n,m=r.shape[:2];pad=max(8,round(h*.012))
  top=np.median(a[y0-pad:y0,x0:x1],axis=0);bot=np.median(a[y1:y1+pad,x0:x1],axis=0)
  t=np.linspace(0,1,n)[:,None,None];fill=top[None,:,:]*(1-t)+bot[None,:,:]*t
  alpha=np.minimum(np.clip(np.minimum(np.arange(n),np.arange(n)[::-1])/pad,0,1)[:,None],np.clip(np.minimum(np.arange(m),np.arange(m)[::-1])/pad,0,1)[None,:])[...,None]
  r[:]=np.rint(r*(1-alpha)+fill*alpha).clip(0,255).astype(np.uint8)
 return b
def statmask(a,hero):
 x0,y0,x1,y1=region(a,*((.615,.10,.987,.89) if hero=='jason' else (.009,.10,.385,.89)))
 crop=a[y0:y1,x0:x1];g=cv2.cvtColor(crop,cv2.COLOR_BGR2GRAY);kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13));hi=cv2.morphologyEx(g,cv2.MORPH_TOPHAT,kernel);lo=cv2.morphologyEx(g,cv2.MORPH_BLACKHAT,kernel);m=np.uint8((hi>5)|(lo>7))*255;m=cv2.dilate(m,np.ones((5,5),np.uint8));mask=np.zeros(a.shape[:2],np.uint8);mask[y0:y1,x0:x1]=m;return mask
def main():
 poster=cv2.imread(str(base/'intro-hd.jpg'));assert poster is not None;cv2.imwrite(str(out/'intro-clean.jpg'),names(poster),[cv2.IMWRITE_JPEG_QUALITY,96])
 for hero in ['jason','lucia']:
  c=cv2.VideoCapture(str(base/f'intro-to-{hero}.mp4'));fps=c.get(cv2.CAP_PROP_FPS);frames=[]
  while True:
   ok,a=c.read()
   if not ok:break
   frames.append(a)
  c.release();assert frames;h,w=frames[0].shape[:2];mask=statmask(frames[-1],hero);print(hero,len(frames),'mask',np.mean(mask>0),flush=True)
  proc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r',str(fps),'-i','-','-an','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(out/f'intro-clean-to-{hero}.mp4')],stdin=subprocess.PIPE)
  for i,a in enumerate(frames):
   if i>= (5 if hero=='jason' else 7): a=cv2.inpaint(a,mask,4,cv2.INPAINT_TELEA)
   if i<= (9 if hero=='jason' else 11): a=names(a)
   proc.stdin.write(a.tobytes())
  proc.stdin.close();assert proc.wait()==0
  subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/f'intro-clean-to-{hero}.mp4'),'-vf','reverse','-an','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(out/f'{hero}-to-clean-intro.mp4')],check=True)
if __name__=='__main__':main()
