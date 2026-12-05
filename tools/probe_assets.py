from PIL import Image
import numpy as np, glob, os
for f in sorted(glob.glob(r"E:\Project\shanhai\assets\**\*.png", recursive=True)):
    im = Image.open(f); a = np.array(im.convert("RGBA"))
    al = a[...,3]
    print(os.path.relpath(f, r"E:\Project\shanhai\assets"), im.mode, "alpha0=%.2f alpha255=%.2f" % ((al==0).mean(), (al==255).mean()), "corner", a[2,2].tolist(), a[a.shape[0]//2, 5].tolist())
