"""Trčanje u vlaci (v7.1.1): teren 29.12., 100 m trčanja sa zaključanim telefonom i hod poslije njega nisu upisani.
Isti lažni GPS uređaj kao snimanje-uredjaj-670 (s = GPS javlja brzinu, t = trči, j = ugašen ekran, W = bijeg GPS-a).
Prije: uz trčanje je ostajalo i samo 4 % vlake. Bijeg GPS-a dok se hoda i dalje ne smije proći."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('snimanje-uredjaj-670.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8'), g); niz = g['niz']
async def main():
    async with async_playwright() as p:
        await asyncio.gather(niz(p, 'st', 0, 95, 107), niz(p, 'stj', 0, 95, 107), niz(p, 'sW', 1, 95, 106))
        print('trcanje-711 OK')
asyncio.run(main())
