"""Cross-check the table and dishwasher paired campaigns before exposing direction summaries."""
import argparse,json
from export_v1225 import HERE,Path,load,rows,batch,flag,ROUTES

TARGET=Path(__file__).resolve().parents[1]/'_data/otherOrders1225.json'


def project(root):
    plan=load(root/'validation/varied1/frozen.json')
    study=load(root/'load_compare/summary.json')
    tv=load(root/'survey_repeat/protocol.json')
    lines={(r['src'],r['dst']):r for r in rows(root/'load_compare/directions.csv')}
    assert set(lines)==ROUTES
    items=[]
    for code,key in [('F072','survey_table'),('F097','survey_dish')]:
        a,t,d=batch(root/key,{})
        summary=study['items'][code]
        assert t['controller']==plan[code]['source']==summary['source']
        assert t['protocol']==plan[code]['protocol']==summary['protocol']
        assert a['cases']==tv['cases'] and t['count']==len(d)==72
        assert t['passed']==summary['finished'] and t['backed']==summary['count_both_supported']
        receipt=[]
        for src,dst in sorted(ROUTES):
            x=d[src,dst]
            cmp=lines[src,dst]
            assert flag(cmp[code+'_complete'])==x['completed']
            assert flag(cmp[code+'_supported'])==x['proof']
            receipt.append(dict(src=src,dst=dst,other=x['other'],ok=x['completed'],finished=x['finished'],proof=x['proof'],result=x['cause'],
                                frames=x['frames'],time=x['seconds'],contacts=x['contacts'],gap=x['gap'],error=x['mm']))
        items.append(dict(code=code,net=plan[code]['kg'],batch=key,passed=t['passed'],pairs=t['proved'],
                          mass=round(t['payload'],4),frames=t['frames'],protocol=t['protocol'],controller=t['controller'],rows=receipt))
    return items


if __name__=='__main__':
    if not __debug__:raise RuntimeError('enable assertions')
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('results',type=Path)
    ap.add_argument('--check',action='store_true')
    a=ap.parse_args()
    data=project(a.results.resolve())
    body=(json.dumps(data,allow_nan=False,separators=(',',':'))+'\n').encode()
    if a.check:assert TARGET.read_bytes()==body
    else:TARGET.write_bytes(body)
    print([(x['code'],x['passed'],x['pairs']) for x in data])
