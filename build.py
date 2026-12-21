# src/worker-kaynak.js + public/index.html -> src/worker.js (tek dosya, panele yapıştırılabilir)
import json
k=open('src/worker-kaynak.js').read(); h=open('public/index.html').read()
open('src/worker.js','w').write(k+"\n// ---- sayfa (public/index.html'den üretildi) ----\nconst SAYFA = "+json.dumps(h, ensure_ascii=False)+";\n")
