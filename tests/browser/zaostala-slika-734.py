"""v7.3.4: telefon ugasi aplikaciju dok je kamera otvorena; slika i mjesto slikanja se vrate poslije pokretanja."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x')
MOST = """window.AndroidDevice={status:()=>'{}',ekranUpaljen(){},zaostalaSlika(){const s=sessionStorage.getItem('slika')||'';sessionStorage.removeItem('slika');return s}}"""


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); await g.context.add_init_script(MOST)
        cek = 'window._startupRestore&&_startupRestore._done&&_appEntered'
        # Kamera se otvara, aplikacija nestaje prije nego slika stigne.
        await g.evaluate("""async()=>{lastP={la:44.9012,lo:16.2034,ac:6};_lastGpsFixTime=Date.now();document.getElementById('loc-photo-cam').click=()=>{};startLocPhoto();
          const c=document.createElement('canvas');c.width=1600;c.height=1200;c.getContext('2d').fillRect(0,0,900,900);sessionStorage.setItem('slika',c.toDataURL('image/jpeg').split(',')[1])}""")
        for prolaz in range(2):   # drugi put nema šta da se vrati: slika se ne udvostruči
            await g.reload(wait_until='domcontentloaded'); await g.wait_for_function(cek, timeout=30000)
            await g.wait_for_function('_locFotos.length&&_locFotos[0].full', timeout=15000); await g.wait_for_timeout(600)
            f = await g.evaluate('_locFotos.map(f=>[f.la,f.lo,f.ac,f.full.length>f.thumb.length])')
            assert f == [[44.9012, 16.2034, 6, True]], (prolaz, f)
            assert await g.evaluate("localStorage.getItem('tvlake_foto_ceka')") is None
        assert not err, err; await b.close()
    print('OK zaostala slika')


if __name__ == '__main__': asyncio.run(main())
