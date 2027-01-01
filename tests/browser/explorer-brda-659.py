"""v6.5.9: Explorer crta pravi teren (WebGL) — brdo se izdiže na slici, linije i oznake su na terenu, u mirovanju nema crtanja,
bez visina ostaje nagnuta ravna karta, a kraj navigacije vraća običnu kartu i memoriju."""
import asyncio, base64, math, runpy, struct, zlib
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='x')
LA, LO = 44.9, 16.13
def visina(la, lo):   # brdo 110 m visoko, 900 m sjeverno
    x, y = (lo - LO) * 78900, (la - LA) * 111195; return 400 + 110 * math.exp(-((x / 350) ** 2 + ((y - 900) / 300) ** 2))
KES = {}
def png(v):   # 256×256 RGB bez dodatne biblioteke (CI nema Pillow); v[y][x] = (r,g,b)
    d = zlib.compress(b''.join(b'\0' + bytes(c for t in red for c in t) for red in v), 1); k = lambda n, b: struct.pack('>I', len(b)) + n + b + struct.pack('>I', zlib.crc32(n + b))
    return b'\x89PNG\r\n\x1a\n' + k(b'IHDR', struct.pack('>IIBBBBB', 256, 256, 8, 2, 0, 0, 0)) + k(b'IDAT', d) + k(b'IEND', b'')
