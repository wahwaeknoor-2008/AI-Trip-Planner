"""Run from repository root with a folder of GeoNames cities15000.zip and country dumps.
Bundle city centres and small, on-demand hotel directories (GeoNames CC BY 4.0).
"""
from collections import defaultdict
from pathlib import Path
import sys, json, subprocess, unicodedata, math, zipfile

data = Path(sys.argv[1])
dest = Path("public/stays")
places = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", """
import {createDirectory} from './src/locations.js';
import list from './public/airports.json' with {type:'json'};
import {resolveDestination} from './src/catalog.js';
const airports=new Map(list.map(a=>[a[0],a]));
console.log(JSON.stringify(createDirectory(airports).countries.flatMap(c=>c.places.map(p=>
 [resolveDestination(p.id,airports).id,p.city,c.code,...airports.get(p.iata).slice(3,5)]))))
"""]))

def rows(code):
    with zipfile.ZipFile(data / (code+".zip")) as source, source.open(code+".txt") as fh:
        for line in fh:
            yield line.decode().split('\t')

def key(name):
    return ''.join(x for x in unicodedata.normalize("NFKD",name.lower()) if x.isalnum())

def dist(a,b):
    return 111 * math.hypot((a[0]-b[0]), (a[1]-b[1])*math.cos(math.radians(a[0])))

def write(name,payload):
    (dest/(name+".json")).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')

cities=defaultdict(list)
for r in rows("cities15000"):
    for name in set([r[1],r[2],*r[3].split(",")]):
        cities[r[8],key(name)].append([float(r[4]),float(r[5])])
centres={"manarola":[44.107,9.728],"bali":[-8.5069,115.2625],"kyoto":[35.0116,135.7681],
         "new-york":[40.754,-73.984],"marrakech":[31.625,-7.989],"porto":[41.1496,-8.61],
         "cape-town":[-33.9249,18.4241],"vancouver":[49.2827,-123.1207],"athens":[37.9838,23.7275]}
by_country=defaultdict(list)
for id,city,country,lat,lon in places:
    possible=cities[country,key(city)]
    if id not in centres and possible:
        centre=min(possible,key=lambda x:dist(x,[lat,lon]))
        if dist(centre,[lat,lon])<110: centres[id]=centre
    if id in centres: by_country[country].append(id)
index={}
for country, ids in sorted(by_country.items()):
    if not (data/(country+".zip")).exists(): continue
    hotels=[]
    for r in rows(country):
        if r[7]=="HTL" and 3<len(r[1])<100:
            hotels.append([r[1],float(r[4]),float(r[5])])
    records={}
    for id in ids:
        centre=centres[id]
        nearby=[h for h in hotels if abs(h[1]-centre[0])<.13 and dist(centre,h[1:])<12]
        nearby.sort(key=lambda h:dist(centre,h[1:]))
        seen=set()
        selected=[]
        for h in nearby:
            k=key(h[0])
            if k and k not in seen:
                selected.append(h)
                seen.add(k)
            if len(selected)==60: break
        if selected:
            records[id]=selected
            index[id]=country
    if records: write(country,records)
write("locations",{"centres":centres,"index":index})
print(len(centres),"centres,",len(index),"city directories")
