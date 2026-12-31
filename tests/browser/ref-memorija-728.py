"""Papir referentne karte crta samo vidljivi dio (v7.2.8): cijela slika na karti je punila grafičku memoriju
telefona, pa su nestajali komadi ekrana. Provjerava se veličina sloja, izgled (i uz perspektivu) i pomjeranje."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
A = runpy.run_path(str(Path(__file__).with_name('ref-karta-725.py')), run_name='x'); U = A['U']
SNIMI = os.environ.get('SNIMI')
PAPIR = """async([b,bv])=>{const w=2800,h=2000,R=RefKartaRacun,m=R.uSvijet(44.905,16.18),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
 g.fillStyle='#00c000';g.fillRect(0,0,w,h);for(let x=0;x<14;x++)for(let y=0;y<10;y++){g.fillStyle=(x+y)%2?'#ff0000':'#0000ff';g.fillRect(x*200+2,y*200+2,196,196)}
 const blob=await new Promise(r=>c.toBlob(r,'image/png')),k=11/w*1100;
 const q=await RefKarta.dodaj({w,h,odjel:'81',gj:'Gomila',naziv:'P',opa:100,vis:false,rucno:true,izrez:[[200,200],[2600,200],[2600,1800],[200,1800]],baza:{k,b,X:m[0]-k*1400+b*1000,Y:m[1]-k*1000-b*1400}},blob,c);return q.id}"""
# Boja na ekranu u tački slike, čitana sa samog platna papira
BOJA = """(t)=>{const R=RefKartaRacun,k=RefKarta.karte()[0],H=window.__H,c=document.querySelector('.rk-slika'),r=c.getBoundingClientRect();return t.map(p=>{const q=R.primijeni(H,p[0],p[1]),z=map.latLngToContainerPoint(R.izSvijeta(q[0],q[1])),o=map.getContainer().getBoundingClientRect(),x=o.left+z.x,y=o.top+z.y;
 if(x<o.left||y<o.top||x>o.right||y>o.bottom)return 'van';if(x<r.left||y<r.top||x>r.right||y>r.bottom)return 'nema';const d=c.getContext('2d').getImageData((x-r.left)*c.width/r.width|0,(y-r.top)*c.height/r.height|0,1,1).data;return d[3]<200?'prazno':d[0]>150?'crvena':d[2]>150?'plava':'druga'})}"""
def ocek(x, y): return 'crvena' if (int(x // 200) + int(y // 200)) % 2 else 'plava'
TACKE = [(x * 200 + 100, y * 200 + 100) for x in range(1, 13) for y in range(1, 9)]


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        c = await g.context.new_cdp_session(g); await c.send('Emulation.setDeviceMetricsOverride', {'width': 360, 'height': 760, 'deviceScaleFactor': 2.5, 'mobile': True})
        await g.reload(); await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'&&typeof _startupRestore!=='undefined'&&_startupRestore._done"); await g.wait_for_timeout(600)
        await ev("map.setView([44.905,16.18],16,{animate:false})&&0"); idk = await ev(PAPIR, [.02, 0]); await ev("(id)=>RefKarta.spremi(id)", idk)
        await g.wait_for_selector('.rk-slika', state='attached')
        await c.send('LayerTree.enable'); lay = []; c.on('LayerTree.layerTreeDidChange', lambda e: e.get('layers') and lay.append(e['layers']))
        await ev("(()=>{const k=RefKarta.karte()[0];window.__H=RefKartaRacun.izracunaj([],k.baza,k.w,k.h,1).H})()")
        async def provjeri(naziv, najmanje):
            await g.wait_for_timeout(350); boje = await ev(BOJA, TACKE); vidi = [(t, z) for t, z in zip(TACKE, boje) if z != 'van']; lose = [(t, z, ocek(*t)) for t, z in vidi if z != ocek(*t)]
            assert len(vidi) >= najmanje and not lose, (naziv, len(vidi), lose[:5])
            m = await ev("(()=>{const e=document.querySelector('.rk-slika');return e.width*e.height/(innerWidth*innerHeight*devicePixelRatio**2)})()"); assert m < 2.3, (naziv, 'platno veće od ekrana', m)
        for z, n in ((14, 90), (15, 40), (16, 10), (17, 3)):
            await ev("(z)=>{map.setView([44.905,16.18],z,{animate:false})}", z); await provjeri(f'zum {z}', n)
        L = max(lay[-1], key=lambda x: x['width'] * x['height'] if x['drawsContent'] else 0); assert L['width'] * L['height'] < 3 * 360 * 760, ('sloj', L['width'], L['height'])
        # Povlačenje karte daleko preko nacrtanog ruba: papir se dopuni i prije puštanja prsta
        await ev("map.setView([44.905,16.18],16,{animate:false})&&0"); await g.wait_for_timeout(300)
        await g.mouse.move(180, 400); await g.mouse.down(); await g.mouse.move(100, 250, steps=6); await g.mouse.move(20, 90, steps=8); await provjeri('usred povlačenja', 8); await g.mouse.up(); await g.wait_for_timeout(500); await provjeri('poslije povlačenja', 8)
        # Slika papira uslikana ukoso (perspektiva)
        await ev("""()=>{const k=RefKarta.karte()[0],R=RefKartaRacun,H=window.__H,P=R.mul(H,[1,0,0,0,1,0,6e-5,-4e-5,1]);window.__H=P;map.eachLayer(l=>{if(l.getElement&&l.getElement()?.classList?.contains('rk-slika'))l.setH(P)})}""")
        for z, n in ((14, 90), (16, 6)):
            await ev("(z)=>{map.setView([44.905,16.18],z,{animate:false})}", z); await provjeri(f'perspektiva, zum {z}', n)
        if SNIMI: await g.screenshot(path=f'{SNIMI}/ref-memorija.png')
        # Izrez: van ocrtanog odjela nema papira
        assert set(await ev(BOJA, [(100, 100), (2700, 1900), (2700, 900)])) <= {'nema', 'prazno', 'van'}
        # Sakrivena karta ne drži platno
        await ev("map.setView([45.3,16.9],15,{animate:false})&&0"); await g.wait_for_timeout(300); assert await ev("(()=>{const e=document.querySelector('.rk-slika');return e.width*e.height})()") <= 1
        assert not err, err; await b.close()
    print('Papir crta samo vidljivi dio: prolazi')


if __name__ == '__main__': asyncio.run(main())
