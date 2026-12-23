import subprocess,re,time,os,sys
k=sys.argv[1]; n=1; seen=set()
while n<60:
    f=f'list/{k}_{n}.html'
    if not os.path.exists(f):
      for t in range(3):
        r=subprocess.run(['curl','-sS','--compressed','-m','40','-w','%{http_code}','-o',f,f'https://novanest.ch/de/projets-neufs/canton/{k}'+(f'?page={n}' if n>1 else '')],capture_output=True,text=True)
        time.sleep(1.5)
        if r.stdout=='200': break
        os.path.exists(f) and os.remove(f); print('FEHLER',n,r.stdout,flush=True); time.sleep(45)
      else: print('STOP',n); break
    h=open(f).read(); u=set(re.findall(r'/projets-neufs/projets/([0-9a-f]{8}-[0-9a-f-]{27})',h))
    neu=u-seen; seen|=u
    if f'page={n+1}' not in h: break
    n+=1
print(k,n,len(seen))
