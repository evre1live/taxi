import sys
from PIL import Image
out=sys.argv[1]; cols=int(sys.argv[2]); files=sys.argv[3:]
ims=[Image.open(f).convert('RGB') for f in files]
w,h=ims[0].size; tw=int(w*0.62); th=int(h*0.62)
rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(tw*cols,th*rows),(20,20,20))
for i,im in enumerate(ims): sheet.paste(im.resize((tw,th),Image.LANCZOS),((i%cols)*tw,(i//cols)*th))
sheet.save(out)
