# Uebersicht: volle Groesse und 50 % (Handy-Eindruck)
import sys
from PIL import Image
S='C:/Users/ThinkPad/AppData/Local/Temp/claude/s/113325321476/scratchpad/'
for n in sys.argv[1:]:
    im=Image.open(f'../{n}.png').convert('RGB')
    im.resize((im.width//2,im.height//2),Image.LANCZOS).save(S+f'v6-{n}-50.png')
