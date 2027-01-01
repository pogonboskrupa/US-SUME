"""v7.3.6: karte i slojevi — neispravni i neobični fajlovi, zamjena offline karte, prekid preuzimanja terena, nasumičan rad sa slojevima."""
import asyncio, base64, os, random, runpy, sqlite3, struct, sys, tempfile
from pathlib import Path
from playwright.async_api import async_playwright
R = Path(__file__).parent; U = runpy.run_path(str(R / 'ui-editor.py'), run_name='x'); FX = R.parent / 'fixtures'
PROF = {'is_admin': False, 'sumarija': 'Bosanska Krupa'}
b64 = lambda b: base64.b64encode(b).decode()


def baza(f):
    with tempfile.TemporaryDirectory() as d:
        c = sqlite3.connect(d + '/x'); f(c); c.commit(); c.close(); return Path(d + '/x').read_bytes()


def gpkg(c):
    """Sloj tačaka prije poligona, nazivi kolona sa razmakom, tip DECIMAL(10,2)."""
    gp = lambda w: b'GP' + bytes([0, 1]) + struct.pack('<i', 4326) + w
    def pol(x, y, w=.002): return gp(struct.pack('<BII', 1, 3, 1) + struct.pack('<I', 5) + b''.join(struct.pack('<dd', *p) for p in ((x, y), (x + w, y), (x + w, y + w), (x, y + w), (x, y))))
    c.execute('create table gpkg_contents(table_name text,data_type text)'); c.execute('create table "a_tacke"(fid integer primary key, geom POINT)')
    c.executemany('insert into a_tacke values(?,?)', [(i, gp(struct.pack('<BIdd', 1, 1, 16.1, 44.9))) for i in range(1, 5)])
    c.execute('create table "Odsjeci"("fid" INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, "geom" POLYGON, "Gazdinska klasa" TEXT(20), "Gazdinska jedinica" TEXT, "Povrsina ha" DECIMAL(10,2), "Zaliha m3" REAL)')
    c.executemany('insert into Odsjeci values(?,?,?,?,?,?)', [(i + 1, pol(16.1 + i * .003, 44.9), 'K%d' % (i % 3), 'Risovac', 5.5 + i, 100 + i * 10) for i in range(6)])


def obicna(c): c.execute('create table kupci(ime text)'); c.executemany('insert into kupci values(?)', [('x' * 200,)] * 200)


def bez_zuma(c):
    """MBTiles čiji metadata nema minzoom/maxzoom (po standardu nisu obavezni)."""
    c.execute('create table metadata(name text,value text)'); c.execute("insert into metadata values('name','x')")
    c.execute('create table tiles(zoom_level integer,tile_column integer,tile_row integer,tile_data blob)'); c.execute('create unique index i on tiles(zoom_level,tile_column,tile_row)')
    c.executemany('insert into tiles values(?,?,?,?)', [(z, x, y, b'\x89PNG' + b'0' * 60) for z in (13, 14, 15) for x in range(9) for y in range(9)])


PRE = """()=>{window.F=(ime,b)=>new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],ime);window.T=(ime,t)=>new File([t],ime);
window.PM=(n,c)=>`<Placemark><name>${n}</name><LineString><coordinates>${c}</coordinates></LineString></Placemark>`;
window.KML=x=>`<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>${x}</Document></kml>`;
window.UV=async(fs)=>{const st=document.getElementById('layer-import-status');const n=kmlLs.length;await layerImportFiles({files:fs,value:''},'kml');return {st:st.textContent,novi:kmlLs.slice(n).map(k=>[k.name,k.grp.getLayers().length,k.grp.getLayers()[0]?._kmlName])}};
 window.SP=async()=>({mem:_sqlLayers.map(s=>s.name).join(),disk:(await _sqlWCall({type:'list'})).rows.map(r=>r.name).join()});
 window.SL=()=>kmlLs.filter(k=>!k._key).map(k=>[k.name,k.vis!==false,k.col]).sort((a,b)=>a[0]<b[0]?-1:1)}"""


