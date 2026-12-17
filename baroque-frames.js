/* Copié depuis leoacqueberge/baroque-frame-studio @ 4d5ab84 */
/*
 * Cadres baroques procéduraux
 * ---------------------------
 * Chaque cadre est décrit par un objet de paramètres (voir DEFAULTS) et dessiné
 * en SVG : le relief est une carte de hauteurs (canal rouge), éclairée par un
 * filtre SVG, puis colorée selon la matière (canal vert : 0 = principale,
 * 1 = secondaire). Le canal bleu dose le grain "sablé".
 *
 *   BaroqueFrames.build(params, ratio)    -> { svg, W, H, pad, inset, pw, ph }
 *   BaroqueFrames.wrap(img, params)       -> encadre une <img> (attributs width/height requis)
 *   BaroqueFrames.DEFAULTS / SCHEMA / BAND_TYPES / randomParams(seed)
 *
 * Les paramètres exportés par index.html se collent tels quels ici.
 */
(function () {
    "use strict";

    // ---------- Aléatoire déterministe ----------
    function hashString(str) {
        let h = 1779033703 ^ str.length;
        for (let i = 0; i < str.length; i++) {
            h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
            h = (h << 13) | (h >>> 19);
        }
        return (h >>> 0) || 1;
    }
    function rng(seed) {
        let a = typeof seed === "number" ? seed >>> 0 : hashString(String(seed));
        const next = () => {
            a |= 0; a = (a + 0x6d2b79f5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        return {
            next,
            range: (lo, hi) => lo + (hi - lo) * next(),
            int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * next()),
            pick: (arr) => arr[Math.floor(next() * arr.length)],
            chance: (p) => next() < p,
        };
    }

    // ---------- Paramètres ----------
    const BAND_TYPES = {
        bead:     "Baguette ronde",
        cove:     "Gorge creuse",
        ramp:     "Pente",
        flat:     "Plat",
        pearls:   "Rang de perles",
        rope:     "Corde torsadée",
        gadroons: "Godrons",
        leaves:   "Feuilles d'eau",
        eggs:     "Oves et dards",
        dentils:  "Denticules",
        sable:    "Or sablé + filet",
        scrolls:  "Rinceaux d'acanthe",
    };

    // une bande de moulure : type, largeur relative, hauteurs (lo/hi), matière (0/1)
    const band = (type, w, hi, lo, mat = 0) => ({ type, w, hi, lo, mat, ornMat: 0, density: 1, size: 1, slant: 0, flip: false, alt: false });

    const DEFAULTS = {
        thickness: 0.09,          // épaisseur / petit côté de la photo
        primary: "#c99a45",
        secondary: "#8f6a30",
        specSecondary: 0.6,
        liner: { on: false, width: 0.35, color: "#efe8d8" },
        light: {
            azimuth: 225, elevation: 42, relief: 9, softness: 0.9,
            shine: 0.85, shininess: 16, brightness: 1.55, ao: 0.8, grain: 0.12, grainSize: 0.9,
        },
        shadow: { inner: 0.5, wall: 0.18 },
        woodGrain: 0,             // veinage du bois, dessiné dans le sens de chaque côté
        bands: [
            band("bead", 0.14, 0.9, 0.45),
            band("cove", 0.22, 0.6, 0.3),
            band("bead", 0.1, 0.7, 0.35),
            band("ramp", 0.3, 0.55, 0.22),
            band("bead", 0.08, 0.5, 0.25),
        ],
        // Ornements d'angle et cartouches : désactivés (cadres minimalistes).
        corner: {
            style: "none", protrude: 0.05, center: 0.6,
            backing: false, backReach: 2.0, backHeight: 0.5, backWidth: 0.44,
            fanLobes: 7, fanSpread: 70, fanLength: 0.78, fanWidth: 0.2, fanAngle: 225,
            cartoucheSize: 0.5, rosettePetals: 8, rosetteSize: 0.45, blockSize: 1.0,
            boss: 0,
            leaves: false, leafReach: 2.0, leafWidth: 0.42, leafLobes: 4, leafCurl: 0.57, leafAcross: 0.42,
            volute: false, voluteAt: 1.3, voluteAcross: 0.66, voluteSize: 0.32, voluteTurns: 1.0, voluteWidth: 0.17, voluteFlip: false,
        },
        centers: {
            on: false, reach: 1.15, fanLobes: 5, fanLength: 0.55, voluteSize: 0.3, voluteWidth: 0.16, leafReach: 1.75, boss: 0.13,
        },
        seed: 1,
    };

    // Modèles de départ (minimalistes)
    const SMOOTH = [[0.14, 0.9, 0.45, "bead"], [0.22, 0.6, 0.3, "cove"], [0.1, 0.7, 0.35, "bead"], [0.3, 0.55, 0.22, "ramp"], [0.08, 0.5, 0.25, "bead"]];
    const PRESETS = [
        { name: "Doré lisse", params: { thickness: 0.09, primary: "#c99a45",
            bands: SMOOTH.map(([w, hi, lo, type]) => band(type, w, hi, lo, 0)) } },
        // même profil que "Doré lisse", tout en matière secondaire = bois sombre
        { name: "Bois sombre", params: { thickness: 0.09, primary: "#c99a45", secondary: "#3a2316", specSecondary: 0.18,
            woodGrain: 0.7, light: { brightness: 1.7, shine: 0.6, grain: 0.06 },
            bands: SMOOTH.map(([w, hi, lo, type]) => band(type, w, hi, lo, 1)) } },
        // "Doré lisse" + un fin rang de perles près de la photo
        { name: "Doré mouluré", params: { thickness: 0.09, primary: "#c99a45", bands: [
            band("bead", 0.14, 0.9, 0.45), band("cove", 0.22, 0.6, 0.3), band("bead", 0.1, 0.7, 0.35),
            band("ramp", 0.2, 0.55, 0.3), band("pearls", 0.1, 0.7, 0.3), band("bead", 0.06, 0.45, 0.22),
        ] } },
    ];

    // Description des réglages pour l'interface (index.html)
    const SCHEMA = [
        { group: "Cadre", items: [
            ["thickness", "Épaisseur", 0.03, 0.2, 0.005],
            ["primary", "Couleur principale", "color"],
            ["secondary", "Couleur secondaire", "color"],
        ]},
        { group: "Finition", items: [
            ["light.relief", "Relief", 1, 20, 0.1],
            ["light.shine", "Brillance", 0, 2, 0.01],
            ["light.grain", "Patine", 0, 0.5, 0.01],
            ["woodGrain", "Veinage du bois", 0, 1, 0.01],
            ["shadow.wall", "Ombre sur le mur", 0, 0.5, 0.01],
        ]},
    ];

    // Types de bandes proposés dans le studio, et réglages par bande
    const UI_BAND_TYPES = ["bead", "cove", "ramp", "flat", "pearls", "rope", "sable"];
    const BAND_SCHEMA = [
        ["w", "Largeur", 0.02, 0.7, 0.005],
        ["hi", "Hauteur", 0.05, 1, 0.01],
        ["mat", "Couleur secondaire", "bool"],
    ];
    // hauteur basse déduite de la hauteur réglée, selon le type
    const LO_RATIO = { bead: 0.5, cove: 0.5, ramp: 0.4, flat: 1, pearls: 0.45, rope: 0.45, sable: 0.5, gadroons: 0.45, leaves: 0.35, eggs: 0.4, dentils: 0.5, scrolls: 0.4 };

    const clone = (o) => JSON.parse(JSON.stringify(o));
    // fusionne des paramètres partiels avec les valeurs par défaut
    function normalize(p) {
        const out = clone(DEFAULTS);
        if (!p) return out;
        for (const k of Object.keys(p)) {
            if (k === "bands") continue;
            if (p[k] && typeof p[k] === "object" && !Array.isArray(p[k]) && out[k] && typeof out[k] === "object") Object.assign(out[k], p[k]);
            else out[k] = p[k];
        }
        if (Array.isArray(p.bands) && p.bands.length) {
            const base = DEFAULTS.bands[0];
            out.bands = p.bands.map((b) => Object.assign(clone(base), b));
        }
        return out;
    }

    // ---------- Utilitaires SVG ----------
    const f = (n) => (Math.round(n * 100) / 100).toString();
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    const enc = (h, mat, sab = 0.1) =>
        `rgb(${Math.round(clamp01(h) * 255)},${mat ? 255 : 0},${Math.round(clamp01(sab) * 255)})`;
    let uid = 0;

    function spiralPoints(cx, cy, r0, turns, dir, startAngle, steps = 56) {
        const pts = [];
        const total = turns * Math.PI * 2;
        for (let i = 0; i <= steps; i++) {
            const k = i / steps;
            const a = startAngle + dir * total * k;
            const r = r0 * Math.pow(0.12, k);
            pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        return pts;
    }
    const polyline = (pts) => "M" + pts.map((p) => f(p[0]) + " " + f(p[1])).join(" L");

    function ribbon(pts, w0, w1) {
        const L = [], Rr = [];
        for (let i = 0; i < pts.length; i++) {
            const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
            const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len, ny = dx / len;
            const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2;
            L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
            Rr.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
        }
        return polyline(L.concat(Rr.reverse())) + " Z";
    }
    function volute(pts, w, mat) {
        const end = pts[pts.length - 1];
        return [[1, 0.55], [0.62, 0.78], [0.25, 0.97]]
            .map(([k, h]) => `<path d="${ribbon(pts, w * k, w * k * 0.18)}" fill="${enc(h, mat)}"/>`)
            .join("") + `<circle cx="${f(end[0])}" cy="${f(end[1])}" r="${f(w * 0.22)}" fill="${enc(0.9, mat)}"/>`;
    }
    function leafPath(x0, y0, cx, cy, x1, y1, width, lobes) {
        const n = 44, left = [], right = [];
        for (let i = 0; i <= n; i++) {
            const t = i / n, mt = 1 - t;
            const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
            const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
            const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx);
            const dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len, ny = dx / len;
            let w = width * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75);
            if (lobes) w *= 0.72 + 0.28 * Math.abs(Math.sin(t * lobes * Math.PI));
            left.push([x + nx * w * 0.5, y + ny * w * 0.5]);
            right.push([x - nx * w * 0.5, y - ny * w * 0.5]);
        }
        return polyline(left.concat(right.reverse())) + " Z";
    }
    // feuille en relief : bord + coeur + nervure
    function leaf(x0, y0, cx, cy, x1, y1, width, lobes, mat) {
        return `<path d="${leafPath(x0, y0, cx, cy, x1, y1, width, lobes)}" fill="${enc(0.72, mat)}"/>` +
            `<path d="${leafPath(x0, y0, cx, cy, x1, y1, width * 0.5, 0)}" fill="${enc(0.85, mat)}"/>` +
            `<path d="M${f(x0)} ${f(y0)} Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}" fill="none" stroke="${enc(0.97, mat)}" stroke-width="${f(width * 0.08)}" stroke-linecap="round"/>`;
    }

    // ---------- Générateur ----------
    function build(params, ratio) {
        const P = normalize(params);
        const C = P.corner, CT = P.centers, LT = P.light;
        const R = rng(P.seed || 1);
        const id = "bf" + (++uid);

        const pw = 1000, ph = 1000 * ratio;
        const short = Math.min(pw, ph);
        const t = short * P.thickness;
        const l = P.liner.on ? t * P.liner.width : 0;
        const W = pw + 2 * (t + l), H = ph + 2 * (t + l);
        const pad = t * Math.max(0.05, C.protrude);
        const defs = [], body = [];

        // bandes
        const total = P.bands.reduce((s, b) => s + Math.max(0.001, b.w), 0) || 1;
        let acc = 0;
        const bands = P.bands.map((b) => {
            const a = (acc / total) * t;
            acc += Math.max(0.001, b.w);
            return Object.assign({}, b, { a, b: (acc / total) * t });
        });

        function linGrad(stops, horizontal) {
            const gid = id + "g" + defs.length;
            defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}">` +
                stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("") + `</linearGradient>`);
            return `url(#${gid})`;
        }
        const domeCache = {};
        function dome(edge, mat, peak = 1) {
            const key = f(edge) + "_" + mat + "_" + f(peak);
            if (domeCache[key]) return domeCache[key];
            const gid = id + "d" + defs.length;
            const stops = [0, 0.25, 0.45, 0.6, 0.72, 0.82, 0.9, 0.96, 1].map((r) =>
                `<stop offset="${r}" stop-color="${enc(edge + (peak - edge) * Math.sqrt(Math.max(0, 1 - r * r)), mat)}"/>`).join("");
            defs.push(`<radialGradient id="${gid}" cx="0.45" cy="0.45" r="0.55">${stops}</radialGradient>`);
            return (domeCache[key] = `url(#${gid})`);
        }

        function bandSVG(bd, L) {
            const { a, b } = bd;
            const w = b - a, c = (a + b) / 2;
            const m = bd.mat ? 1 : 0, om = bd.ornMat ? 1 : 0;
            const lo = bd.lo, hi = bd.hi, sz = bd.size, den = bd.density;
            const out = [];
            const repeat = (period, fn) => {
                const n = Math.max(1, Math.round(L / Math.max(1, period)));
                const p = L / n;
                for (let i = 0; i < n; i++) fn((i + 0.5) * p, p, i);
            };
            const rect = (fill) => out.push(`<rect x="0" y="${f(a)}" width="${f(L)}" height="${f(w)}" fill="${fill}"/>`);
            switch (bd.type) {
                case "bead": rect(linGrad([[0, enc(lo, m)], [0.5, enc(hi, m)], [1, enc(lo, m)]])); break;
                case "cove": rect(linGrad([[0, enc(hi, m)], [0.5, enc(lo, m)], [1, enc(hi, m)]])); break;
                case "ramp": rect(linGrad(bd.flip ? [[0, enc(lo, m)], [1, enc(hi, m)]] : [[0, enc(hi, m)], [1, enc(lo, m)]])); break;
                case "flat": rect(enc(lo, m)); break;
                case "pearls": {
                    rect(linGrad([[0, enc(lo + 0.08, m)], [0.5, enc(lo, m)], [1, enc(lo + 0.08, m)]]));
                    const g = dome(lo, om, hi);
                    repeat(w * den * (bd.alt ? 0.62 : 1.0), (u, p, i) => {
                        const r = (bd.alt ? (i % 2 ? 0.22 : 0.34) : 0.42) * w * sz;
                        out.push(`<circle cx="${f(u)}" cy="${f(c)}" r="${f(r)}" fill="${g}"/>`);
                    });
                    break;
                }
                case "rope": {
                    rect(enc(lo, m));
                    const g = dome(lo, om, hi);
                    const ang = bd.slant || -38;
                    repeat(w * 0.55 * den, (u) => out.push(`<ellipse cx="${f(u)}" cy="${f(c)}" rx="${f(w * 0.56 * sz)}" ry="${f(w * 0.2 * sz)}" transform="rotate(${ang * (bd.flip ? -1 : 1)} ${f(u)} ${f(c)})" fill="${g}"/>`));
                    break;
                }
                case "gadroons": {
                    rect(enc(lo, m));
                    const g = dome(lo, om, hi);
                    repeat(w * 0.42 * den, (u) => out.push(`<ellipse cx="${f(u)}" cy="${f(c)}" rx="${f(w * 0.18 * sz)}" ry="${f(w * 0.56 * sz)}" transform="rotate(${bd.slant * (bd.flip ? -1 : 1)} ${f(u)} ${f(c)})" fill="${g}"/>`));
                    break;
                }
                case "leaves": {
                    rect(enc(lo, m));
                    const ridge = linGrad([[0, enc(lo + 0.1, om)], [0.5, enc(hi, om)], [1, enc(lo + 0.1, om)]], true);
                    repeat(w * 0.75 * den, (u, p) => {
                        const base = bd.flip ? a : b, tip = bd.flip ? b - w * 0.05 : a + w * 0.05;
                        const tipS = base + (tip - base) * sz;
                        const hw = p * 0.46;
                        out.push(`<path d="M${f(u - hw)} ${f(base)} Q${f(u - hw)} ${f(tipS + (base - tipS) * 0.25)} ${f(u)} ${f(tipS)} Q${f(u + hw)} ${f(tipS + (base - tipS) * 0.25)} ${f(u + hw)} ${f(base)} Z" fill="${ridge}"/>`);
                    });
                    break;
                }
                case "eggs": {
                    rect(linGrad([[0, enc(lo + 0.15, m)], [0.5, enc(lo, m)], [1, enc(lo + 0.15, m)]]));
                    const g = dome(lo, om, hi);
                    repeat(w * 0.95 * den, (u, p) => {
                        out.push(`<ellipse cx="${f(u)}" cy="${f(c)}" rx="${f(p * 0.4 * sz)}" ry="${f(w * 0.46 * sz)}" fill="${enc(lo * 0.6, om)}"/>`);
                        out.push(`<ellipse cx="${f(u)}" cy="${f(c + w * 0.03)}" rx="${f(p * 0.3 * sz)}" ry="${f(w * 0.36 * sz)}" fill="${g}"/>`);
                        const du = u + p / 2;
                        out.push(`<path d="M${f(du - p * 0.06)} ${f(a + w * 0.12)} L${f(du + p * 0.06)} ${f(a + w * 0.12)} L${f(du)} ${f(b - w * 0.1)} Z" fill="${enc(hi * 0.85, om)}"/>`);
                    });
                    break;
                }
                case "dentils": {
                    rect(enc(lo, m));
                    repeat(w * 0.7 * den, (u, p) => {
                        const bw = p * 0.55 * sz, bh = w * 0.75;
                        out.push(`<rect x="${f(u - bw / 2)}" y="${f(c - bh / 2)}" width="${f(bw)}" height="${f(bh)}" fill="${enc(hi, om)}"/>`);
                    });
                    break;
                }
                case "sable": {
                    out.push(`<rect x="0" y="${f(a)}" width="${f(L)}" height="${f(w)}" fill="${enc(lo, m, 1)}"/>`);
                    const fw = w * 0.12 * sz;
                    out.push(`<rect x="0" y="${f(c - fw / 2)}" width="${f(L)}" height="${f(fw)}" fill="${linGrad([[0, enc(lo, om)], [0.5, enc(hi * 0.9, om)], [1, enc(lo, om)]])}"/>`);
                    break;
                }
                case "scrolls": {
                    out.push(`<rect x="0" y="${f(a)}" width="${f(L)}" height="${f(w)}" fill="${enc(lo, m, 0.85)}"/>`);
                    repeat(w * 2.1 * den, (u, p, i) => {
                        const dir = (i % 2 ? 1 : -1) * (bd.flip ? -1 : 1);
                        const cx = u - dir * p * 0.18, cy = c + dir * w * 0.06;
                        const pts = spiralPoints(cx, cy, w * 0.42 * sz, 1.05, dir, dir > 0 ? Math.PI : 0);
                        out.push(volute(pts, w * 0.2 * sz, om));
                        const stem = `M${f(cx - w * 0.4 * sz)} ${f(cy)} Q${f(u + p * 0.3 * dir)} ${f(c - dir * w * 0.42)} ${f(u + p * 0.55 * dir)} ${f(c + dir * w * 0.05)}`;
                        [[w * 0.15, 0.55], [w * 0.1, 0.75], [w * 0.045, 0.95]].forEach(([sw, h]) =>
                            out.push(`<path d="${stem}" fill="none" stroke="${enc(h * hi, om)}" stroke-width="${f(sw * 0.7 * sz)}" stroke-linecap="round"/>`));
                        const lx = u + dir * p * 0.25;
                        out.push(leaf(lx, c + dir * w * 0.3, lx + dir * p * 0.15, c - dir * w * 0.1, lx + dir * p * 0.42, c - dir * w * 0.36, w * 0.32 * sz, 3, om));
                        out.push(`<circle cx="${f(u + dir * p * 0.5)}" cy="${f(c + dir * w * 0.28)}" r="${f(w * 0.09 * sz)}" fill="${dome(0.5, om)}"/>`);
                    });
                    break;
                }
            }
            return out.join("");
        }

        // côtés coupés en onglet
        const sideSVG = (L) => bands.map((bd) => bandSVG(bd, L)).join("");
        const clipH = id + "ch", clipV = id + "cv";
        defs.push(`<clipPath id="${clipH}"><path d="M0 0 H${f(W)} L${f(W - t)} ${f(t)} H${f(t)} Z"/></clipPath>`);
        defs.push(`<clipPath id="${clipV}"><path d="M0 0 H${f(H)} L${f(H - t)} ${f(t)} H${f(t)} Z"/></clipPath>`);
        const sh = sideSVG(W), sv = sideSVG(H);
        body.push(`<g clip-path="url(#${clipH})">${sh}</g>`);
        body.push(`<g transform="translate(${f(W)} 0) rotate(90)"><g clip-path="url(#${clipV})">${sv}</g></g>`);
        body.push(`<g transform="translate(${f(W)} ${f(H)}) rotate(180)"><g clip-path="url(#${clipH})">${sh}</g></g>`);
        body.push(`<g transform="translate(0 ${f(H)}) rotate(270)"><g clip-path="url(#${clipV})">${sv}</g></g>`);

        // angle (coin haut-gauche, puis symétries)
        function cornerSVG() {
            const o = [], k = t, om = 0;
            const cx = k * C.center, cy = k * C.center;
            if (C.style === "block") {
                const s = k * C.blockSize;
                o.push(`<rect x="0" y="0" width="${f(s)}" height="${f(s)}" fill="${enc(0.55, om)}"/>`);
                o.push(`<rect x="${f(s * 0.08)}" y="${f(s * 0.08)}" width="${f(s * 0.84)}" height="${f(s * 0.84)}" fill="${linGrad([[0, enc(0.62, om)], [0.5, enc(0.45, om)], [1, enc(0.62, om)]])}"/>`);
            }
            if (C.backing) {
                const reach = k * C.backReach, bw = k * C.backWidth, bh = C.backHeight;
                o.push(`<ellipse cx="${f(reach * 0.5)}" cy="${f(k * 0.48)}" rx="${f(reach * 0.52)}" ry="${f(bw)}" fill="${enc(bh, om, 0.6)}"/>`);
                o.push(`<ellipse cx="${f(k * 0.48)}" cy="${f(reach * 0.5)}" rx="${f(bw)}" ry="${f(reach * 0.52)}" fill="${enc(bh, om, 0.6)}"/>`);
                o.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(k * 0.72 * Math.max(0.4, C.backWidth / 0.44))}" fill="${enc(bh + 0.02, om, 0.4)}"/>`);
            }
            [[1, 0], [0, 1]].forEach(([ax]) => {
                const P2 = (along, across) => (ax ? [along, across] : [across, along]);
                if (C.leaves) {
                    const reach = k * C.leafReach;
                    const [x0, y0] = P2(k * (C.center + 0.1), k * C.center);
                    const [qx, qy] = P2(reach * 0.62, k * (C.leafAcross - C.leafCurl * 0.65));
                    const [x1, y1] = P2(reach, k * C.leafAcross);
                    o.push(leaf(x0, y0, qx, qy, x1, y1, k * C.leafWidth, C.leafLobes, om));
                }
                if (C.volute) {
                    const [sx, sy] = P2(k * C.voluteAt, k * C.voluteAcross);
                    let dir = ax ? 1 : -1;
                    if (C.voluteFlip) dir = -dir;
                    const start = ax ? (C.voluteFlip ? Math.PI / 2 : -Math.PI / 2) : (C.voluteFlip ? 0 : Math.PI);
                    o.push(volute(spiralPoints(sx, sy, k * C.voluteSize, C.voluteTurns, dir, start), k * C.voluteWidth, om));
                }
            });
            if (C.style === "shell") {
                const base = (C.fanAngle * Math.PI) / 180, spread = (C.fanSpread * Math.PI) / 180;
                const n = Math.max(1, Math.round(C.fanLobes));
                for (let i = 0; i < n; i++) {
                    const ang = n === 1 ? base : base - spread + (2 * spread * i) / (n - 1);
                    const mid = (n - 1) / 2 || 1;
                    const len = k * C.fanLength * (1 - 0.23 * Math.abs(i - (n - 1) / 2) / mid);
                    const x1 = cx + Math.cos(ang) * len, y1 = cy + Math.sin(ang) * len;
                    const qx = cx + Math.cos(ang + 0.15) * len * 0.55, qy = cy + Math.sin(ang + 0.15) * len * 0.55;
                    o.push(`<path d="${leafPath(cx, cy, qx, qy, x1, y1, k * C.fanWidth, 0)}" fill="${enc(0.8, om)}"/>`);
                    o.push(`<path d="M${f(cx)} ${f(cy)} Q${f(qx)} ${f(qy)} ${f(x1)} ${f(y1)}" fill="none" stroke="${enc(0.95, om)}" stroke-width="${f(k * C.fanWidth * 0.15)}" stroke-linecap="round"/>`);
                }
            } else if (C.style === "cartouche") {
                const s = C.cartoucheSize, ex0 = cx * 0.92, ey0 = cy * 0.92;
                o.push(`<ellipse cx="${f(ex0)}" cy="${f(ey0)}" rx="${f(k * s)}" ry="${f(k * s * 0.8)}" transform="rotate(45 ${f(ex0)} ${f(ey0)})" fill="${enc(0.75, om)}"/>`);
                o.push(`<ellipse cx="${f(ex0)}" cy="${f(ey0)}" rx="${f(k * s * 0.72)}" ry="${f(k * s * 0.54)}" transform="rotate(45 ${f(ex0)} ${f(ey0)})" fill="${enc(0.45, om, 1)}"/>`);
                for (let i = 0; i < 14; i++) {
                    const a = (i / 14) * Math.PI * 2;
                    const ex = Math.cos(a) * k * s * 0.86, ey = Math.sin(a) * k * s * 0.67;
                    o.push(`<circle cx="${f(ex0 + (ex - ey) * Math.SQRT1_2)}" cy="${f(ey0 + (ex + ey) * Math.SQRT1_2)}" r="${f(k * s * 0.09)}" fill="${dome(0.6, om)}"/>`);
                }
            } else if (C.style === "rosette" || C.style === "block") {
                const rs = k * C.rosetteSize, n = Math.max(3, Math.round(C.rosettePetals));
                const rcx = C.style === "block" ? k * C.blockSize / 2 : cx, rcy = rcx;
                o.push(`<circle cx="${f(rcx)}" cy="${f(rcy)}" r="${f(rs)}" fill="${enc(0.5, om)}"/>`);
                for (let i = 0; i < n; i++) {
                    const ang = (i / n) * Math.PI * 2;
                    const x1 = rcx + Math.cos(ang) * rs * 0.95, y1 = rcy + Math.sin(ang) * rs * 0.95;
                    o.push(leaf(rcx, rcy, (rcx + x1) / 2 + Math.cos(ang + 1.2) * rs * 0.08, (rcy + y1) / 2 + Math.sin(ang + 1.2) * rs * 0.08, x1, y1, rs * (2.4 / n) * 1.2, 0, om));
                }
                o.push(`<circle cx="${f(rcx)}" cy="${f(rcy)}" r="${f(rs * 0.3)}" fill="${dome(0.6, om)}"/>`);
            }
            if (C.boss > 0 && C.style !== "block" && C.style !== "rosette") o.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(k * C.boss)}" fill="${dome(0.6, om)}"/>`);
            return o.join("");
        }
        const regionId = id + "rg";
        defs.push(`<clipPath id="${regionId}"><path clip-rule="evenodd" d="M${f(-pad)} ${f(-pad)} H${f(W + pad)} V${f(H + pad)} H${f(-pad)} Z M${f(t)} ${f(t)} V${f(H - t)} H${f(W - t)} V${f(t)} Z"/></clipPath>`);
        const corner = cornerSVG();
        const corners = ["", `translate(${f(W)} 0) scale(-1 1)`, `translate(0 ${f(H)}) scale(1 -1)`, `translate(${f(W)} ${f(H)}) scale(-1 -1)`]
            .map((tr) => `<g transform="${tr}">${corner}</g>`).join("");

        let centers = "";
        if (CT.on) {
            const mk = (L) => {
                const o = [], u = L / 2, k = t, om = 0;
                o.push(`<ellipse cx="${f(u)}" cy="${f(k * 0.5)}" rx="${f(k * CT.reach)}" ry="${f(k * 0.44)}" fill="${enc(0.5, om, 0.6)}"/>`);
                [-1, 1].forEach((d) => {
                    if (CT.voluteSize > 0) o.push(volute(spiralPoints(u + d * k * 0.72, k * 0.52, k * CT.voluteSize, 1.0, d, d > 0 ? Math.PI : 0), k * CT.voluteWidth, om));
                    if (CT.leafReach > 0.95) o.push(leaf(u + d * k * 0.95, k * 0.62, u + d * k * (0.95 + (CT.leafReach - 0.95) * 0.45), k * 0.1, u + d * k * CT.leafReach, k * 0.4, k * 0.3, 3, om));
                });
                const n = Math.round(CT.fanLobes);
                for (let i = 0; i < n; i++) {
                    const ang = n === 1 ? -Math.PI / 2 : -Math.PI / 2 - 1.0 + (2.0 * i) / (n - 1);
                    const x1 = u + Math.cos(ang) * k * CT.fanLength, y1 = k * 0.62 + Math.sin(ang) * k * CT.fanLength;
                    o.push(`<path d="${leafPath(u, k * 0.62, (u + x1) / 2, (k * 0.62 + y1) / 2 - k * 0.04, x1, y1, k * 0.18, 0)}" fill="${enc(0.82, om)}"/>`);
                }
                if (CT.boss > 0) o.push(`<circle cx="${f(u)}" cy="${f(k * 0.62)}" r="${f(k * CT.boss)}" fill="${dome(0.6, om)}"/>`);
                return o.join("");
            };
            const cH = mk(W), cV = mk(H);
            centers = `<g>${cH}</g><g transform="translate(${f(W)} 0) rotate(90)">${cV}</g><g transform="translate(${f(W)} ${f(H)}) rotate(180)">${cH}</g><g transform="translate(0 ${f(H)}) rotate(270)">${cV}</g>`;
        }
        body.push(`<g clip-path="url(#${regionId})">${centers}${corners}</g>`);

        // éclairage
        const s = t / 100;
        const ao = LT.ao;
        const filt = id + "f";
        defs.push(`
<filter id="${filt}" x="${f(-pad)}" y="${f(-pad)}" width="${f(W + 2 * pad)}" height="${f(H + 2 * pad)}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
  <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="hA"/>
  <feTurbulence type="fractalNoise" baseFrequency="${f(LT.grainSize / s)}" numOctaves="2" seed="${R.int(1, 999)}" result="nz"/>
  <feColorMatrix in="nz" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 -0.35" result="nzA"/>
  <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="sabA"/>
  <feComposite in="nzA" in2="sabA" operator="in" result="grain"/>
  <feComposite in="hA" in2="grain" operator="arithmetic" k2="1" k3="${f(LT.grain)}" result="bump0"/>
  <feGaussianBlur in="bump0" stdDeviation="${f(LT.softness * s)}" result="bump"/>
  <feDiffuseLighting in="bump" surfaceScale="${f(LT.relief * s)}" diffuseConstant="1" lighting-color="#ffffff" result="diff">
    <feDistantLight azimuth="${LT.azimuth}" elevation="${LT.elevation}"/>
  </feDiffuseLighting>
  <feSpecularLighting in="bump" surfaceScale="${f(LT.relief * s)}" specularConstant="${f(LT.shine)}" specularExponent="${LT.shininess}" lighting-color="#fff4d6" result="spec0">
    <feDistantLight azimuth="${LT.azimuth}" elevation="${Math.min(89, LT.elevation + 10)}"/>
  </feSpecularLighting>
  <feColorMatrix in="SourceGraphic" type="matrix" values="0 1 0 0 0  0 1 0 0 0  0 1 0 0 0  0 0 0 0 1" result="mG"/>
  <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 1 0 0 0" result="mA"/>
  <feComposite in="spec0" in2="mG" operator="arithmetic" k1="${f(-(1 - P.specSecondary))}" k2="1" result="spec"/>
  <feFlood flood-color="${P.primary}" result="c1"/>
  <feFlood flood-color="${P.secondary}" result="c2"/>
  <feComposite in="c2" in2="mA" operator="in" result="c2m"/>
  <feComposite in="c2m" in2="c1" operator="over" result="albedo"/>
  <feColorMatrix in="bump" type="matrix" values="0 0 0 ${f(ao)} ${f(1 - ao)}  0 0 0 ${f(ao)} ${f(1 - ao)}  0 0 0 ${f(ao)} ${f(1 - ao)}  0 0 0 0 1" result="ao"/>
  <feComposite in="albedo" in2="diff" operator="arithmetic" k1="${f(LT.brightness)}" result="lit0"/>
  <feComposite in="lit0" in2="ao" operator="arithmetic" k1="1" result="lit"/>
  <feComposite in="lit" in2="spec" operator="arithmetic" k2="1" k3="0.75" result="col"/>
  <feComposite in="col" in2="SourceAlpha" operator="in"/>
</filter>`);

        // marie-louise + ombre portée sur la photo
        const holeW = W - 2 * t, holeH = H - 2 * t;
        const over = [];
        if (P.liner.on) {
            over.push(`<path fill-rule="evenodd" fill="${P.liner.color}" d="M${f(t)} ${f(t)} h${f(holeW)} v${f(holeH)} h${f(-holeW)} Z M${f(t + l)} ${f(t + l)} v${f(ph)} h${f(pw)} v${f(-ph)} Z"/>`);
            over.push(`<rect x="${f(t + l - 2 * s)}" y="${f(t + l - 2 * s)}" width="${f(pw + 4 * s)}" height="${f(ph + 4 * s)}" fill="none" stroke="rgba(0,0,0,0.25)" stroke-width="${f(1.6 * s)}"/>`);
        }
        if (P.shadow.inner > 0) {
            const shClip = id + "sc", shBlur = id + "sb";
            defs.push(`<clipPath id="${shClip}"><rect x="${f(t)}" y="${f(t)}" width="${f(holeW)}" height="${f(holeH)}"/></clipPath>`);
            defs.push(`<filter id="${shBlur}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${f(5 * s)}"/></filter>`);
            const az = (LT.azimuth * Math.PI) / 180, off = 6 * s;
            const ox = -Math.cos(az) * off, oy = -Math.sin(az) * off;
            over.push(`<g clip-path="url(#${shClip})"><path filter="url(#${shBlur})" fill="rgba(20,12,4,${P.shadow.inner})" fill-rule="evenodd" d="M${f(t - 40 * s)} ${f(t - 40 * s)} h${f(holeW + 80 * s)} v${f(holeH + 80 * s)} h${f(-holeW - 80 * s)} Z M${f(t + ox)} ${f(t + oy)} v${f(holeH)} h${f(holeW)} v${f(-holeH)} Z"/></g>`);
        }

        let grainSVG = "";
        if (P.woodGrain > 0) {
            const G = rng((P.seed || 1) * 7 + 3);
            const lines = (L) => {
                const o = [];
                const n = Math.round(t / (3 * s));
                for (let i = 0; i < n; i++) {
                    const v = (i + G.next()) * (t / n);
                    const amp = G.range(0.2, 1.4) * s, freq = G.range(0.004, 0.02) / s, ph0 = G.range(0, 6.28);
                    const pts = [];
                    for (let u = -10; u <= L + 10; u += 30 * s) pts.push([u, v + Math.sin(u * freq + ph0) * amp + Math.sin(u * freq * 3.1) * amp * 0.3]);
                    const op = G.range(0.04, 0.28) * P.woodGrain;
                    const sw = G.range(0.3, 1.6) * s;
                    o.push(`<path d="${polyline(pts)}" fill="none" stroke="#1a0d05" stroke-opacity="${f(op)}" stroke-width="${f(sw)}"/>`);
                }
                return o.join("");
            };
            const gh = lines(W), gv = lines(H);
            grainSVG = `<g style="mix-blend-mode:multiply">` +
                `<g clip-path="url(#${clipH})">${gh}</g>` +
                `<g transform="translate(${f(W)} 0) rotate(90)"><g clip-path="url(#${clipV})">${gv}</g></g>` +
                `<g transform="translate(${f(W)} ${f(H)}) rotate(180)"><g clip-path="url(#${clipH})">${gh}</g></g>` +
                `<g transform="translate(0 ${f(H)}) rotate(270)"><g clip-path="url(#${clipV})">${gv}</g></g></g>`;
        }

        const svg =
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-pad)} ${f(-pad)} ${f(W + 2 * pad)} ${f(H + 2 * pad)}" aria-hidden="true">` +
            `<defs>${defs.join("")}</defs>${over.join("")}<g filter="url(#${filt})">${body.join("")}</g>${grainSVG}</svg>`;
        return { svg, W, H, pad, inset: t + l, pw, ph, wall: P.shadow.wall };
    }

    // ---------- Variations aléatoires (pour la galerie) ----------
    function randomParams(seed) {
        const R = rng(seed);
        const p = normalize(clone(R.pick(PRESETS).params));
        p.thickness = Math.max(0.05, p.thickness + R.range(-0.015, 0.02));
        p.seed = R.int(1, 999);
        return p;
    }

    // ---------- Intégration dans la page ----------
    const STYLE = `
.bf { position: relative; width: 100%; }
.bf > img { position: absolute; object-fit: cover; display: block; }
.bf > svg { position: absolute; overflow: visible; pointer-events: none; }
`;
    function injectStyle() {
        if (document.getElementById("bf-style")) return;
        const st = document.createElement("style");
        st.id = "bf-style";
        st.textContent = STYLE;
        document.head.appendChild(st);
    }
    function wrap(img, params) {
        injectStyle();
        const w = +img.getAttribute("width") || img.naturalWidth || 3;
        const h = +img.getAttribute("height") || img.naturalHeight || 2;
        const fr = build(params, h / w);
        let box = img.closest(".bf");
        if (!box) { box = document.createElement("div"); img.replaceWith(box); }
        box.className = "bf";
        box.style.aspectRatio = `${fr.W} / ${fr.H}`;
        box.innerHTML = "";
        Object.assign(img.style, {
            left: (fr.inset / fr.W) * 100 + "%", top: (fr.inset / fr.H) * 100 + "%",
            width: (fr.pw / fr.W) * 100 + "%", height: (fr.ph / fr.H) * 100 + "%",
        });
        box.appendChild(img);
        box.insertAdjacentHTML("beforeend", fr.svg);
        const svg = box.lastElementChild;
        Object.assign(svg.style, {
            left: (-fr.pad / fr.W) * 100 + "%", top: (-fr.pad / fr.H) * 100 + "%",
            width: ((fr.W + 2 * fr.pad) / fr.W) * 100 + "%", height: ((fr.H + 2 * fr.pad) / fr.H) * 100 + "%",
            filter: fr.wall > 0 ? `drop-shadow(0 6px 10px rgba(0,0,0,${fr.wall})) drop-shadow(0 1px 2px rgba(0,0,0,${fr.wall * 1.1}))` : "none",
        });
        return box;
    }

    window.BaroqueFrames = { build, wrap, normalize, randomParams, DEFAULTS, PRESETS, SCHEMA, BAND_SCHEMA, BAND_TYPES, UI_BAND_TYPES, LO_RATIO };
})();
