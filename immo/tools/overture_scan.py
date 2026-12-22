import sys,re,json,requests,fsspec,pyarrow.parquet as pq
from concurrent.futures import ThreadPoolExecutor
B="https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"
R="release/2026-12-16.0/"
BOX={"zh":(8.40,47.30,8.70,47.47),"lu":(8.20,46.98,8.42,47.10)}
fs=fsspec.filesystem("https")
def keys(t):
    out=[];tok=None
    while True:
        u=B+f"?list-type=2&prefix={R}{t}/"+(f"&continuation-token={requests.utils.quote(tok)}" if tok else "")
        x=requests.get(u).text
        out+=re.findall(r"<Key>([^<]+\.parquet)</Key>",x)
        m=re.search(r"<NextContinuationToken>([^<]+)<",x)
        if not m:break
        tok=m.group(1)
    return out
def hit(st,box):
    x0,y0,x1,y1=box
    return not(st["xmax"]<x0 or st["xmin"]>x1 or st["ymax"]<y0 or st["ymin"]>y1)
def scan(k):
    with fs.open(B+k,block_size=2**16) as f:
        md=pq.ParquetFile(f).metadata
        names=[md.schema.column(i).path for i in range(md.num_columns)]
        idx={n:names.index("bbox."+n) for n in["xmin","xmax","ymin","ymax"]}
        res=[]
        for g in range(md.num_row_groups):
            rg=md.row_group(g)
            st={"xmin":rg.column(idx["xmin"]).statistics.min,"xmax":rg.column(idx["xmax"]).statistics.max,
                "ymin":rg.column(idx["ymin"]).statistics.min,"ymax":rg.column(idx["ymax"]).statistics.max}
            regs=[r for r,b in BOX.items() if hit(st,b)]
            if regs:res.append((g,regs,rg.num_rows))
        return k,res
t=sys.argv[1]
ks=keys(t)
with ThreadPoolExecutor(32) as ex:
    out={k:r for k,r in ex.map(scan,ks) if r}
json.dump(out,open(f"{t.split('=')[-1]}.rg.json","w"))
print(t,len(ks),"files",len(out),"hit", sum(len(v) for v in out.values()),"rgs", sum(n for v in out.values() for _,_,n in v),"rows")