async def slucajevi(p):
    b, g, err = await U['pokreni'](p, PROF); await g.evaluate(PRE); e = g.evaluate
    r = await e("()=>UV([T('r.kml',KML(PM('a','16.1, 44.9,0 16.2, 44.95,0')))])"); assert r['novi'] == [['r.kml', 1, 'a']], r
    assert await e("()=>kmlLs.at(-1).grp.getLayers()[0].getLatLngs().map(q=>[q.lat,q.lng])") == [[44.9, 16.1], [44.95, 16.2]]
    r = await e("()=>UV([T('l.kml',KML(PM('dobra','16.1,44.9 16.2,44.95')+PM('losa','16.1,44.9 x,y 16.2,44.95')))])"); assert r['novi'][0][1] == 2, ('jedna neispravna tačka', r)
    r = await e("""()=>UV([T('p.kml','<kml:kml xmlns:kml="http://www.opengis.net/kml/2.2"><kml:Document><kml:Placemark><kml:name>P</kml:name><kml:LineString><kml:coordinates>16.1,44.9 16.2,44.9</kml:coordinates></kml:LineString></kml:Placemark></kml:Document></kml:kml>')])"""); assert r['novi'] == [['p.kml', 1, 'P']], ('prefiks', r)
    r = await e("()=>UV([T('ok1.kml',KML(PM('ok','16.1,44.9 16.2,44.9'))),T('los.kml','<html>greska'),T('ok2.kml',KML(PM('ok2','16.1,44.9 16.2,44.9')))])"); assert len(r['novi']) == 2 and 'los.kml' in r['st'], ('jedan loš među dobrima', r)
    r = await e("""()=>{const s=KML(PM('#','16.1,44.9 16.2,44.9')).replace('<?xml version="1.0"?>',''),i=s.indexOf('#'),u=new Uint8Array([...s].map(c=>c.charCodeAt(0)));u[i]=0xC8;return UV([new File([u],'cp.kml')])}"""); assert r['novi'][0][2] == 'Č', ('windows-1250 bez oznake', r)
    r = await e("async()=>{await _localLayerKml('sak.kml',KML(PM('s','17.5,43.5 17.51,43.51')));togK(kmlLs.length-1);kmlLs.length=0;map.setView([44.9,16.1],15,{animate:false});await _localKmlRestore();const i=kmlLs.findIndex(k=>k.name==='sak.kml'),l=kmlLs[i]._lijeno;await layerImportZoom(i);return [l,map.getCenter().lat]}"); assert r[0] and abs(r[1] - 43.505) < .01, ('sakriven sloj se ne pokaže', r)
    r = await e("async()=>{const s=JSON.parse(localStorage.getItem(_LOCAL_KML_KEY));await _kmlcDelete(s['r.kml'].cacheKey);kmlLs.length=0;await _localKmlRestore();return [document.getElementById('toast-msg')?.textContent||'',Object.keys(s).length-kmlLs.length]}"); assert 'r.kml' in r[0] and r[1] == 1, ('nestao sadržaj bez poruke', r)
    r = await e("async()=>{const s=localStorage.getItem(_LOCAL_KML_KEY),n=Object.keys(JSON.parse(s)).length;localStorage.setItem(_LOCAL_KML_KEY,s.slice(0,-30));kmlLs.length=0;await _localKmlRestore();const k=kmlLs.length,u=await UV([T('novi.kml',KML(PM('n','16.1,44.9 16.2,44.9')))]);return [n,k,u.novi.length,!!localStorage.getItem(_LOCAL_KML_KEY+'_ostecen')]}"); assert r[1] >= r[0] - 1 and r[2] == 1 and r[3], ('oštećen spisak slojeva', r)
    assert await e("async()=>{const u=s=>{const h=new Uint8Array(32+s.length);h[8]=32;h[10]=s.length;h.set(s,32);return _layerDbfKod(h.buffer)};return [u([0x8A,0xC8,0xE6]),u([0xC4,0x8D,65])].join()}") == 'windows-1250,utf-8'
    r = await e("async b=>{await _gpkgLoadFiles([F('o.gpkg',b)]);const m=_temMaps.at(-1);return m&&[m.features.length,m.features[1].attrs,m.cols]}", b64(baza(gpkg))); assert r and r[0] == 6 and r[1] == {'gazdinska klasa': 'K1', 'gazdinska jedinica': 'Risovac', 'povrsina ha': 6.5, 'zaliha m3': 110}, ('GPKG', r)
    karta, ob = b64((FX / 'rmaps-mini.sqlitedb').read_bytes()), b64(baza(obicna))
    assert await e("async b=>{await sqlmapLoadFile(F('Karta.sqlitedb',b));return SP()}", karta) == {'mem': 'Karta', 'disk': 'Karta'}
    for v in (ob, b64(b'SQLite format 3\x00' + b'x' * 3000)):
        r = await e("async b=>{const o=await sqlmapLoadFile(F('Karta.sqlitedb',b));return [o,await SP(),document.getElementById('sqlmap-status').textContent]}", v); assert r[0] is False and r[1] == {'mem': 'Karta', 'disk': 'Karta'} and 'ostala' in r[2], ('neispravan fajl je obrisao kartu', r)
    assert (await e("async b=>{let g='';try{await _sqlmapLoadDirect(F('Baza.sqlitedb',b),'Baza')}catch(x){g=x.message}return [g,(await SP()).mem]}", ob))[1] == 'Karta', 'obična baza prikazana kao prazna karta'
    r = await e("async b=>{const m=new _MiniSqliteMain(F('z.mbtiles',b)),i=await m.init();return [i.meta.minzoom,i.meta.maxzoom]}", b64(baza(bez_zuma))); assert r == [13, 15], ('zum iz pločica', r)
    PL = "async()=>{const d=await _wTileScheduleCall({type:'tile',name:'Karta',z:12,x:P[1]>>(P[0]-12),y:P[2]>>(P[0]-12)});return !!d?.data}"
    r = await e("async K0=>{const mini=new _MiniSqliteMain(F('k',K0)),i=await mini.init();window.P=i.meta._preview;const pl=" + PL + ";const prije=await pl();_sqlW.onerror({message:'test'});const za=await _wTileScheduleCall({type:'tile',name:'Karta',z:12,x:P[1]>>(P[0]-12),y:P[2]>>(P[0]-12)});await new Promise(r=>setTimeout(r,1500));return [prije,await pl()]}", karta); assert r == [True, True], ('karta prazna poslije pada radnika', r)
    r = await e("""async()=>{const mm=new Map(),c={open:async()=>({match:async u=>mm.get(u),put:async(u,r)=>mm.set(u,r),delete:async()=>1})};Object.defineProperty(window,'caches',{configurable:true,value:c});
      let n=0;_fetchT=async()=>{n++;throw new TypeError('x')};const r=await _nvDemPreuzmi(Array.from({length:300},(_,i)=>({z:12,x:2200+i,y:1400})));return [n,r.prekid,r.gresaka]}"""); assert r == [5, True, 300], ('preuzimanje terena bez veze', r)
    assert not err, err; await b.close()


