"""weinkeller/index.html (App) -> dev/build/weinkeller/index.html (Claude-Artefakt „Mein Weinkeller“).
Alles zwischen <!--app--> und <!--/app--> gibt es nur in der App: Anmeldung, Supabase, Symbole.
js/ und assets/ sind in beiden gleich und werden für das Artefakt unverändert übernommen."""
import os, re
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'
s=open(R+'weinkeller/index.html',encoding='utf8').read()
t,n=re.subn(r'<!--app-->.*?<!--/app-->\n?','',s,flags=re.S); assert n==2,n
os.makedirs(R+'dev/build/weinkeller',exist_ok=True); open(R+'dev/build/weinkeller/index.html','w',encoding='utf8').write(t); print('ok',len(t)//1024,'KB')
