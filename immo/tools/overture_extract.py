import sys,json,fsspec,pyarrow.parquet as pq,pyarrow as pa,pickle
from concurrent.futures import ThreadPoolExecutor
B="https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"
BOX={"zh":(8.28,47.20,8.88,47.58),"lu":(8.20,46.98,8.42,47.10)}
fs=fsspec.filesystem("https")
name=sys.argv[1]; cols=sys.argv[2].split(",")
rg=json.load(open(f"{name}.rg.json"))
jobs=[(k,g) for k,v in rg.items() for g,_,_ in v]
def rd(j):
    k,g=j
    with fs.open(B+k,block_size=2**22) as f:
        pf=pq.ParquetFile(f)
        t=pf.read_row_group(g,columns=cols+["bbox"])
    bb=t.column("bbox").to_pylist()
    keep=[]
    for i,b in enumerate(bb):
        for r,(x0,y0,x1,y1) in BOX.items():
            if not(b["xmax"]<x0 or b["xmin"]>x1 or b["ymax"]<y0 or b["ymin"]>y1):
                keep.append((i,r));break
    idx=[i for i,_ in keep]
    sub=t.take(pa.array(idx,type=pa.int64())).drop(["bbox"]).to_pylist()
    for row,(_,r) in zip(sub,keep): row["_r"]=r
    return sub
with ThreadPoolExecutor(8) as ex:
    rows=[r for part in ex.map(rd,jobs) for r in part]
pickle.dump(rows,open(f"{name}.pkl","wb"))
print(name,len(rows))