def teren(z, x, y):
    if (z, x, y) not in KES:
        n, out = 2 ** z, []
        for j in range(256):
            la, red = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + (j + .5) / 256) / n)))), []
            for i in range(256):
                v = visina(la, (x + (i + .5) / 256) / n * 360 - 180) + 32768; red.append((int(v) // 256, int(v) % 256, int(v % 1 * 256)))
            out.append(red)
        KES[z, x, y] = png(out)
    return KES[z, x, y]
PLOC = png([[(200, 90, 200)] * 256] * 256)
PRIP = """()=>{switchTab('karta');_mrezaProbaj=()=>true;_fetchT=(u,m,o)=>fetch(u,o);map.eachLayer(l=>{if(l instanceof L.GridLayer)map.removeLayer(l)});L.tileLayer('https://kk.test/{z}/{x}/{y}',{maxNativeZoom:17,maxZoom:22,crossOrigin:'anonymous'}).addTo(map);
 map.setView([44.9,16.13],17,{animate:false});L.polyline([[44.8995,16.1302],[44.903,16.1302],[44.9065,16.131]],{renderer:_vlakeRenderer,color:'#00ff00',weight:5}).addTo(map);_createTacka(44.9015,16.1306,'Izvor');gpsOn=true;_compassHeading=0;_compassLastUpdT=Date.now()+1e6;}"""
FIX = "la=>onP({timestamp:Date.now(),coords:{latitude:la,longitude:16.13,altitude:410,accuracy:6,speed:1.2,heading:0}})"
async def main():
    async with async_playwright() as p:
        b, pg, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = pg.evaluate; await pg.set_viewport_size({'width': 390, 'height': 800}); dem = [True]
        async def rt(r):
            if not dem[0]: await r.fulfill(status=404, body='', headers={'Access-Control-Allow-Origin': '*'}); return
            z, x, y = map(int, r.request.url.split('.png')[0].split('/')[-3:]); await r.fulfill(content_type='image/png', headers={'Access-Control-Allow-Origin': '*'}, body=teren(z, x, y))
        await pg.context.route('**/terrarium/**', rt); await pg.context.route('**/kk.test/**', lambda r: r.fulfill(content_type='image/png', headers={'Access-Control-Allow-Origin': '*'}, body=PLOC))
        async def start(): await ev("()=>{Explorer.start({la:44.9085,lo:16.13,name:'Lager'});Explorer.setExplorerEnabled(true)}"); await ev(FIX, LA)
        await ev(PRIP); await ev(FIX, LA); await start()
        await pg.wait_for_function('()=>Explorer.teren&&!Explorer.teren.ceka&&Explorer.teren.cam', timeout=25000); await pg.wait_for_timeout(1500)
        t = await ev('()=>Explorer.teren'); assert min(t['plocica']) > 8 and t['linija'][0] > 0 and t['oznaka'] == 1 and abs(t['H0'] - 400) < 4, t
        # karta je na terenu (boja pločice), zelena linija se vidi, brdo prelazi preko horizonta
        class Slika:
            def __init__(s, w, d): s.w, s.d = w, d
            def getpixel(s, t): i = (t[1] * s.w + t[0]) * 4; return tuple(s.d[i:i + 3])
        async def slika():   # piksele čita sam preglednik
            w, d = await ev("async u=>{const b=await createImageBitmap(await(await fetch(u)).blob()),c=new OffscreenCanvas(b.width,b.height),g=c.getContext('2d');g.drawImage(b,0,0);const a=g.getImageData(0,0,b.width,b.height).data;let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return [b.width,btoa(s)]}", 'data:image/png;base64,' + base64.b64encode(await pg.screenshot()).decode())
            return Slika(w, base64.b64decode(d))
        for _ in range(5):   # pod opterećenjem snimak zna uhvatiti trenutak prije prve slike terena
            im = await slika(); r, g, bl = im.getpixel((120, 560))
            if r > 110 and g < r * .75: break
            await pg.wait_for_timeout(700)
        assert r > 110 and g < r * .75, (r, g, bl)
        assert sum(1 for x in range(0, 390, 2) for y in range(100, 600, 2) if (lambda c: c[1] > 200 and c[0] < 90)(im.getpixel((x, y)))) > 20, 'linije nema'
        nebo = lambda im, x: next(y for y in range(60, 700) if (lambda c: not (c[2] >= c[1] >= c[0] - 6))(im.getpixel((x, y))))
        s = nebo(im, 195); k = nebo(im, 30); assert k - s > 40, ('brdo se mora vidjeti iznad ruba', s, k)
        # 1× je niže nego 4×
        await ev('()=>{_exVert=4;Explorer.uvecanje()}'); await pg.wait_for_timeout(1300); im4 = await slika(); assert nebo(im4, 195) < s - 20, (nebo(im4, 195), s); await ev('()=>{_exVert=1.5;Explorer.uvecanje()}')
        # oznaka pozicije i tačka stoje gdje i teren pod njima
        d = await ev("()=>{const a=document.getElementById('explorer-you').getBoundingClientRect(),q=Explorer.screenPoint([44.9,16.13]);return [a.left+a.width/2-q.x,a.top+a.height/2-q.y-map.getContainer().getBoundingClientRect().top]}"); assert max(map(abs, d)) < 4, d
        # hod pa mirovanje: kad se kamera smiri, ništa se više ne crta
        for i in range(3): await ev(FIX, LA + .00002 * (i + 1)); await pg.wait_for_timeout(700)
        await pg.wait_for_timeout(1500); n = await ev("()=>new Promise(ok=>{const p=WebGLRenderingContext.prototype,o=p.drawElements;let n=0;p.drawElements=function(...a){n++;return o.apply(this,a)};setTimeout(()=>{p.drawElements=o;ok(n)},2500)})"); assert n <= 3, ('crta u mirovanju', n)
        # daleko od početka: mreža i karta se dopune oko korisnika
        for i in range(8): await ev(FIX, LA + .0009 * (i + 1)); await pg.wait_for_timeout(250)
        await pg.wait_for_function('()=>!Explorer.teren.ceka', timeout=15000); im = await slika(); r, g, bl = im.getpixel((120, 600)); assert r > 90 and g < r * .8, ('karta se nije dopunila', r, g, bl)
        # prst okreće, dvoklik/točkić ne zumira; ⛰ vraća ravnu kartu i nazad
        z = await ev('()=>map.getZoom()'); await pg.mouse.move(200, 400); await pg.mouse.down(); await pg.mouse.move(280, 400, steps=4); await pg.mouse.up(); await pg.mouse.wheel(0, 300); await pg.wait_for_timeout(400); assert await ev('()=>Explorer.yaw!==0&&map.getZoom()') == z
        await ev('()=>{_exReljef()}'); await pg.wait_for_timeout(500); assert await ev("()=>!Explorer.teren&&!!document.querySelector('.ex-world')&&!document.querySelector('.ext')")
        await ev('()=>{_exReljef()}'); await pg.wait_for_function('()=>!!Explorer.teren', timeout=25000)
        await ev(FIX, LA + .0072); await pg.wait_for_timeout(1700); await ev('()=>{Explorer.stop()}'); assert await ev("()=>!document.querySelector('.ext,.ex-world')&&map.dragging.enabled()&&getComputedStyle(map.getPane('tilePane')).visibility==='visible'&&Math.abs(map.getCenter().lat-44.9072)<.0004")
        # Spor uređaj: dva prozora ispod ~33 slike u sekundi uključe laki prikaz i zapamte ga
        await ev('()=>{Explorer.stop();DendroRender.state.lite=false;window.__raf=requestAnimationFrame;let t=performance.now();window.requestAnimationFrame=f=>setTimeout(()=>f(t+=40),4)}'); await start()
        await pg.wait_for_function("()=>document.body.classList.contains('explorer-lite')", timeout=30000); assert await ev("()=>+localStorage.tvlake_explorer_lite_auto_v1>0&&Explorer.active")
        await ev('()=>{window.requestAnimationFrame=__raf}')
        # Telefon oduzme grafički prikaz: Explorer nastavlja na nagnutoj ravnoj karti
        if not await ev('()=>!!Explorer.teren'): await ev('()=>{Explorer.stop()}'); await start(); await pg.wait_for_function('()=>!!Explorer.teren', timeout=25000)
        await ev("()=>{document.querySelector('.ext canvas').dispatchEvent(new Event('webglcontextlost',{cancelable:true}))}"); await ev(FIX, LA + .0072); await pg.wait_for_timeout(600)
        assert await ev("()=>Explorer.active&&!Explorer.teren&&!!document.querySelector('.ex-world')&&!document.querySelector('.ext')")
        await ev('()=>{Explorer.stop()}'); assert await ev("()=>!document.querySelector('.ext,.ex-world')&&map.dragging.enabled()&&getComputedStyle(map.getPane('tilePane')).visibility==='visible'&&Math.abs(map.getCenter().lat-44.9072)<.003")
        # bez visina: nagnuta ravna karta kao i ranije, bez greške
        dem[0] = False; await ev("()=>{localStorage.removeItem('tvlake_ex_brda_ok');USFTeren3D.terPlocica=async()=>null}"); await start(); await pg.wait_for_timeout(1500); assert await ev("()=>!Explorer.teren&&!!document.querySelector('.ex-world')")
        assert not err, err; await b.close(); print('OK Explorer brda 6.5.9')
if __name__ == '__main__': asyncio.run(main())
