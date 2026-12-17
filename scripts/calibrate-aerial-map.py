from PIL import Image,ImageOps
import cv2,numpy as np,json
Image.MAX_IMAGE_PIXELS=None
# Compare two drawn maps, using the aerial poster's shared coordinate frame only after validation.
def read(p):
    im=Image.open(p).convert('RGB')
    print(p, im.size)
    return im
old=read('assets/map/overview.webp')
pause=read('/tmp/vr-pause.png')
aerial=read('/tmp/vr-aerial.jpg')
def small(im):
    return np.array(ImageOps.contain(im,(1536,1536),Image.Resampling.LANCZOS))
a,b=small(old),small(pause)
print('SHAPES',a.shape,b.shape)
sift=cv2.SIFT_create(nfeatures=12000,contrastThreshold=.015)
def features(im):
    gray=cv2.cvtColor(im,cv2.COLOR_RGB2GRAY)
    return sift.detectAndCompute(gray,None)
ka,da=features(a);kb,db=features(b)
print('KEYPOINTS',len(ka),len(kb))
matches=cv2.BFMatcher().knnMatch(db,da,k=2)
good=[m for m,n in matches if m.distance<.78*n.distance]
print('MATCHES',len(good))
if len(good)>=8:
    src=np.float32([kb[m.queryIdx].pt for m in good])
    dst=np.float32([ka[m.trainIdx].pt for m in good])
    M,mask=cv2.estimateAffinePartial2D(src,dst,method=cv2.RANSAC,ransacReprojThreshold=3,maxIters=10000,confidence=.999)
    if M is not None:
        inliers=mask.ravel().astype(bool)
        err=np.linalg.norm(cv2.transform(src[inliers,None,:],M)[:,0,:]-dst[inliers],axis=1)
        print('CALIBRATION',json.dumps({'matrix':M.tolist(),'inliers':int(sum(inliers)),'total':len(good),'median_error':float(np.median(err)),'max_error':float(max(err)),'source_shape':b.shape[:2],'target_shape':a.shape[:2],'coverage':np.ptp(src[inliers],axis=0).tolist()}))
        ar=cv2.resize(np.array(ImageOps.contain(aerial,(1536,1536),Image.Resampling.LANCZOS)),(b.shape[1],b.shape[0]))
        warp=cv2.warpAffine(ar,M,(a.shape[1],a.shape[0]),borderValue=(14,35,47))
        Image.fromarray(warp).save('/tmp/vr-aligned.jpg',quality=90)
        Image.fromarray(cv2.addWeighted(a,.5,warp,.5,0)).save('/tmp/vr-alignment-preview.jpg',quality=90)
        Image.fromarray(cv2.addWeighted(a,.5,cv2.warpAffine(b,M,(a.shape[1],a.shape[0])),.5,0)).save('/tmp/vr-pause-alignment.jpg',quality=90)
else:
    print('Insufficient feature matches; do not enable new layer.')
