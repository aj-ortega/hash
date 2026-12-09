// Generado por figura/build-perpetuo.mjs; no editar a mano.
const k = (() => {
const AZIMUTH = 45;
const ELEVATION = 30;
const SHADES = 4;
const RADIANS = Math.PI / 180;
const UNIT = Math.sqrt(1.6);
function cameraOf({ scale, azimuth = AZIMUTH, elevation = ELEVATION }) {
    const a = azimuth * RADIANS;
    const e = elevation * RADIANS;
    return { sinA: Math.sin(a), cosA: Math.cos(a), sinE: Math.sin(e), cosE: Math.cos(e), k: scale * UNIT };
}
function iso([x, y, z], projection) {
    const { origin } = projection;
    const { sinA, cosA, sinE, cosE, k } = cameraOf(projection);
    return [origin[0] + (x * sinA - y * cosA) * k, origin[1] + ((x * cosA + y * sinA) * sinE - z * cosE) * k];
}
function towardViewer(projection) {
    const { sinA, cosA } = cameraOf(projection);
    return [cosA, sinA];
}
function depthOf([x, y, z], projection) {
    const { sinA, cosA, sinE, cosE } = cameraOf(projection);
    return (x * cosA + y * sinA) * cosE + z * sinE;
}
const tenth = (value) => {
    const text = (Math.round(value * 10) / 10).toFixed(1).replace(/\.0$/, "");
    return text === "-0" ? "0" : text;
};
function pathOf(points, closed = false) {
    if (!points.length)
        return "";
    return points.map(([x, y], at) => `${at ? "L" : "M"}${tenth(x)} ${tenth(y)}`).join("") + (closed ? "Z" : "");
}
const joinPaths = (paths) => paths.filter(Boolean).join("");
function roundedPlan({ x, y, w, d, r }, steps = 8) {
    const radius = Math.max(0, Math.min(r, w / 2, d / 2));
    const corners = [
        [x + w - radius, y + radius, -90],
        [x + w - radius, y + d - radius, 0],
        [x + radius, y + d - radius, 90],
        [x + radius, y + radius, 180],
    ];
    const out = [];
    for (const [cx, cy, start] of corners) {
        const count = radius > 0 ? steps : 0;
        for (let step = 0; step <= count; step++) {
            const angle = (start + (count ? (90 * step) / count : 45)) * RADIANS;
            out.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
        }
    }
    return out;
}
function signedArea(points) {
    let area = 0;
    for (let index = 0; index < points.length; index++) {
        const [ax, ay] = points[index];
        const [bx, by] = points[(index + 1) % points.length];
        area += ax * by - bx * ay;
    }
    return area / 2;
}
const oriented = (points) => (signedArea(points) < 0 ? [...points].reverse() : points);
function convexHull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (sorted.length < 3)
        return sorted;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [];
    for (const point of sorted) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0)
            lower.pop();
        lower.push(point);
    }
    const upper = [];
    for (let index = sorted.length - 1; index >= 0; index--) {
        const point = sorted[index];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0)
            upper.pop();
        upper.push(point);
    }
    return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
