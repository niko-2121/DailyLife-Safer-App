import json,subprocess,time,os
A=json.load(open('sel.json')); bad=0
for i,c in enumerate(A):
    f=f"det/{c['id']}.html"
    if os.path.exists(f): continue
    for t in range(2):
        r=subprocess.run(['curl','-sS','--compressed','-m','40','-w','%{http_code}','-o',f,'https://novanest.ch/de/projets-neufs/projets/'+c['id']],capture_output=True,text=True)
        time.sleep(1.2)
        if r.stdout=='200': bad=0; break
        os.path.exists(f) and os.remove(f); print('FEHLER',c['name'],r.stdout,flush=True); bad+=1; time.sleep(30)
    if bad>=6: print('STOP'); break
print('fertig',len(os.listdir('det')),'von',len(A))
