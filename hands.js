// Photographic foreground poses. All measures in the pose tables are viewport
// fractions, so the wrist stays attached to the frame at any resolution.
(() => {
    'use strict';
    const poses = {
        beer: [
            [0, .74, 1.07, .54, 7],
            [.24, .69, .50, .58, 0],
            [.42, .65, .49, .62, -5],
            [.61, .49, .78, .96, -40],
            [.74, .49, .80, .96, -42],
            [.90, .68, .51, .58, -1],
            [1, .73, 1.07, .54, 6]
        ],
        smoke: [
            [0, .73, 1.05, .49, 5],
            [.17, .65, .54, .52, 0],
            [.31, .64, .54, .52, -2],
            [.47, .51, .79, .76, -26],
            [.58, .50, .80, .77, -28],
            [.72, .62, .53, .55, -4],
            [.90, .65, .55, .52, 0],
            [1, .73, 1.04, .50, 5]
        ],
        punch: [
            [0, .70, .91, .54, 7],
            [.12, .73, .89, .56, 8],
            [.32, .44, .38, .68, 0],
            [.43, .46, .405, .65, 1],
            [.72, .64, .70, .58, 5],
            [1, .75, .96, .53, 8]
        ]
    };
    const seconds = {beer: 2.8, smoke: 3.6, punch: .34};
    const files = {idle: 'ruka', beer: 'pivo', smoke: 'cigareta', punch: 'saka'};
    const aspect = {idle: 346 / 159, beer: 999 / 1504, smoke: 352 / 425, punch: 1448 / 1086};
    const ease = v => v * v * (3 - 2 * v);
    function sample(keys, progress) {
        let next = 1;
        while (next < keys.length - 1 && progress > keys[next][0]) next++;
        const a = keys[next - 1], b = keys[next];
        const fraction = ease(Math.max(0, Math.min(1, (progress - a[0]) / (b[0] - a[0]))));
        return a.slice(1).map((value, i) => value + (b[i + 1] - value) * fraction);
    }

    // Sample a softly mottled alpha texture once. The puffs reuse the bitmap
    // as composited DOM layers and leave the 3D framebuffer untouched.
    function smokeTexture() {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        const ctx = c.getContext('2d');
        let seed = 127;
        function random() {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        }
        for (let i = 0; i < 32; i++) {
            const theta = random() * Math.PI * 2;
            const rad = Math.sqrt(random()) * 20;
            const x = 48 + Math.cos(theta) * rad;
            const y = 48 + Math.sin(theta) * rad * .8;
            const radius = 10 + random() * 18;
            const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
            g.addColorStop(0, 'rgba(230,228,218,.22)');
            g.addColorStop(1, 'rgba(220,219,210,0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
        return c.toDataURL();
    }

    // The paper wrap follows the exact coordinates of the existing hand pose.
    // Drawing it separately keeps the photographed fingers and original ember.
    function paperWrap() {
        const c = document.createElement('canvas');
        c.width = 352;
        c.height = 425;
        c.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;display:none;pointer-events:none;';
        const ctx = c.getContext('2d');
        ctx.translate(17, 26);
        ctx.rotate(-.555);
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.quadraticCurveTo(-15, 25, -10.5, 65);
        ctx.lineTo(-8.8, 92);
        ctx.quadraticCurveTo(0, 94, 8.7, 91);
        ctx.lineTo(9.1, 62);
        ctx.quadraticCurveTo(10, 23, 11.6, 0);
        ctx.quadraticCurveTo(1, 4, -11, 0);
        ctx.clip();
        const paper = ctx.createLinearGradient(-14, 0, 13, 0);
        for (const [at, shade] of [[0,'#a59a89'],[.24,'#d7cdbf'],[.53,'#f3efe9'],[.77,'#e1dbd4'],[1,'#a79c8f']]) {
            paper.addColorStop(at, shade);
        }
        ctx.fillStyle = paper;ctx.fillRect(-15, 0, 30, 95);
        ctx.fillStyle = 'rgba(255,255,255,.16)';ctx.fillRect(-15, 67, 30, 28);
        ctx.fillStyle = 'rgba(102,88,73,.17)';ctx.fillRect(-15, 67, 30, 1);
        ctx.strokeStyle = 'rgba(131,115,91,.28)';
        ctx.beginPath();ctx.moveTo(-6, 2);ctx.quadraticCurveTo(-8, 33, -4.5, 67);ctx.stroke();
        const ash = ctx.createLinearGradient(0, 0, 0, 9);
        ash.addColorStop(0, 'rgba(64,48,38,.78)');ash.addColorStop(1, 'rgba(109,79,56,0)');
        ctx.fillStyle = ash;ctx.fillRect(-15, 0, 30, 9);
        return c;
    }

    window.createHands = function createHands(container) {
        // A DIV is the usual HUD target. A sibling overlay also works when a
        // caller passes the game's WebGL canvas instead.
        const host = container instanceof HTMLCanvasElement ? container.parentElement : container;
        const layer = document.createElement('div');
        layer.setAttribute('aria-hidden', 'true');
        layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;contain:strict;';
        host.appendChild(layer);
        const imgs = {};
        for (const [kind, basename] of Object.entries(files)) {
            const img = new Image();
            img.alt = '';
            img.draggable = false;
            img.src = 'assets/hands/' + basename + '.webp';
            img.style.cssText = 'position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;will-change:transform;display:none;pointer-events:none;user-select:none;';
            layer.appendChild(img);
            imgs[kind] = img;
        }
        const wrap = paperWrap();
        layer.appendChild(wrap);
        const ember = document.createElement('div');
        ember.style.cssText = 'position:absolute;left:0;top:0;width:10px;height:7px;display:none;pointer-events:none;background:radial-gradient(ellipse,#ffd192 0%,#ec702994 32%,transparent 72%);';
        layer.appendChild(ember);
        let plume = null;
        const puffs = [];
        let active = '', time = 0, elapsed = 0, actionDuration = 1, phase = 0, emission = 0, breath = 0;
        let shown = true, displayed = '', viewportW = 0, viewportH = 0;
        const resize = () => {
            const box = layer.getBoundingClientRect();
            viewportW = box.width;
            viewportH = box.height;
        };
        const observer = new ResizeObserver(resize);
        observer.observe(layer);
        resize();

        function emit(x, y, exhale) {
            if (!plume) plume = smokeTexture();
            let p = puffs.find(item => item.age >= item.life);
            if (!p) {
                if (puffs.length >= 26) return;
                const el = new Image();
                el.src = plume;
                el.alt = '';
                el.style.cssText = 'position:absolute;left:-48px;top:-48px;width:96px;height:96px;max-width:none;pointer-events:none;will-change:transform,opacity;';
                layer.appendChild(el);
                p = {el};
                puffs.push(p);
            }
            p.x = x; p.y = y; p.age = 0;
            p.life = exhale ? 1.4 : 1.05;
            p.seed = Math.random() * Math.PI * 2;
            p.dir = exhale ? -13 - Math.random() * 12 : Math.random() * 9 - 2;
            p.exhale = exhale;
            p.el.style.display = 'block';
        }
        function updatePuffs(dt) {
            const units = viewportH / 850;
            for (const p of puffs) {
                if (p.age >= p.life) continue;
                p.age += dt;
                const t = Math.min(1, p.age / p.life);
                if (t >= 1) {
                    p.el.style.display = 'none';
                    continue;
                }
                const swirl = Math.sin(t * 7 + p.seed);
                const x = p.x + (p.dir * t + swirl * t * (p.exhale ? 16 : 9)) * units;
                const y = p.y - t * (p.exhale ? 155 : 110) * units;
                const size = (p.exhale ? .34 + t * 1.6 : .12 + t * .58) * units;
                p.el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + (p.seed + t) + 'rad) scale(' + size + ',' + size * (p.exhale ? 1 : 1.6) + ')';
                p.el.style.opacity = String((1 - t) * (p.exhale ? .43 : .65));
            }
        }
        function update(dt, motion = 0) {
            if (!shown) return;
            dt = Math.max(0, Math.min(.12, Number(dt) || 0));
            time += dt;
            elapsed += dt;
            const walk = Math.max(0, Math.min(1, Number(motion) || 0));
            phase += dt * (5.9 + 2.5 * walk) * walk;
            const duration = actionDuration;
            if (elapsed >= duration) active = '';
            const t = Math.min(1, elapsed / duration);
            const kind = active || 'idle';
            if (displayed !== kind) {
                if (displayed) imgs[displayed].style.display = 'none';
                imgs[kind].style.display = 'block';
                displayed = kind;
            }
            const W = viewportW, H = viewportH;
            if (!W || !H) { resize(); return; }
            const pose = active ? sample(poses[kind], t) : [.696, .846, .183, 0];
            const bob = active ? .33 : 1;
            const x = W * pose[0] + H * bob * .006 * Math.sin(phase) * walk;
            const y = H * (pose[1] + bob * (.002 * Math.sin(time * 1.8) + .004 * Math.cos(phase * 2) * walk));
            const height = H * pose[2];
            const angle = pose[3] * Math.PI / 180;
            const img = imgs[kind];
            // Lower and raise the resting arm during the change of pose.
            if (active) {
                const blendTime = kind === 'punch' ? .038 : .14;
                const secondsFromEdge = Math.min(elapsed, duration - elapsed);
                const resting = imgs.idle;
                if (secondsFromEdge < blendTime) {
                    const drop = ease(Math.max(0, secondsFromEdge / blendTime));
                    const restScale = H * .183 / (resting.naturalHeight || 159);
                    resting.style.display = 'block';
                    resting.style.transform = 'translate3d(' + W * .696 + 'px,' + H * (.846 + drop * .19) + 'px,0) scale(' + restScale + ')';
                } else {
                    resting.style.display = 'none';
                }
            }
            const nativeHeight = img.naturalHeight || 425;
            const nativeWidth = img.naturalWidth || nativeHeight * aspect[kind];
            // Keep the layer rasterized at photographic resolution; only its
            // compositor transform changes as the arm moves.
            img.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + angle + 'rad) scale(' + (height * aspect[kind] / nativeWidth) + ',' + (height / nativeHeight) + ')';
            if (kind === 'smoke') {
                wrap.style.display = 'block';
                wrap.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + angle + 'rad) scale(' + (height / 425) + ')';
                const tipX = 9 / 425 * height, tipY = 11 / 425 * height;
                const px = x + Math.cos(angle) * tipX - Math.sin(angle) * tipY;
                const py = y + Math.sin(angle) * tipX + Math.cos(angle) * tipY;
                emission += dt;
                if (emission >= .076) { emission %= .076; emit(px, py, false); }
                const inhaling = t > .40 && t < .62;
                ember.style.display = 'block';
                ember.style.opacity = inhaling ? '.9' : '.26';
                ember.style.transform = 'translate3d(' + (px - 4) + 'px,' + (py - 3) + 'px,0)';
                if (t > .68 && t < .87) {
                    breath += dt;
                    if (breath >= .074) { breath %= .074; emit(W * .515, H * .96, true); }
                }
            } else {
                wrap.style.display = 'none';
                ember.style.display = 'none';
            }
            updatePuffs(dt);
        }
        update(0, 0);
        return {
            play(kind, duration = seconds[kind]) {
                if (!shown || active || !poses[kind]) return false;
                active = kind;
                actionDuration = duration;
                elapsed = emission = breath = 0;
                return true;
            },
            cancel(kind) {
                if (!kind || active === kind) { active = ''; update(0); }
            },
            update,
            visible(on) {
                shown = !!on;
                layer.style.visibility = shown ? 'visible' : 'hidden';
                if (shown) resize();
            }
        };
    };
})();