function runsOf(flags, want) {
    const count = flags.length;
    const runs = [];
    const start = flags.findIndex((flag, index) => flag !== flags[(index + count - 1) % count]);
    if (start < 0)
        return flags[0] === want ? [Array.from({ length: count + 1 }, (_, index) => index % count)] : [];
    let run = null;
    for (let step = 0; step < count; step++) {
        const index = (start + step) % count;
        if (flags[index] === want) {
            if (!run)
                run = [index];
            run.push((index + 1) % count);
        }
        else if (run) {
            runs.push(run);
            run = null;
        }
    }
    if (run)
        runs.push(run);
    return runs;
}
function extrude(ring, z, height, projection, options = {}) {
    const convex = options.convex ?? true;
    const count = ring.length;
    const counter = signedArea(ring) > 0;
    const [vx, vy] = towardViewer(projection);
    const { sinA, cosA } = cameraOf(projection);
    const normals = ring.map(([ax, ay], index) => {
        const [bx, by] = ring[(index + 1) % count];
        const dx = bx - ax;
        const dy = by - ay;
        const length = Math.hypot(dx, dy) || 1;
        return (counter ? [dy / length, -dx / length] : [-dy / length, dx / length]);
    });
    const facing = normals.map(([nx, ny]) => nx * vx + ny * vy > 1e-9);
    const top = ring.map(([x, y]) => iso([x, y, z + height], projection));
    const bottom = ring.map(([x, y]) => iso([x, y, z], projection));
    const outline = [];
    const crease = [];
    for (const run of runsOf(facing, false))
        outline.push(pathOf(run.map((index) => top[index])));
    for (const run of runsOf(facing, true)) {
        crease.push(pathOf(run.map((index) => top[index])));
        if (height > 0)
            outline.push(pathOf(run.map((index) => bottom[index])));
    }
    if (height > 0) {
        for (let index = 0; index < count; index++) {
            if (facing[(index + count - 1) % count] !== facing[index])
                outline.push(pathOf([top[index], bottom[index]]));
        }
    }
    let fill;
    if (convex) {
        fill = pathOf(convexHull([...top, ...bottom]), true);
    }
    else {
        const parts = [pathOf(oriented(top), true), pathOf(oriented(bottom), true)];
        for (let index = 0; index < count; index++) {
            if (!facing[index])
                continue;
            const next = (index + 1) % count;
            parts.push(pathOf(oriented([top[index], top[next], bottom[next], bottom[index]]), true));
        }
        fill = parts.join("");
    }
    const buckets = Array.from({ length: SHADES }, () => []);
    if (height > 0) {
        const [lx, ly] = [-sinA, cosA];
        for (let index = 0; index < count; index++) {
            if (!facing[index])
                continue;
            const [nx, ny] = normals[index];
            const lit = (nx * lx + ny * ly + 1) / 2;
            const shade = Math.min(SHADES - 1, Math.max(0, Math.floor(lit * SHADES)));
            const next = (index + 1) % count;
            buckets[shade].push(pathOf(oriented([top[index], top[next], bottom[next], bottom[index]]), true));
        }
    }
    let bevel;
    if (options.bevel && options.bevel > 0) {
        const by = options.bevel;
        const inset = ring.map(([x, y], index) => {
            const [ax, ay] = normals[(index + count - 1) % count];
            const [bx, by2] = normals[index];
            const mx = ax + bx;
            const my = ay + by2;
            const length = Math.hypot(mx, my) || 1;
            return [x - (mx / length) * by, y - (my / length) * by];
        });
        const insetTop = inset.map(([x, y]) => iso([x, y, z + height], projection));
        bevel = runsOf(facing, true)
            .map((run) => pathOf([top[run[0]], ...run.slice(1, -1).map((index) => insetTop[index]), top[run[run.length - 1]]]))
            .join("");
    }
    return {
        fill,
        outline: outline.join(""),
        crease: crease.join(""),
        top: pathOf(oriented(top), true),
        shades: buckets.map((paths) => paths.join("")),
        bevel,
    };
}
const ringOf = (plan, steps = 8) => roundedPlan(plan, steps);
function slabOf(plan, z, height, projection, steps = 8, bevel = 0) {
    return extrude(ringOf(plan, steps), z, height, projection, { convex: true, bevel });
}
function circleRing(cx, cy, radius, steps = 40) {
    return Array.from({ length: steps }, (_, step) => {
        const angle = (step / steps) * Math.PI * 2;
        return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    });
}
function cylinder(cx, cy, radius, z, height, projection, steps = 32, bevel = 0) {
    return extrude(circleRing(cx, cy, radius, steps), z, height, projection, { convex: true, bevel });
}
const insetPlan = ({ x, y, w, d, r }, by) => ({ x: x + by, y: y + by, w: w - by * 2, d: d - by * 2, r: Math.max(0, r - by) });
function onTop(points, z, projection, closed = false) {
    return pathOf(points.map(([x, y]) => iso([x, y, z], projection)), closed);
}
const planOutline = (plan, z, projection, steps = 8) => onTop(ringOf(plan, steps), z, projection, true);
const lineOnTop = (from, to, z, projection) => onTop([from, to], z, projection);
const segment = (from, to, projection) => pathOf([iso(from, projection), iso(to, projection)]);
const rise = (at, from, to, projection) => segment([at[0], at[1], from], [at[0], at[1], to], projection);
const ring = (cx, cy, radius, z, projection, steps = 40) => onTop(circleRing(cx, cy, radius, steps), z, projection, true);
const pointsAt = (points, projection) => points.map((point) => iso(point, projection));
function dotGrid(x, y, columns, rows, gap, z, projection) {
    const dots = [];
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++)
            dots.push(iso([x + column * gap, y + row * gap, z], projection));
    }
    return dots;
}
function corners({ x, y, w, d }, inset = 0) {
    return [
        [x + inset, y + inset],
        [x + w - inset, y + inset],
        [x + inset, y + d - inset],
        [x + w - inset, y + d - inset],
    ];
}
function boxCorners({ x, y, w, d }, z0, z1) {
    const out = [];
    for (const px of [x, x + w])
        for (const py of [y, y + d])
            for (const z of [z0, z1])
                out.push([px, py, z]);
    return out;
}
function knurl(cx, cy, radius, z0, z1, count, projection, inset = 0.4) {
    const [vx, vy] = towardViewer(projection);
    const lines = [];
    for (let index = 0; index < count; index++) {
        const angle = (index / count) * Math.PI * 2;
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        if (nx * vx + ny * vy < 0.15)
            continue;
        lines.push(segment([cx + radius * nx, cy + radius * ny, z0 + inset], [cx + radius * nx, cy + radius * ny, z1 - inset], projection));
    }
    return lines.join("");
}
function sideArc(cx, cy, radius, z, projection, steps = 24) {
    const [vx, vy] = towardViewer(projection);
    const facing = Math.atan2(vy, vx);
    const points = [];
    for (let step = 0; step <= steps; step++) {
        const angle = facing - Math.PI / 2 + (step / steps) * Math.PI;
        points.push(iso([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), z], projection));
    }
    return pathOf(points);
}
function ringSeam(ring, z, projection) {
    const count = ring.length;
    const counter = signedArea(ring) > 0;
    const [vx, vy] = towardViewer(projection);
    const facing = ring.map(([ax, ay], index) => {
        const [bx, by] = ring[(index + 1) % count];
        const dx = bx - ax;
        const dy = by - ay;
        const [nx, ny] = counter ? [dy, -dx] : [-dy, dx];
        return nx * vx + ny * vy > 1e-9;
    });
    return runsOf(facing, true).map((run) => pathOf(run.map((index) => iso([ring[index][0], ring[index][1], z], projection)))).join("");
}
const sideSeam = (plan, z, projection, steps = 8) => ringSeam(ringOf(plan, steps), z, projection);
function sideRing(center, radius, axis, projection, steps = 20) {
    const [px, py, pz] = center;
    const points = [];
    for (let step = 0; step < steps; step++) {
        const angle = (step / steps) * Math.PI * 2;
        const u = radius * Math.cos(angle);
        const v = radius * Math.sin(angle);
        points.push(iso(axis === "x" ? [px, py + u, pz + v] : [px + u, py, pz + v], projection));
    }
    return pathOf(points, true);
}
function coil(from, to, center, radius, turns, axis, projection, perTurn = 16) {
    const count = Math.max(1, Math.round(turns * perTurn));
    const back = [];
    const front = [];
    let run = [];
    let near = null;
    for (let index = 0; index <= count; index++) {
        const share = index / count;
        const angle = share * turns * Math.PI * 2;
        const u = radius * Math.cos(angle);
        const v = radius * Math.sin(angle);
        const along = from + (to - from) * share;
        const point = axis === "x" ? [along, center[0] + u, center[1] + v] : [center[0] + u, along, center[1] + v];
        const normal = axis === "x" ? [0, Math.cos(angle), Math.sin(angle)] : [Math.cos(angle), 0, Math.sin(angle)];
        const facing = depthOf(normal, projection) > 0;
        const flat = iso(point, projection);
        if (near === null)
            near = facing;
        if (facing !== near) {
            run.push(flat);
            (near ? front : back).push(pathOf(run));
            run = [flat];
            near = facing;
            continue;
        }
        run.push(flat);
    }
    if (run.length > 1)
        (near ? front : back).push(pathOf(run));
    return { back: back.join(""), front: front.join("") };
}
function topTicks(from, to, step, every, edge, z, lengths, projection, axis = "x") {
    const minor = [];
    const major = [];
    const first = Math.ceil(from / step) * step;
    for (let at = first, index = Math.round(first / step); at <= to + 1e-9; at += step, index++) {
        const big = index % every === 0;
        const length = big ? lengths[1] : lengths[0];
        const a = axis === "x" ? [at, edge] : [edge, at];
        const b = axis === "x" ? [at, edge + length] : [edge + length, at];
        (big ? major : minor).push(lineOnTop(a, b, z, projection));
    }
    return { minor: minor.join(""), major: major.join("") };
}
function sideTicks(from, to, step, every, face, top, lengths, projection, axis = "x") {
    const minor = [];
    const major = [];
    const first = Math.ceil(from / step) * step;
    for (let at = first, index = Math.round(first / step); at <= to + 1e-9; at += step, index++) {
        const big = index % every === 0;
        const length = big ? lengths[1] : lengths[0];
        const a = axis === "x" ? [at, face, top] : [face, at, top];
        const b = axis === "x" ? [at, face, top - length] : [face, at, top - length];
        (big ? major : minor).push(segment(a, b, projection));
    }
    return { minor: minor.join(""), major: major.join("") };
}
function radialTicks(cx, cy, radius, count, every, z, lengths, projection, from = 0, span = Math.PI * 2) {
    const minor = [];
    const major = [];
    const closed = Math.abs(span - Math.PI * 2) < 1e-9;
    const steps = closed ? count : count + 1;
    for (let index = 0; index < steps; index++) {
        const angle = from + (index / count) * span;
        const big = index % every === 0;
        const inner = radius - (big ? lengths[1] : lengths[0]);
        const sx = Math.sin(angle);
        const sy = -Math.cos(angle);
        (big ? major : minor).push(lineOnTop([cx + sx * inner, cy + sy * inner], [cx + sx * radius, cy + sy * radius], z, projection));
    }
    return { minor: minor.join(""), major: major.join("") };
}
const haloOf = (plan, z, height, projection) => slabOf(plan, z, height, projection).fill;
function axisVector(projection, [dx, dy, dz]) {
    const origin = iso([0, 0, 0], projection);
    const moved = iso([dx, dy, dz], projection);
    return [moved[0] - origin[0], moved[1] - origin[1]];
}
const fine = (value) => Math.round(value * 100) / 100;
function translateAlong(projection, by) {
    const [x, y] = axisVector(projection, by);
    return `translate(${fine(x)} ${fine(y)})`;
}
const thousandth = (value) => Math.round(value * 1000) / 1000;
function axesAt(at, z, projection) {
    const origin = iso([at[0], at[1], z], projection);
    const along = (point) => {
        const [px, py] = iso(point, projection);
        return [px - origin[0], py - origin[1]];
    };
    return { origin, x: along([at[0] + 1, at[1], z]), y: along([at[0], at[1] + 1, z]), z: along([at[0], at[1], z + 1]) };
}
const matrixOf = (u, v, origin) => `matrix(${thousandth(u[0])} ${thousandth(u[1])} ${thousandth(v[0])} ${thousandth(v[1])} ${thousandth(origin[0])} ${thousandth(origin[1])})`;
function holdStill(element, [dx, dy]) {
    const text = dx || dy ? `translate(${-dx} ${-dy})` : "";
    element.querySelectorAll("[data-hold]").forEach((node) => (text ? node.setAttribute("transform", text) : node.removeAttribute("transform")));
}
function topMatrix(at, z, projection, along = "x") {
    const { origin, x, y } = axesAt(at, z, projection);
    return along === "x" ? matrixOf(x, y, origin) : matrixOf([-y[0], -y[1]], x, origin);
}
function sideMatrix(at, z, projection, face) {
    const { origin, x, y, z: up } = axesAt(at, z, projection);
    const down = [-up[0], -up[1]];
    return face === "left" ? matrixOf(x, down, origin) : matrixOf([-y[0], -y[1]], down, origin);
}
function screenRise(height, projection) {
    const { cosE, k } = cameraOf(projection);
    return height * cosE * k;
}
function fitProjection(points, width, height, { pad = 24, headroom = 0, azimuth = AZIMUTH, elevation = ELEVATION } = {}) {
    const unit = { origin: [0, 0], scale: 1, azimuth, elevation };
    const flat = points.map((point) => iso(point, unit));
    const xs = flat.map(([x]) => x);
    const ys = flat.map(([, y]) => y);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const up = Math.min(...ys);
    const down = Math.max(...ys);
    const scale = Math.min((width - pad * 2) / (right - left), (height - pad * 2 - headroom) / (down - up));
    return {
        origin: [width / 2 - ((left + right) / 2) * scale, headroom + (height - headroom) / 2 - ((up + down) / 2) * scale],
        scale,
        azimuth,
        elevation,
    };
}
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const attrs = (pairs) => Object.entries(pairs)
    .filter(([, value]) => value !== undefined && value !== false)
    .map(([key, value]) => ` ${key}="${escape(String(value))}"`)
    .join("");
