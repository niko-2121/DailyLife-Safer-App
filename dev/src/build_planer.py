"""dev/reiseplaner.html (gleiche Quelle wie das Claude-Artefakt „Reiseplaner“) -> ../reiseplaner.html für die App."""
import os, re
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
s=open(D+'reiseplaner.html',encoding='utf8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
s=re.sub(r'<meta name="claude:search"[^>]*>\n','',s)
rep('<title>Reiseplaner</title>\n','''<title>Reiseplaner</title>
<meta name="robots" content="noindex">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="DailyLife">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png?v=4">
<link rel="icon" href="icon-192.png?v=4">
<style>:root{padding-bottom:env(safe-area-inset-bottom,0px)}html{-webkit-text-size-adjust:100%}body{margin:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
''')
rep('</style>\n</head>','''
/* App: Statusleiste des iPhones freihalten */
html:not([data-m=handy]){padding-top:0}
html:has(#handy.alle:not([hidden])){background:light-dark(#edf1f5,#12161b)}
html:not([data-m=handy]) #modus{padding-top:calc(8px + env(safe-area-inset-top,0px))}
html:not([data-m=handy]) #modus .pdf{margin-top:calc(3px + env(safe-area-inset-top,0px)/2)}
</style>
<script src="config.js"></script>
<script>'''+open(D+'src/planer_host.js',encoding='utf8').read()+'''</script>
<script type="module">
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.110.9/+esm';
window.supabase = { createClient: createClient };
window.dispatchEvent(new Event('sb-ready'));
</script>
</head>''')
open(D+'../reiseplaner.html','w',encoding='utf8').write(s)
print('reiseplaner ok',len(s)//1024,'KB')
