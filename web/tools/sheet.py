import sys; from PIL import Image
o, cols, *f = sys.argv[1:]; ims = [Image.open(x).convert('RGB') for x in f]; c = int(cols); w, h = ims[0].size
s = Image.new('RGB', (w * c, h * ((len(ims) + c - 1) // c)))
for i, im in enumerate(ims): s.paste(im.resize((w, h)), (w * (i % c), h * (i // c)))
if s.width > 1900: s = s.resize((1900, int(s.height * 1900 / s.width)), Image.LANCZOS)
s.save(o, quality=90)