function solidSvg(paths, { tone = "hi", crease = "faint", halo = false, lit = false, flat = false, className, inner = "" } = {}) {
    const parts = [];
    if (halo)
        parts.push(`<path class="iso-halo" d="${paths.fill}"/>`);
    parts.push(`<path class="iso-fill" d="${paths.fill}"/>`);
    if (!flat) {
        paths.shades.forEach((d, shade) => {
            if (d)
                parts.push(`<path class="iso-shade" data-shade="${shade}" d="${d}"/>`);
        });
        parts.push(`<path class="iso-top" d="${paths.top}"/>`);
    }
    if (crease !== "none" && paths.crease)
        parts.push(`<path class="iso-line iso-crease" data-tone="${crease}" d="${paths.crease}"/>`);
    if (crease !== "none" && paths.bevel)
        parts.push(`<path class="iso-line iso-bevel" data-tone="${crease}" d="${paths.bevel}"/>`);
    if (inner)
        parts.push(inner);
    parts.push(`<path class="iso-line iso-edge" data-tone="${tone}" d="${paths.outline}"/>`);
    return `<g${attrs({ class: className ? `iso-solid ${className}` : "iso-solid", "data-lit": lit ? "" : undefined, "data-seamless": paths.seamless ? "" : undefined })}>${parts.join("")}</g>`;
}
function lineSvg(d, { tone = "lo", dotted = false, dashed = false, flow = false, className, free } = {}) {
    if (!d)
        return "";
    return `<path${attrs({
        class: className ? `iso-line ${className}` : "iso-line",
        "data-tone": tone,
        "data-free": free === true ? "" : free || undefined,
        "data-dotted": dotted ? "" : undefined,
        "data-dashed": dashed ? "" : undefined,
        "data-flow": flow ? "" : undefined,
        d,
    })}/>`;
}
function dotsSvg(points, { size = 0.5, tone = "mid", pulse = false } = {}) {
    const dots = points
        .map(([x, y, alpha], index) => `<circle cx="${tenth(x)}" cy="${tenth(y)}" r="${size}"${alpha !== undefined && alpha < 1 ? ` fill-opacity="${Math.max(0, alpha).toFixed(2)}"` : ""}${pulse ? ` data-pulse="" style="--pulse-at:${(index * 137) % 1600}ms"` : ""}/>`)
        .join("");
    return `<g class="iso-dots" data-tone="${tone}">${dots}</g>`;
}
function fadedSvg(list, style = {}) {
    const groups = new Map();
    for (const entry of list) {
        const [d, alpha] = Array.isArray(entry) ? entry : [entry.d, entry.alpha];
        if (!d || !(alpha > 0.02))
            continue;
        const level = Math.min(1, Math.round(alpha * 20) / 20);
        groups.set(level, (groups.get(level) ?? "") + d);
    }
    return [...groups].map(([alpha, d]) => (alpha >= 1 ? lineSvg(d, style) : `<g opacity="${alpha.toFixed(2)}">${lineSvg(d, style)}</g>`)).join("");
}
function fadeLineSvg(points, { fade = [0, 0], tone = "lo", className, stops = 6 } = {}) {
    if (points.length < 2)
        return "";
    const ease = (t) => t * t * (3 - 2 * t);
    const hashOf = (text) => {
        let hash = 2166136261;
        for (let index = 0; index < text.length; index++)
            hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
        return (hash >>> 0).toString(36);
    };
    const lengths = [0];
    for (let index = 1; index < points.length; index++)
        lengths.push(lengths[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]));
    const at = (length) => {
        let index = 1;
        while (index < points.length - 1 && lengths[index] < length)
            index++;
        const span = lengths[index] - lengths[index - 1] || 1;
        const t = Math.max(0, Math.min(1, (length - lengths[index - 1]) / span));
        return [points[index - 1][0] + (points[index][0] - points[index - 1][0]) * t, points[index - 1][1] + (points[index][1] - points[index - 1][1]) * t];
    };
    const pieceOf = (from, to) => [at(from), ...points.filter((_, index) => lengths[index] > from + 1e-6 && lengths[index] < to - 1e-6), at(to)];
    const total = lengths[lengths.length - 1];
    if (total < 1e-6)
        return "";
    let [start, end] = Array.isArray(fade) ? fade : [fade, fade];
    if (start + end > total) {
        const share = total / (start + end);
        start *= share;
        end *= share;
    }
    const paint = `var(--anatomy-${tone})`;
    const ramp = (piece, rising) => {
        const d = pathOf(piece);
        const [x1, y1] = piece[0];
        const [x2, y2] = piece[piece.length - 1];
        const id = `iso-fade-${hashOf(`${d}|${tone}|${rising}`)}`;
        const marks = Array.from({ length: stops + 1 }, (_, index) => {
            const t = index / stops;
            const alpha = ease(rising ? t : 1 - t);
            return `<stop offset="${t.toFixed(3)}" stop-opacity="${alpha.toFixed(3)}" style="stop-color:${paint}"/>`;
        }).join("");
        const gradient = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${tenth(x1)}" y1="${tenth(y1)}" x2="${tenth(x2)}" y2="${tenth(y2)}">${marks}</linearGradient>`;
        return `<defs>${gradient}</defs><path${attrs({ class: className ? `iso-line ${className}` : "iso-line", "data-tone": tone, "data-free": rising ? "start" : "end", d, style: `stroke:url(#${id})` })}/>`;
    };
    const parts = [];
    if (start > 0.05)
        parts.push(ramp(pieceOf(0, start), true));
    if (total - end - start > 0.05)
        parts.push(lineSvg(pathOf(pieceOf(start, total - end)), { tone, className }));
    if (end > 0.05)
        parts.push(ramp(pieceOf(total - end, total), false));
    return `<g class="iso-fade">${parts.join("")}</g>`;
}
function wireSvg(from, to, { via = [], tone = "lo", dotted = false, dashed = false, flow = false, ends = "both", size = 1.2 } = {}) {
    const d = pathOf([from, ...via, to]);
    const end = ([x, y]) => `<circle class="iso-wire-end" cx="${tenth(x)}" cy="${tenth(y)}" r="${size}"/>`;
    return `<g class="iso-wire" data-tone="${tone}">${lineSvg(d, { tone, dotted, dashed, flow })}${ends === "both" || ends === "from" ? end(from) : ""}${ends === "both" || ends === "to" ? end(to) : ""}</g>`;
}
function faceTextSvg(transform, text, { size = 3, tone = "mid", anchor = "start" } = {}) {
    return `<text class="iso-face-text" data-tone="${tone}" transform="${transform}" font-size="${size}" text-anchor="${anchor}">${escape(text)}</text>`;
}
function groupSvg(children, extra = {}) {
    return `<g${attrs(extra)}>${Array.isArray(children) ? children.join("") : children}</g>`;
}
function figureSvg({ width, height, label, body, standalone = false, className }) {
    const style = standalone ? `<style>${ISO_CSS}</style>` : "";
    return `<svg${attrs({
        xmlns: "http://www.w3.org/2000/svg",
        class: `iso-svg${standalone ? " iso" : ""}${className ? ` ${className}` : ""}`,
        "data-theme": standalone || undefined,
        viewBox: `0 0 ${width} ${height}`,
        role: "img",
        "aria-label": label,
    })}>${style}${Array.isArray(body) ? body.join("") : body}</svg>`;
}
function swatchSvg(mark) {
    if (mark === "raised" || mark === "flat" || mark === "lit") {
        const body = mark === "flat" ? "M2 6.5 8 3.5 14 6.5 8 9.5Z" : "M2 4.5 8 1.5 14 4.5 14 6 8 9 2 6Z";
        const crease = mark === "flat" ? "" : `<path class="iso-swatch-crease" d="M2 4.5 8 7.5 14 4.5"/>`;
        return `<svg class="iso-swatch" data-mark="${mark}" viewBox="0 0 16 10" aria-hidden="true"><path d="${body}"/>${crease}</svg>`;
    }
    return `<svg class="iso-swatch" data-mark="${mark}" viewBox="0 0 16 10" aria-hidden="true"><path d="M1.5 5h13"/></svg>`;
}
function plateHtml({ fig, title, hint, readout = "", keys = [], caption, body }) {
    const corner = (name, text, extra = "") => `<span class="iso-plate-corner" data-corner="${name}"${extra}>${escape(text)}</span>`;
    const legend = keys.length || caption
        ? `<figcaption class="iso-legend">${keys.length ? `<span class="iso-keys">${keys.map((key) => `<span class="iso-key">${swatchSvg(key.mark)}${escape(key.label)}</span>`).join("")}</span>` : ""}${caption ? `<span class="iso-caption">${escape(caption)}</span>` : ""}</figcaption>`
        : "";
    return `<figure class="iso-figure"><div class="iso-plate"><div class="iso-plate-corners" aria-hidden="true">${corner("fig", fig)}${title ? corner("title", title) : ""}${hint ? corner("hint", hint) : ""}${corner("readout", readout, " data-readout")}</div>${body}</div>${legend}</figure>`;
}
function pageHtml({ title, theme = "dark", body, script = "", width = 650 }) {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title><style>${ISO_CSS}${PAGE_CSS.replace("__WIDTH__", String(width))}</style></head><body class="iso" data-theme="${theme}"><main class="iso-page">${body}</main>${script ? `<script type="module">${script.replace(/<\/(script)/gi, "<\\/$1")}</script>` : ""}</body></html>`;
}
const PAGE_CSS = `
*{box-sizing:border-box}
html{color-scheme:dark}
body[data-theme="light"]{color-scheme:light}
body{margin:0;background:var(--anatomy-page);color:var(--anatomy-text);font:14px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.iso-page{width:min(__WIDTH__px,100% - 32px);margin:64px auto 96px}
`;
const ISO_CSS = `
.iso{
  --anatomy-page:#0b0b0b;--anatomy-card:#131313;--anatomy-text:#a3a3a3;--anatomy-strong:#e6e6e6;--anatomy-muted:#6e6e6e;
  --anatomy-paper:#131313;--anatomy-face:#1b1b1b;--anatomy-top:#1c1c1c;
  --anatomy-shade-0:#0f0f0f;--anatomy-shade-1:#121212;--anatomy-shade-2:#151515;--anatomy-shade-3:#181818;
  --anatomy-lit-top:#262626;--anatomy-lit-shade:#1d1d1d;
  --anatomy-hi:#d4d4d4;--anatomy-mid:#6a6a6a;--anatomy-lo:#3e3e3e;--anatomy-faint:#2a2a2a;--anatomy-lit:#ffffff;
  --anatomy-halo:#050505;--anatomy-halo-opacity:.9;--anatomy-dot:#e6e6e6;
  --anatomy-red:#ff6b6b;--anatomy-green:#6be0a0;--anatomy-blue:#6b9bff;
  --anatomy-weight:.6px;--anatomy-ease:cubic-bezier(.32,.72,0,1);
  --anatomy-mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace;
  --anatomy-lift:inset 0 1px 0 0 #ffffff0a,inset 0 0 0 1px #ffffff06,0 0 0 1px #00000026,0 1px 1px -.5px #00000014,0 3px 3px -1.5px #00000014,0 6px 6px -3px #00000014,0 12px 12px -6px #00000014;
}
.iso[data-theme="light"]{
  --anatomy-page:#f2f2ef;--anatomy-card:#fbfbfa;--anatomy-text:#57575a;--anatomy-strong:#18181a;--anatomy-muted:#8c8c90;
  --anatomy-paper:#fbfbfa;--anatomy-face:#ffffff;--anatomy-top:#ffffff;
  --anatomy-shade-0:#dcdcd9;--anatomy-shade-1:#e5e5e2;--anatomy-shade-2:#ededea;--anatomy-shade-3:#f4f4f1;
  --anatomy-lit-top:#ffffff;--anatomy-lit-shade:#eeeeeb;
  --anatomy-hi:#26262a;--anatomy-mid:#8a8a8f;--anatomy-lo:#b4b4b8;--anatomy-faint:#d4d4d6;--anatomy-lit:#000000;
  --anatomy-halo:#8a8a80;--anatomy-halo-opacity:.32;--anatomy-dot:#3a3a3e;
  --anatomy-red:#e5484d;--anatomy-green:#30a46c;--anatomy-blue:#3e63dd;
  --anatomy-lift:inset 0 1px 0 0 #ffffff,0 0 0 1px #0000000f,0 1px 1px -.5px #0000000a,0 3px 3px -1.5px #0000000a,0 6px 6px -3px #0000000a,0 12px 12px -6px #0000000a;
}
.iso-svg{display:block;width:100%;height:auto;overflow:visible}
.iso-svg path,.iso-svg circle{vector-effect:non-scaling-stroke}
.iso-fill{fill:var(--anatomy-paper);stroke:none}
.iso-solid[data-lit]>.iso-fill{fill:var(--anatomy-face)}
.iso-shade,.iso-top{stroke:none}
.iso-shade[data-shade="0"]{fill:var(--anatomy-shade-0)}
.iso-shade[data-shade="1"]{fill:var(--anatomy-shade-1)}
.iso-shade[data-shade="2"]{fill:var(--anatomy-shade-2)}
.iso-shade[data-shade="3"]{fill:var(--anatomy-shade-3)}
.iso-top{fill:var(--anatomy-top)}
.iso-solid[data-lit]>.iso-top{fill:var(--anatomy-lit-top)}
.iso-solid[data-lit]>.iso-shade{fill:var(--anatomy-lit-shade)}
.iso-solid[data-seamless]>.iso-shade,.iso-solid[data-seamless]>.iso-top{stroke-width:.4;stroke-linejoin:round}
.iso-solid[data-seamless]>.iso-shade[data-shade="0"]{stroke:var(--anatomy-shade-0)}
.iso-solid[data-seamless]>.iso-shade[data-shade="1"]{stroke:var(--anatomy-shade-1)}
.iso-solid[data-seamless]>.iso-shade[data-shade="2"]{stroke:var(--anatomy-shade-2)}
.iso-solid[data-seamless]>.iso-shade[data-shade="3"]{stroke:var(--anatomy-shade-3)}
.iso-solid[data-seamless]>.iso-top{stroke:var(--anatomy-top)}
.iso-solid[data-seamless][data-lit]>.iso-top{stroke:var(--anatomy-lit-top)}
.iso-solid[data-seamless][data-lit]>.iso-shade{stroke:var(--anatomy-lit-shade)}
.iso-solid[data-lit]>.iso-edge{stroke:var(--anatomy-lit)}
.iso-halo{fill:var(--anatomy-halo);stroke:none;filter:blur(9px);opacity:var(--anatomy-halo-opacity);transform:translateY(3px)}
.iso-line{fill:none;stroke:var(--anatomy-lo);stroke-width:var(--anatomy-weight);stroke-linecap:round;stroke-linejoin:round}
.iso-line[data-tone="hi"]{stroke:var(--anatomy-hi)}
.iso-line[data-tone="mid"]{stroke:var(--anatomy-mid)}
.iso-line[data-tone="lo"]{stroke:var(--anatomy-lo)}
.iso-line[data-tone="faint"]{stroke:var(--anatomy-faint)}
.iso-line[data-tone="lit"]{stroke:var(--anatomy-lit)}
.iso-line[data-tone="red"]{stroke:var(--anatomy-red)}
.iso-line[data-tone="green"]{stroke:var(--anatomy-green)}
.iso-line[data-tone="blue"]{stroke:var(--anatomy-blue)}
.iso-line[data-dotted]{stroke-dasharray:.01 3.5;stroke-width:1}
.iso-line[data-dashed]{stroke-dasharray:3 3}
.iso-line[data-flow]{stroke-dasharray:2 6}
.iso-wire-end{fill:var(--anatomy-paper);stroke:var(--anatomy-lo);stroke-width:var(--anatomy-weight)}
.iso-wire[data-tone="hi"] .iso-wire-end{stroke:var(--anatomy-hi)}
.iso-wire[data-tone="mid"] .iso-wire-end{stroke:var(--anatomy-mid)}
.iso-wire[data-tone="faint"] .iso-wire-end{stroke:var(--anatomy-faint)}
.iso-wire[data-tone="lit"] .iso-wire-end{stroke:var(--anatomy-lit)}
.iso-dots circle{fill:var(--anatomy-dot);stroke:none;opacity:.32}
.iso-dots[data-tone="hi"] circle{opacity:.85}
.iso-dots[data-tone="mid"] circle{opacity:.45}
.iso-dots[data-tone="lo"] circle{opacity:.22}
.iso-dots[data-tone="faint"] circle{opacity:.12}
.iso-face-text{fill:var(--anatomy-mid);font-family:var(--anatomy-mono);letter-spacing:.04em}
.iso-face-text[data-tone="hi"]{fill:var(--anatomy-hi)}
.iso-face-text[data-tone="lo"]{fill:var(--anatomy-lo)}
.iso-face-text[data-tone="faint"]{fill:var(--anatomy-faint)}
.tb-body{fill:var(--anatomy-shade-2);stroke:none}
.tb-shine{fill:var(--anatomy-top);stroke:none}
.tb-shade{fill:var(--anatomy-shade-0);stroke:none}
.tb-ring{fill:none;stroke:var(--anatomy-lo);stroke-width:.45;stroke-linecap:butt;stroke-linejoin:round}
.tb-ring[data-tone="mid"]{stroke:var(--anatomy-mid)}
.tb-ring[data-tone="faint"]{stroke:var(--anatomy-faint)}
.tb-ring[data-tone="hi"]{stroke:var(--anatomy-hi)}
@keyframes iso-flow{to{stroke-dashoffset:-32}}
@keyframes iso-pulse{0%,100%{opacity:.18}12%{opacity:1}40%{opacity:.18}}
.iso-line[data-flow]{animation:iso-flow 1600ms linear infinite}
.iso-dots circle[data-pulse]{animation:iso-pulse 1600ms steps(1,end) infinite;animation-delay:var(--pulse-at,0ms)}
.iso-figure{margin:32px 0 36px}
.iso-plate{position:relative;padding:52px 24px;border-radius:0;background:var(--anatomy-card);box-shadow:0 0 0 1px var(--anatomy-mid);--anatomy-paper:var(--anatomy-card)}
.iso-plate-corners{position:absolute;inset:18px 20px;pointer-events:none}
.iso-plate-corner{position:absolute;color:var(--anatomy-muted);font-family:var(--anatomy-mono);font-size:10.5px;line-height:1;letter-spacing:.04em;white-space:nowrap}
.iso-plate-corner[data-corner="fig"]{top:0;left:0;color:var(--anatomy-text)}
.iso-plate-corner[data-corner="title"]{top:0;right:0;text-transform:uppercase;letter-spacing:.1em}
.iso-plate-corner[data-corner="hint"]{bottom:0;left:0;text-transform:uppercase;letter-spacing:.1em}
.iso-plate-corner[data-corner="readout"]{right:0;bottom:0;color:var(--anatomy-text);font-variant-numeric:tabular-nums}
.iso-plate .iso-svg{margin:0 auto}
.iso-legend{display:grid;gap:8px;margin-top:12px;color:var(--anatomy-muted);font-size:13px;line-height:1.55}
.iso-keys{display:flex;flex-wrap:wrap;gap:6px 18px}
.iso-key{display:inline-flex;align-items:center;gap:7px}
.iso-swatch{width:16px;height:10px;flex:none;overflow:visible}
.iso-swatch path{fill:none;stroke:var(--anatomy-hi);stroke-width:1;vector-effect:non-scaling-stroke;stroke-linejoin:round;stroke-linecap:round}
.iso-swatch[data-mark="raised"] path,.iso-swatch[data-mark="flat"] path{stroke:var(--anatomy-mid)}
.iso-swatch[data-mark="lit"] path{stroke:var(--anatomy-lit)}
.iso-swatch[data-mark="dim"] path{stroke:var(--anatomy-lo)}
.iso-swatch[data-mark="dotted"] path{stroke-dasharray:.01 3;stroke-width:1.4}
.iso-swatch[data-mark="dashed"] path{stroke-dasharray:3 2.5}
.iso-swatch[data-mark="red"] path{stroke:var(--anatomy-red)}
.iso-swatch[data-mark="green"] path{stroke:var(--anatomy-green)}
.iso-swatch[data-mark="blue"] path{stroke:var(--anatomy-blue)}
.iso-swatch-crease{stroke:var(--anatomy-lo)!important}
@media (max-width:560px){.iso-plate{padding:48px 12px 70px}.iso-plate-corner[data-corner="hint"]{bottom:18px}}
@media (prefers-reduced-motion:reduce){.iso-line[data-flow],.iso-dots circle[data-pulse]{animation:none}}
`;

return { AZIMUTH, ELEVATION, SHADES, cameraOf, iso, towardViewer, depthOf, pathOf, joinPaths, roundedPlan, extrude, ringOf, slabOf, circleRing, cylinder, insetPlan, onTop, planOutline, lineOnTop, segment, rise, ring, pointsAt, dotGrid, corners, boxCorners, knurl, sideArc, ringSeam, sideSeam, sideRing, coil, topTicks, sideTicks, radialTicks, haloOf, axisVector, translateAlong, holdStill, topMatrix, sideMatrix, screenRise, fitProjection, solidSvg, lineSvg, dotsSvg, fadedSvg, fadeLineSvg, wireSvg, faceTextSvg, groupSvg, figureSvg, plateHtml, pageHtml, ISO_CSS };
})();
const M = (() => {
// Modelo de la máquina "perpetua" de la portada. Lo usan figura/build-perpetuo.mjs (primer
// cuadro) y js/perpetuo.js (empaquetado). Todas las piezas se mueven desde machineAt(t).
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// Escala: 1 unidad = 8,4 mm. El péndulo mide 118 u = 0,99 m y bate segundos.
const MM = 8.4;
const G_U = 9810 / MM;                       // gravedad en unidades/s²
const PIVOT_Z = 156;
const BOB_Z = 38;
const LENGTH = PIVOT_Z - BOB_Z;
const PERIOD = TAU * Math.sqrt(LENGTH / G_U); // 2,00 s
const SWING = 6;                              // grados de amplitud

const AXLE = [0, 120];          // centro de la rueda (x, z)
const RIM = 76;                 // radio de las bisagras
const ARM = 22;                 // bisagra → centro de la pesa
const ARMS = 12;
const WEIGHT = 6;               // radio de las pesas
const TEETH = 30;               // rueda de escape
const STEP = 360 / (2 * TEETH); // 6° por batida
const PULLEY = [16, 4];         // eje principal → elevador: 4 vueltas por vuelta
const SPROCKET = 10;
const LIFT = { x: 210, z0: 16, z1: 196 };
const CUPS = 16;
const BALL = 5;
const BALLS = 10;

// Batidas: el escape suelta un diente al cruzar el centro; el avance dura 0,14 s.
function machineAt(t) {
  const half = PERIOD / 2;
  const phase = t / half + 0.5;
  const k = Math.floor(phase);
  const f = phase - k;
  const ease = f < 0.07 ? 0.5 - 0.5 * Math.cos((Math.PI * f) / 0.07) : 1;
  const beats = k - 1 + ease;
  const wheel = -STEP * beats;                       // grados, horario en pantalla
  const sprocket = wheel * (PULLEY[0] / PULLEY[1]);
  return {
    beats,
    swing: SWING * Math.sin((TAU * t) / PERIOD),
    wheel,
    sprocket,
    chain: (-sprocket * DEG) * SPROCKET,             // avance de la cadena (u)
    turns: -wheel / 360,
  };
}

// Brazo articulado: cuelga libre entre dos topes, 0° (extendido) y 110° (plegado).
function armTarget(radialDeg) {
  let free = -90 - radialDeg;
  free = ((free + 180) % 360 + 360) % 360 - 180;
  return radialDeg + Math.min(110, Math.max(0, free));
}
const hingeOf = (wheelDeg, i) => {
  const a = (wheelDeg + (360 / ARMS) * i) * DEG;
  return [AXLE[0] + RIM * Math.cos(a), AXLE[1] + RIM * Math.sin(a), wheelDeg + (360 / ARMS) * i];
};
const tipOf = (hinge, armDeg) => [hinge[0] + ARM * Math.cos(armDeg * DEG), hinge[1] + ARM * Math.sin(armDeg * DEG)];

// --- Cadena del elevador: sube por la izquierda (x = 190) y baja por la derecha ---------
const UP = LIFT.z1 - LIFT.z0;
const ARC = Math.PI * SPROCKET;
const CHAIN_LENGTH = 2 * UP + 2 * ARC;
function chainPoint(p) {
  p = ((p % CHAIN_LENGTH) + CHAIN_LENGTH) % CHAIN_LENGTH;
  const { x, z0, z1 } = LIFT;
  if (p < UP) return { at: [x - SPROCKET, z0 + p], out: [-1, 0], tan: 90 };
  p -= UP;
  if (p < ARC) { const a = Math.PI - p / SPROCKET; return { at: [x + SPROCKET * Math.cos(a), z1 + SPROCKET * Math.sin(a)], out: [Math.cos(a), Math.sin(a)], tan: (a / DEG) - 90 }; }
  p -= ARC;
  if (p < UP) return { at: [x + SPROCKET, z1 - p], out: [1, 0], tan: -90 };
  p -= UP;
  const a = -p / SPROCKET;
  return { at: [x + SPROCKET * Math.cos(a), z0 + SPROCKET * Math.sin(a)], out: [Math.cos(a), Math.sin(a)], tan: (a / DEG) - 90 };
}

// --- Rampa en zigzag: seis tramos de 60 u, vueltas en U de radio 4 -----------------------
const RAMP_X = [116, 170];
const DROP = 24, TURN = 4;
function rampCentre() {
  const pts = [];
  let z = LIFT.z1 + 4, x = 186, dir = -1;
  pts.push([x, z]);
  for (let seg = 0; seg < 6; seg++) {
    const endX = seg === 5 ? LIFT.x - SPROCKET - BALL - 2 : dir < 0 ? RAMP_X[0] : RAMP_X[1];
    const endZ = seg === 5 ? LIFT.z0 : z - DROP;
    pts.push([endX, endZ]);
    x = endX; z = endZ;
    if (seg < 5) {
      for (let j = 1; j <= 8; j++) {
        const a = (j / 8) * Math.PI;
        pts.push([x + dir * TURN * Math.sin(a), z - TURN + TURN * Math.cos(a)]);
      }
      z -= 2 * TURN; dir = -dir;
    }
  }
  return pts;
}
const RAMP = rampCentre();                    // recorrido del centro de las bolas
const segLen = RAMP.slice(1).map((p, i) => Math.hypot(p[0] - RAMP[i][0], p[1] - RAMP[i][1]));
const RAMP_LENGTH = segLen.reduce((a, b) => a + b, 0);
function rampPoint(s) {
  s = Math.max(0, Math.min(RAMP_LENGTH, s));
  for (let i = 0; i < segLen.length; i++) {
    if (s <= segLen[i] || i === segLen.length - 1) {
      const a = RAMP[i], b = RAMP[i + 1], f = segLen[i] ? Math.min(1, s / segLen[i]) : 0;
      return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], slope: (a[1] - b[1]) / (segLen[i] || 1) };
    }
    s -= segLen[i];
  }
}

// --- Bolas: suben en los cangilones y bajan rodando ---------------------------------------
const ROLL = 5 / 7;          // esfera maciza que rueda sin deslizar
const TERMINAL = 90;         // u/s: el rozamiento de los rieles limita la velocidad
const GAP = 2 * BALL + 0.4;

function createBalls() {
  return Array.from({ length: BALLS }, (_, i) => ({ mode: "ramp", s: RAMP_LENGTH - i * GAP, v: 0, cup: -1 }));
}

const cupP = (k, chain) => (k * CHAIN_LENGTH) / CUPS + chain;
function stepBalls(balls, chain0, chain1, dt) {
  // al subir: el cangilón suelta la bola al llegar arriba
  for (const b of balls) if (b.mode === "lift") {
    const p = cupP(b.cup, chain1) - b.lap;
    if (p >= UP) { b.mode = "ramp"; b.s = 0; b.v = 12; b.cup = -1; }
  }
  // rodando: cada bola acelera con la pendiente y no adelanta a la de delante
  const rolling = balls.filter((b) => b.mode === "ramp").sort((a, b) => b.s - a.s);
  let ahead = Infinity, vAhead = Infinity;
  for (const b of rolling) {
    const { slope } = rampPoint(b.s);
    const a = G_U * slope * ROLL - (G_U * 0.37 * ROLL / (TERMINAL * TERMINAL)) * b.v * b.v;
    b.v = Math.max(0, b.v + a * dt);
    b.s = Math.min(b.s + b.v * dt, RAMP_LENGTH, ahead - GAP);
    if (b.s >= ahead - GAP - 0.01) b.v = Math.min(b.v, vAhead);
    if (b.s >= RAMP_LENGTH) b.v = 0;
    ahead = b.s; vAhead = b.v;
  }
  // abajo: un cangilón que pasa por el punto de carga recoge la primera de la fila
  const head = rolling[0];
  if (head && head.s >= RAMP_LENGTH - 0.01) {
    for (let k = 0; k < CUPS; k++) {
      const p0 = cupP(k, chain0), p1 = cupP(k, chain1);
      const lap = Math.floor(p1 / CHAIN_LENGTH) * CHAIN_LENGTH;
      if (p0 < lap && p1 >= lap && !balls.some((b) => b.mode === "lift" && b.cup === k)) {
        head.mode = "lift"; head.cup = k; head.lap = lap; head.lifted = true;
        break;
      }
    }
  }
}

function ballAt(b, chain) {
  if (b.mode === "lift") {
    const c = chainPoint(cupP(b.cup, chain) - b.lap);
    return [c.at[0] + c.out[0] * (BALL + 2), c.at[1] + c.out[1] * (BALL + 2)];
  }
  return rampPoint(b.s).at;
}

function cupsAt(chain) {
  return Array.from({ length: CUPS }, (_, k) => chainPoint(cupP(k, chain)));
}

return { MM, G_U, PIVOT_Z, BOB_Z, LENGTH, PERIOD, SWING, AXLE, RIM, ARM, ARMS, WEIGHT, TEETH, STEP, PULLEY, SPROCKET, LIFT, CUPS, BALL, BALLS, machineAt, armTarget, hingeOf, tipOf, CHAIN_LENGTH, chainPoint, RAMP, RAMP_LENGTH, rampPoint, createBalls, stepBalls, ballAt, cupsAt };
})();
const DATA = {"P":{"origin":[229.1706781707709,337.5889771055798],"scale":1.1754848486886795,"azimuth":64,"elevation":18},"T_START":240,"balls":[{"mode":"ramp","s":147.69279387444453,"v":91.46132821574875,"cup":-1,"lap":845.6637061435918},{"mode":"lift","s":453.4550704939843,"v":0,"cup":0,"lap":845.6637061435918},{"mode":"lift","s":453.4550704939843,"v":0,"cup":15,"lap":1268.4955592153876},{"mode":"lift","s":453.4550704939843,"v":0,"cup":14,"lap":1268.4955592153876},{"mode":"lift","s":453.4550704939843,"v":0,"cup":13,"lap":1268.4955592153876},{"mode":"lift","s":453.4550704939843,"v":0,"cup":12,"lap":1268.4955592153876},{"mode":"lift","s":453.4550704939843,"v":0,"cup":11,"lap":1268.4955592153876},{"mode":"lift","s":453.4550704939843,"v":0,"cup":10,"lap":1268.4955592153876},{"mode":"ramp","s":453.4550704939843,"v":0,"cup":-1,"lap":845.6637061435918},{"mode":"ramp","s":443.0550704939843,"v":0,"cup":-1,"lap":845.6637061435918}],"lifted":0,"belt":[[211.56135305181272,192.31731393578067],[212.43295134576016,192.82498066948187],[213.1498429624932,193.53454075036072],[213.66644214866713,194.40087462327773],[213.9498993597631,195.3688937904416],[213.98219009918049,196.377043782589],[213.76126106116422,197.3612182888023],[213.30116069655213,198.25883555300945],[212.63114589891845,199.012817826986],[211.79382161521661,199.57522083412783],[210.84243167948722,199.91028245340362],[209.83747314028338,199.99669676356245],[208.84284937019387,199.82896884551693],[-4.628602519224514,135.31587538206773],[-5.653939247120494,134.96773099002885],[-6.653380051531054,134.5510320558333],[-7.622347337708893,134.067687125584],[-8.55640308437256,133.5199099944393],[-9.451269170536047,132.91020956708584],[-10.302846969970073,132.24137836656388],[-11.107236123549415,131.51647974407626],[-11.860752403505932,130.73883384836213],[-12.559944587766322,129.91200241889797],[-13.201610267087434,129.03977247257538],[-13.782810512590009,128.12613895857302],[-14.300883336511287,127.17528646086647],[-14.753455884524087,126.19157003218098],[-15.138455303779676,125.1794952471708],[-15.45411823689709,124.14369756618467],[-15.698998898414914,123.08892110413447],[-15.87197569671418,122.01999690170912],[-15.97225637108289,120.94182079845478],[-15.999381620393637,119.85933100906628],[-15.95322720677438,118.77748550559362],[-15.834004524637296,117.70123930915686],[-15.642259632459385,116.63552179517662],[-15.3788707517495,115.5852141160659],[-15.045044244656868,114.55512684479085],[-14.642309088644325,113.54997794169634],[-14.17250987353308,112.57437114551183],[-13.637798352993686,111.63277488751004],[-13.040623589178631,110.72950182539483],[-12.383720735635787,109.86868909065642],[-11.67009850987859,109.05427933986394],[-10.903025412990612,108.29000269668344],[-10.086014759380893,107.57935966732992],[-9.222808585256033,106.92560510770278],[-8.3173605095108,106.33173331563836],[-7.373817625537019,105.80046431655882],[-6.3965015068891,105.33423140533148],[-5.389888413803207,104.93517000139896],[-4.358588791227314,104.605107868225],[-3.307326152264294,104.34555674185285],[-2.2409154437453487,104.15770540691837],[-1.1642409930225814,104.04241425183102],[-0.0822341369880216,104.0002113280608],[1.000149364218383,104.03128993158015],[2.0779520253630595,104.13550771753822],[3.1462373421743006,104.31238735222252],[4.200112401301681,104.56111869932177],[5.234750290622247,104.88056253047652],[6.24541220725081,105.26925574312273]],"beltY":-32};
// Vida de la máquina perpetua: la página la recibe dentro de js/perpetuo.js, después de k, M y DATA.
const stage = document.querySelector(".pp-stage");
if (stage) {
  const svg = stage.querySelector("svg");
  const P = DATA.P;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const all = (sel) => [...svg.querySelectorAll(sel)];
  const movers = (sel) => all(sel).map((el) => [...el.querySelectorAll("[data-move]")]);
  const centreOf = (el) => el.querySelector("[data-move]").getAttribute("transform").replace(/^rotate\([^ ]+ /, "").replace(")", "");
  const plates = all('[data-part="plate"], [data-part="escape"], [data-part="pulley"]').map((el) => ({ moves: [...el.querySelectorAll("[data-move]")], centre: centreOf(el), ratio: Number(el.dataset.ratio || 1) }));
  const sprockets = all('[data-part="sprocket"]').map((el) => ({ moves: [...el.querySelectorAll("[data-move]")], centre: el.querySelector("[data-move]").getAttribute("transform").replace(/^rotate\([^ ]+ /, "").replace(")", "") }));
  const anchor = movers('[data-part="anchor"], [data-part="rod"]');
  const arms = all("[data-arm]").map((el) => [...el.querySelectorAll("[data-move]")]);
  const weights = all("[data-weight]");
  const cups = all("[data-cup]").map((el) => [...el.querySelectorAll("[data-move]")]);
  const bob = svg.querySelector('[data-part="bob"]');
  const ballEls = all("[data-ball]");
  const rollers = svg.querySelector('[data-part="rollers"]');
  const marks = svg.querySelector('[data-part="belt-marks"]');
  const DEG = Math.PI / 180;
  const r2 = (v) => Math.round(v * 100) / 100;
  const shift = ([x, z]) => k.translateAlong(P, [x, 0, z]);

  const beltLen = [];
  let total = 0;
  DATA.belt.forEach((p, i) => { const q = DATA.belt[(i + 1) % DATA.belt.length]; beltLen.push(total); total += Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const beltAt = (s) => {
    s = ((s % total) + total) % total;
    let i = 0;
    while (i < beltLen.length - 1 && beltLen[i + 1] <= s) i++;
    const p = DATA.belt[i], q = DATA.belt[(i + 1) % DATA.belt.length];
    const seg = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, f = (s - beltLen[i]) / seg;
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  };

  const balls = DATA.balls.map((b) => ({ ...b }));
  let t = DATA.T_START, lifted = DATA.lifted, runFor = 0, warp = 1, warpTarget = 1, braked = false;
  const angles = [];
  let frame = 0, last = 0, visible = false;

  function draw(m) {
    plates.forEach((p) => { const deg = m.wheel * p.ratio; p.moves.forEach((el) => el.setAttribute("transform", `rotate(${r2(deg)} ${p.centre})`)); });
    sprockets.forEach((s) => s.moves.forEach((el) => el.setAttribute("transform", `rotate(${r2(m.sprocket)} ${s.centre})`)));
    anchor.forEach((moves) => moves.forEach((el) => el.setAttribute("transform", `rotate(${r2(m.swing)} 0 ${M.PIVOT_Z})`)));
    const a = m.swing * DEG;
    bob.setAttribute("transform", shift([M.LENGTH * Math.sin(a), M.PIVOT_Z - M.LENGTH * Math.cos(a)]));
    for (let i = 0; i < M.ARMS; i++) {
      const h = M.hingeOf(m.wheel, i);
      const deg = angles[i];
      arms[i].forEach((el) => el.setAttribute("transform", `translate(${r2(h[0])} ${r2(h[1])}) rotate(${r2(deg)})`));
      weights[i].setAttribute("transform", shift(M.tipOf(h, deg)));
    }
    M.cupsAt(m.chain).forEach((c, i) => cups[i].forEach((el) => el.setAttribute("transform", `translate(${r2(c.at[0])} ${r2(c.at[1])}) rotate(${r2(c.tan - 90)})`)));
    let d = "";
    for (let s = ((m.chain % 5) + 5) % 5; s < M.CHAIN_LENGTH; s += 5) { const p = M.chainPoint(s).at; d += `M${r2(p[0])} ${r2(p[1])}h0`; }
    rollers.setAttribute("d", d);
    let b = "";
    const travel = -m.wheel * DEG * M.PULLEY[0];
    for (let s = travel % 9; s < total; s += 9) { const p = beltAt(s); b += `M${r2(p[0])} ${r2(p[1])}h0`; }
    marks.setAttribute("d", b);
    balls.forEach((ball, i) => ballEls[i].setAttribute("transform", shift(M.ballAt(ball, m.chain))));
  }

  // brazos: caen hacia su tope con un resorte amortiguado
  const armState = Array.from({ length: M.ARMS }, () => ({ v: 0 }));
  function settleArms(m, dt, calm) {
    for (let i = 0; i < M.ARMS; i++) {
      const target = M.armTarget(M.hingeOf(m.wheel, i)[2]);
      if (angles[i] === undefined || calm) { angles[i] = target; continue; }
      let diff = target - angles[i];
      diff = ((diff + 180) % 360 + 360) % 360 - 180;
      const s = armState[i];
      s.v += (diff * 140 - s.v * 14) * dt;
      angles[i] += s.v * dt;
    }
  }

  function step(dt) {
    warp += (warpTarget - warp) * (1 - Math.exp(-dt / 0.6));
    const speed = braked ? 0 : warp;
    const h = (dt * speed) / 2;
    for (let i = 0; i < 2; i++) {
      const c0 = M.machineAt(t).chain;
      t += h;
      const c1 = M.machineAt(t).chain;
      const before = balls.filter((b) => b.mode === "lift").length;
      M.stepBalls(balls, c0, c1, h);
      lifted += Math.max(0, balls.filter((b) => b.mode === "lift").length - before);
      runFor += h;
    }
  }

  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    step(dt);
    const m = M.machineAt(t);
    settleArms(m, dt * (braked ? 1 : warp), false);
    draw(m);
    frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && visible && !still.matches) { last = 0; frame = requestAnimationFrame(tick); } };
  const brake = () => { braked = !braked; stage.setAttribute("aria-pressed", String(braked)); run(); };
  stage.addEventListener("click", brake);
  stage.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); brake(); } });
  still.addEventListener("change", run);
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "80px 0px" }).observe(stage);
  const m0 = M.machineAt(t);
  settleArms(m0, 0, true);
  draw(m0);
}
