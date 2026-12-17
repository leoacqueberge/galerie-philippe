/*
 * Génère les 3 images de cadre utilisées par le site (frames/*.webp).
 *
 * Chaque modèle de baroque-frames.js est dessiné une seule fois, en carré,
 * puis le site l'applique à n'importe quel format de toile en "9-slice"
 * (CSS border-image) : les coins restent intacts, les côtés s'étirent.
 *
 * Utilisation (depuis la racine du projet, Playwright installé) :
 *   node tools/make-frames.js
 * puis conversion PNG -> WebP (ex. avec cwebp ou Pillow).
 */
const { chromium } = require('playwright');
const path = require('path');

const SIZE = 1600; // px : assez grand pour rester net quand on zoome dans le canvas
const NAMES = ['dore-lisse', 'bois-sombre', 'dore-moulure'];

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
    await page.goto('about:blank');
    await page.addScriptTag({ path: path.join(__dirname, 'baroque-frames.js') });

    const frames = await page.evaluate(() => BaroqueFrames.PRESETS.map((preset) => {
        const p = BaroqueFrames.normalize(preset.params);
        p.shadow.inner = 0;      // l'ombre sur la toile est faite en CSS
        p.corner.protrude = 0;   // aucun débord : le cadre remplit exactement l'image
        const fr = BaroqueFrames.build(p, 1);
        return {
            svg: fr.svg.replace(/viewBox="[^"]*"/, `viewBox="0 0 ${fr.W} ${fr.H}"`),
            sliceRatio: fr.inset / fr.W,
        };
    }));

    for (const [i, f] of frames.entries()) {
        await page.setContent(`<body style="margin:0;background:transparent">${
            f.svg.replace('<svg ', `<svg width="${SIZE}" height="${SIZE}" `)}</body>`);
        const out = path.join(__dirname, '..', 'frames', NAMES[i] + '.png');
        await (await page.$('svg')).screenshot({ path: out, omitBackground: true });
        console.log(out, 'border-image-slice :', (f.sliceRatio * SIZE).toFixed(1));
    }
    await browser.close();
})();