async def nasumicno(p, sjeme, koraka):
    """Korisnik radi sa slojevima i gasi aplikaciju; poslije svakog pokretanja spisak mora biti isti."""
    g_ = random.Random(sjeme); b, g, err = await U['pokreni'](p, PROF); await g.evaluate(PRE); trag = []
    for k in range(koraka):
        o = g_.choice(['uvoz', 'uvoz', 'vid', 'vid', 'ime', 'boja', 'brisi', 'gasi']); n = g_.randrange(1000); trag.append(o)
        if o == 'uvoz': await g.evaluate("n=>UV([T('s'+n%5+'.kml',KML(PM('x'+n,'16.1,44.9 16.2,44.95')+`<Placemark><name>t</name><Point><coordinates>16.1,44.9</coordinates></Point></Placemark>`))])", n)
        elif o == 'gasi':
            prije = await g.evaluate('SL()'); await g.reload(wait_until='domcontentloaded'); await g.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=30000); await g.evaluate(PRE)
            try: await g.wait_for_function('n=>SL().length===n', arg=len(prije), timeout=6000)
            except Exception: pass
            posl = await g.evaluate('SL()'); assert posl == prije, (sjeme, k, trag[-8:], prije, posl)
        else: await g.evaluate("""([o,n])=>{const i=kmlLs.length?n%kmlLs.length:-1;if(i<0)return;if(o==='vid')togK(i);else if(o==='ime')_kmlSetNameR(i,'Ime '+n);else if(o==='boja'){kmlLs[i].col='#'+(n*1234+1e6|0).toString(16).padStart(6,'0').slice(0,6);applyKmlStyle(i);_localKmlSaveAll(false)}else delK(i)}""", [o, n])
    assert not err, err; await b.close()


async def main():
    async with async_playwright() as p:
        if len(sys.argv) > 2:
            for s in range(int(sys.argv[1]), int(sys.argv[2])): await nasumicno(p, s, 30)
            print('OK slojevi', sys.argv[1:]); return
        await asyncio.gather(slucajevi(p), nasumicno(p, 1, 22), nasumicno(p, 2, 22)); print('OK karte i slojevi')
asyncio.run(main())
