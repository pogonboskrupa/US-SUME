"""v6.5.5: brojke u izvještajima, tačan odjel po broju i GJ, mjerilo štampe."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
SEED = r'''()=>{const u=sbUser.id;window._mrezaProbaj=()=>false;kolegeMap.k1={ime:'Ana Anić'};
_projekti.push({id:'P1',gj:'Gomila',odjel:'10',datum:'2026-12-10',povrsina:'',korisnik_id:u,sumarija:sbProfile.sumarija,clanovi:[]});_aktivniProjektId='P1';
// Kvadrati odjela: 1 i 10 u Gomili, 10 u drugoj jedinici; 10 ima dva odsjeka
const kv=(la,lo)=>[[lo,la],[lo+.004,la],[lo+.004,la+.003],[lo,la+.003],[lo,la]].map(p=>p.join(',')).join(' ');
const pm=(gj,o,s,la,lo)=>`<Placemark><name>${o}${s}</name><ExtendedData><Data name="GJ"><value>${gj}</value></Data><Data name="Odjel"><value>${o}</value></Data><Data name="Odsjek"><value>${s}</value></Data></ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>${kv(la,lo)}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
const kml='<kml><Document>'+pm('Gomila','1','a',44.80,16.0)+pm('Gomila','10','a',44.90,16.0)+pm('Gomila','10','b',44.90,16.004)+pm('Risovac Krupa','10','a',44.70,16.3)+'</Document></kml>';
const grp=pkml(new DOMParser().parseFromString(kml,'text/xml'),'#f00');kmlLs.push({name:'GRANICE.kml',_origName:'GRANICE.kml',grp,vis:true});
// Moja i kolegina mreža: 1000 m + krakovi; visina 300 m sa GPS šumom ±2 m (ravno), jedna tačka bez visine
let r=7;const rnd=()=>((r=r*16807%2147483647)/2147483647-.5);const t0=Date.UTC(2026,11,14,8)/1000;
const L_=(la,lo,n,al=1)=>Array.from({length:n+1},(_,i)=>({la:la+i*10/111195,lo,al:al&&i!==5?300+rnd()*4:undefined,t:t0+i*10}));
window._V=[['T1',0,44.901,16.001,100,''],['T1.1',1,44.902,16.002,30,''],['T1.1.1',2,44.902,16.0025,20,''],['T10',0,44.901,16.005,50,'k1'],['T10.1',1,44.902,16.006,10,'k1']];
_V.forEach(([nm,kr,la,lo,n,k])=>{const pts=L_(la,lo,n);vlake.push({nm,br:parseInt(nm.slice(1)),kr,projektId:'P1',pts,color:'#f90',projektantIme:'Test Editor',poly:L.polyline(pts.map(q=>[q.la,q.lo])).addTo(map),...(k?{_kolega:'Ana Anić',_readonly:true,korisnik_id:k}:{korisnik_id:u})});});
dnevniLog=[];}'''

async def main():
    async with async_playwright() as p:
        b, page, err = await g['pokreni'](p, {'is_admin': False, 'je_vodeci': True, 'sumarija': 'Bosanska Krupa'})
        await page.set_viewport_size({'width': 390, 'height': 800})
        await page.evaluate(SEED)
        # Odjel 10 nije odjel 1, ni odjel 10 druge jedinice; oba odsjeka ulaze u okvir i obris
        o = await page.evaluate("(()=>{const f=(n,j)=>{const x=_odjelGranica(n,j);return x&&{s:x.bounds.getSouth(),e:x.bounds.getEast(),r:!!x.ring}};return [f('10','Gomila'),f('Odjel 10','G.J. Gomila'),f('10','Risovac'),f('10',''),f('1','Gomila'),f('100','Gomila')]})()")
        assert abs(o[0]['s'] - 44.90) < 1e-6 and abs(o[0]['e'] - 16.008) < 1e-6 and o[0]['r'] and o[1] == o[0], o
        assert abs(o[2]['s'] - 44.70) < 1e-6 and o[3] is None and abs(o[4]['s'] - 44.80) < 1e-6 and o[5] is None, o
        ha = await page.evaluate("_projPovrsinaHa()")
        assert 20.5 < ha['ha'] < 21.5 and ha['src'] == 'KML', ha   # 2 × 0,004° × 0,003° = 21,0 ha

        # Terenske statistike: cijela mreža (2100 m), ne samo moje vlake; ravan teren nema uspon ni nagib od GPS šuma
        s = await page.evaluate("(()=>{const s=_calcTerenStats();return {l:s.totalLen,a:+s.avgSlope,u:s.totalUp,mn:s.minAlt,p:Object.fromEntries(Object.entries(s.allP).map(([k,v])=>[k,[v.meters,v.days.size]]))}})()")
        assert abs(s['l'] - 2100) < 5 and s['a'] < 6 and s['u'] < 60 and s['mn'] > 290, s
        assert abs(s['p']['Ana Anić'][0] - 600) < 3 and s['p']['Ana Anić'][1] == 1, s

        # Izvještaj projekta: i krak na kraku, svaka vlaka jednom, zbir tačan
        await page.evaluate("exportProjektPDF()"); await page.wait_for_selector('#rep-ov')
        t = await page.evaluate("document.querySelector('.rep-papir').shadowRoot.querySelector('.rep-tijelo').innerText")
        assert all(t.count(n + '\t') == 1 for n in ('T1.1.1', 'T10.1')) and t.index('T1.1.1') < t.index('T10'), t[:1500]
        assert 'NaN' not in t and 'undefined' not in t and ('2,10' in t or '2,09' in t), t[:900]   # elipsoid (v6.7.0): zbir je za par metara drugačiji
        await page.click('[aria-label="Zatvori izvještaj"]')

        # Analiza nagiba: krak T10.1 je samo pod T10
        await page.evaluate("_pmLastData={p:_projekti.find(x=>x.id==='P1'),vlakeRows:_projSveVlake().map(v=>({nm:v.nm,kr:v.kr,pts:v.pts,korisnik_id:v.korisnik_id})),logRows:[]};_pmNagibAnaliza()")
        n = await page.evaluate("document.getElementById('nagib-panel-body').innerText")
        assert n.count('T10.1') == 1 and n.count('T1.1.1') == 1, n
        await page.evaluate("_nagibAnalysisStop()")

        # Štampa: 500 m na 1:10 000 mora biti 50 mm na papiru
        await page.evaluate("_stampaTest=1;stampaOtvori();_stpMjerilo(10000)"); await page.wait_for_timeout(300)
        mm = await page.evaluate("(()=>{const c=map.getCenter(),d=250/111195,a=map.latLngToContainerPoint([c.lat-d,c.lng]),b=map.latLngToContainerPoint([c.lat+d,c.lng]);return Math.abs(a.y-b.y)*25.4/96})()")
        assert abs(mm - 50) < .5, mm
        await page.evaluate("stampaZatvori()")
        assert not err, err
        await b.close()
    print('OK izvještaji, odjel i mjerilo')
asyncio.run(main())
