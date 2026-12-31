"""Heights for every course, from the US Geological Survey's 3DEP elevation service. Run again whenever a course is added or redrawn.
Writes src/good-lies-app/heights.json: for each course a grid of heights every 20 m, in quarter feet above its lowest spot, two letters a square."""
import json, math, time, urllib.request, urllib.parse, os
from pathlib import Path
import numpy as np
from PIL import Image
SITE=str(Path(__file__).resolve().parent.parent/'src/good-lies-app')+'/'; URL='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?'
R=6378137.0; STEP=20.0
C=json.load(open(SITE+'courses.json')); out={}; os.makedirs('/tmp/good-lies-heights',exist_ok=True)
def pts(a): return [(a[i],a[i+1]) for i in range(0,len(a),2)]
seen=set()
for c in C:
    key=c.get('pic') or c['id']
    if key in seen: continue
    seen.add(key); same=[x for x in C if (x.get('pic') or x['id'])==key]
    lat,lon=c['ll']; k=math.cos(math.radians(lat)); mx=math.radians(lon)*R; my=math.log(math.tan(math.pi/4+math.radians(lat)/2))*R
    P=[p for x in same for h in x['holes'] for p in pts(h['line'])]; im=c['img']
    if P and all(x['holes'] and x['full'] for x in same): x0,x1=min(p[0] for p in P)-90,max(p[0] for p in P)+90; y0,y1=min(p[1] for p in P)-90,max(p[1] for p in P)+90
    else: x0,x1=im['x'],im['x']+im['w']; y0,y1=im['y']-im['h'],im['y']
    x0,x1=max(x0,im['x']-20),min(x1,im['x']+im['w']+20); y0,y1=max(y0,im['y']-im['h']-20),min(y1,im['y']+20)
    w=int(math.ceil((x1-x0)/STEP))+1; h=int(math.ceil((y1-y0)/STEP))+1
    # cell centres sit exactly on the grid points
    bx=[mx+(x0-STEP/2)/k, my+(y0-STEP/2)/k, mx+(x0+(w-.5)*STEP)/k, my+(y0+(h-.5)*STEP)/k]; f=f'/tmp/good-lies-heights/{key}.tif'
    if not os.path.exists(f) or Image.open(f).size!=(w,h):
        q=dict(bbox=','.join(f'{v:.3f}' for v in bx),bboxSR=3857,imageSR=3857,size=f'{w},{h}',format='tiff',pixelType='F32',interpolation='RSP_BilinearInterpolation',f='image')
        for t in range(4):
            try:
                d=urllib.request.urlopen(URL+urllib.parse.urlencode(q),timeout=60).read()
                if d[:2] not in (b'II',b'MM'): raise ValueError(d[:200])
                open(f,'wb').write(d); break
            except Exception as e:
                print(key,'try',t,str(e)[:160],flush=True); time.sleep(3*(t+1))
        else: continue
    a=np.array(Image.open(f)).astype(float); assert a.shape==(h,w),(key,a.shape,h,w); a=a[::-1]*3.28084   # south row first, in feet
    bad=(a<-1000)|(a>15000); 
    if bad.any(): print(key,'missing cells',int(bad.sum())); a[bad]=np.median(a[~bad])
    b=a.min(); v=np.clip(np.round((a-b)*4),0,8099).astype(int).ravel(); out[key]=dict(x=round(x0,1),y=round(y0,1),s=STEP,w=w,h=h,b=int(round(b)),d=''.join(chr(35+n//90)+chr(35+n%90) for n in v))
json.dump(out,open(SITE+'heights.json','w'),separators=(',',':')); print(len(out),'courses',os.path.getsize(SITE+'heights.json')//1024,'KB')
