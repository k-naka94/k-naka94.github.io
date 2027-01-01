"""Makes a pretend Fujifilm card from a folder of photos: python3 card.py PHOTOS CARD"""
import piexif,io,struct,glob,os,sys
from PIL import Image
src=sorted(glob.glob(sys.argv[1]+'/*.jpg')); src=[s for s in src if '-1000' not in s]
out=sys.argv[2]+'/DCIM/102_FUJI'; os.makedirs(out,exist_ok=True)
films=[0x600,0x800,0xB00,0x200]
def fuji(film):
    # FUJIFILM note with one tag 0x1401
    return b'FUJIFILM'+struct.pack('<I',12)+struct.pack('<H',1)+struct.pack('<HHIHH',0x1401,3,1,film,0)+struct.pack('<I',0)
n=4210
days=['2026:12:27','2026:12:28','2026:12:30','2026:12:31']
for i in range(26):
    im=Image.open(src[i%len(src)]).convert('RGB')
    if i>=len(src): im=im.crop((im.width//6,im.height//6,im.width*5//6,im.height*5//6))
    turn=1
    if im.height>im.width and i%2: im=im.rotate(90,expand=True); turn=6     # stored sideways
    d=days[min(3,i//7)]; t=f'{d} {9+i%7:02d}:{(i*7)%60:02d}:{i:02d}'
    th=im.copy(); th.thumbnail((160,120)); c=Image.new('RGB',(160,120)); c.paste(th,((160-th.width)//2,(120-th.height)//2)); b=io.BytesIO(); c.save(b,'JPEG',quality=70)
    ex={'0th':{271:b'FUJIFILM',272:b'X100VI',274:turn,306:t.encode()},
        'Exif':{0x9003:t.encode(),0x9004:t.encode(),0x829A:(1,[250,60,1000,15][i%4]),0x829D:([20,28,56][i%3],10),0x8827:[125,400,1600][i%3],0x920A:(23,1),0xA002:im.width,0xA003:im.height,0x927C:fuji(films[i%4])},
        '1st':{0x0103:6},'thumbnail':b.getvalue()}
    f=io.BytesIO(); im.save(f,'JPEG',quality=90,exif=piexif.dump(ex)); j=f.getvalue()
    open(f'{out}/DSCF{n+i}.JPG','wb').write(j)
    if i%3!=2:
        h=bytearray(160); h[:16]=b'FUJIFILMCCD-RAW '; h[84:92]=struct.pack('>II',160,len(j))
        open(f'{out}/DSCF{n+i}.RAF','wb').write(bytes(h)+j+os.urandom(300000))
os.makedirs(sys.argv[2]+'/DCIM/Camera',exist_ok=True); Image.open(src[0]).save(sys.argv[2]+'/DCIM/Camera/PXL_1.jpg')
open(out+'/DSCF4300.MOV','wb').write(os.urandom(100000))
