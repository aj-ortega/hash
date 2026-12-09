// Generado por figura/build-tienda.mjs; no editar a mano.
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
const DATA = {"P":{"origin":[309.2491093130138,334.273541067824],"scale":1.263950059788194,"azimuth":50,"elevation":28},"U_END":7.3,"CUBE_FLY":1.3,"cubes":[{"a":[-149.25,54.02,10.45],"b":[5.23,-59.65,90.22],"m":[-50.18,10,119.41],"on":2.15,"go":3.28},{"a":[-148.47,49.59,99.32],"b":[-29.22,-47.38,20.63],"m":[-87.81,9.1,134.58],"on":2.45,"go":4.08},{"a":[-148.18,36.08,46.02],"b":[-68.18,27.8,13.55],"m":[-83.98,44.52,98.14],"on":2.59,"go":4.34},{"a":[-151.01,30.87,89.05],"b":[19.51,14.48,13.55],"m":[-99.17,48.07,123.94],"on":2.29,"go":3.7},{"a":[-150.41,-38.14,44.65],"b":[-28.83,31.46,13.55],"m":[-84.65,5.22,79.01],"on":2.57,"go":4.27},{"a":[-148.45,7.23,39.68],"b":[-8.07,-54,58.21],"m":[-73.53,-3.73,130.97],"on":2.08,"go":2.8},{"a":[-149.51,31.88,38.16],"b":[-29.31,-56.99,75.15],"m":[-102.19,-27.26,100.32],"on":2.28,"go":3.49},{"a":[-149.1,-11.81,25.47],"b":[-10.18,20.97,13.55],"m":[-76.59,-0.19,90.66],"on":2.33,"go":3.78},{"a":[-150.75,66.97,99.46],"b":[66.78,4.39,13.55],"m":[-8.31,46.08,116.73],"on":2.51,"go":4.22},{"a":[-149.47,51.11,92.4],"b":[-67.1,-12.5,13.55],"m":[-84.44,-7.88,104.96],"on":2.07,"go":2.95},{"a":[-151.2,19.33,19.59],"b":[-42.09,-51.38,43.31],"m":[-78.43,-29.53,102.68],"on":2.13,"go":3.15},{"a":[-150.01,7.03,78.74],"b":[-73.39,-60.44,94.73],"m":[-92.91,5.05,130.37],"on":2.55,"go":4.21},{"a":[-148.22,-3.51,24.41],"b":[-69.19,54.39,13.55],"m":[-124.35,27.08,100.75],"on":2.31,"go":3.68},{"a":[-150.21,-47.75,68.62],"b":[43.61,-39.07,13.55],"m":[-45.13,-25.96,85.48],"on":2.11,"go":2.97},{"a":[-149.91,7.61,54.13],"b":[-14.21,33.93,13.55],"m":[-72.86,-3.25,120.36],"on":2.42,"go":4.08},{"a":[-148.97,-20.26,76.83],"b":[17.89,-58.75,85.11],"m":[-38.3,-63.33,138.17],"on":2.14,"go":3.17},{"a":[-151.9,-29.16,57.38],"b":[-11.92,-54.52,61.15],"m":[-85.56,-38.23,132.3],"on":2.59,"go":4.31},{"a":[-151.19,30.21,34.05],"b":[-49.32,-22.3,13.55],"m":[-111.71,38.67,90.87],"on":2.51,"go":4.08},{"a":[-151.06,21.34,46.91],"b":[-3.22,8.76,13.55],"m":[-74.21,37.36,91.96],"on":2.06,"go":2.78},{"a":[-151.7,37.2,83.53],"b":[-64.97,20.99,13.55],"m":[-134.24,52.4,89.56],"on":2.29,"go":3.67},{"a":[-148.34,56.4,70.32],"b":[33.24,-61.51,100.76],"m":[-44.81,21.33,139.3],"on":2.42,"go":3.97},{"a":[-148.16,-67.47,77.86],"b":[-5.16,-46.93,18.09],"m":[-105.42,-88.1,113.77],"on":2.12,"go":2.93},{"a":[-149.6,30.37,90.53],"b":[-41.76,-5.31,13.55],"m":[-113.56,-5.3,127.84],"on":2.41,"go":3.97},{"a":[-151.85,-51.97,14.47],"b":[27.12,42.83,13.55],"m":[-77.92,-1.29,74.22],"on":2.15,"go":3.17},{"a":[-151.57,-59.12,7.88],"b":[-13.98,12.89,13.55],"m":[-58.08,-29.56,68.64],"on":2.53,"go":4.4},{"a":[-149.58,61.4,24.86],"b":[36.17,-62.27,105.1],"m":[-24.45,29.22,140.65],"on":2.18,"go":3.25},{"a":[-151.47,-42.69,69.77],"b":[22.34,-61.58,101.18],"m":[-65.89,-56.21,164],"on":2.15,"go":3.22},{"a":[-151.03,-7.11,99.44],"b":[28.78,18.74,13.55],"m":[-75.36,24.01,124.52],"on":2.05,"go":2.72},{"a":[-150.31,23.33,79.01],"b":[7.73,49.04,13.55],"m":[-39.61,47.87,113.67],"on":2.06,"go":2.98},{"a":[-150.41,-12.7,12.69],"b":[62.3,48.06,13.55],"m":[-26.26,8.11,88.07],"on":2.08,"go":2.82},{"a":[-151.08,42.07,97.62],"b":[-13.29,-48.21,25.38],"m":[-91.32,-16,120.96],"on":2.22,"go":3.19},{"a":[-151.39,58.58,54.31],"b":[-15.56,-53.76,56.81],"m":[-61.05,-28.93,117.71],"on":2.49,"go":4.15},{"a":[-151.51,-41.58,63.04],"b":[20.16,-27,13.55],"m":[-72.39,-66.16,92.13],"on":2.11,"go":3.09},{"a":[-151.32,-60.07,32.36],"b":[-47.11,53.02,13.55],"m":[-95.08,-27.45,84.01],"on":2.54,"go":4.33},{"a":[150.59,6.85,51.7],"b":[-32.46,1.9,13.55],"m":[51.39,-16.93,72.98],"on":2.22,"go":3.26},{"a":[151.98,-60.47,45.45],"b":[18.57,-57.66,78.96],"m":[116.1,-88.01,107.61],"on":2.07,"go":2.97},{"a":[149.26,-70.42,7.57],"b":[27.69,-58.06,81.21],"m":[119.29,-95.11,96.59],"on":2.37,"go":3.68},{"a":[149.65,-58.21,28.78],"b":[-20.01,-8.62,13.55],"m":[32.09,-57.63,86.67],"on":2.16,"go":3.31},{"a":[151.7,37.84,78.05],"b":[-51.99,9.5,13.55],"m":[23.76,52.9,119.55],"on":2.4,"go":3.92},{"a":[149.75,48.69,96.51],"b":[65.74,26.37,13.55],"m":[99.73,33.78,108.81],"on":2.13,"go":2.98},{"a":[151.2,21.66,60.21],"b":[-14.31,-59.89,91.61],"m":[80.93,2.8,158.52],"on":2.4,"go":3.89},{"a":[149.39,-14.02,53.22],"b":[-75.08,-52.55,49.94],"m":[48.78,-16.71,133.14],"on":2.58,"go":4.36},{"a":[149.98,8.44,74.12],"b":[40.26,-5.36,13.55],"m":[61.13,5.74,83.94],"on":2.35,"go":3.71},{"a":[150.66,17.59,74.79],"b":[-1.44,-2.84,13.55],"m":[74.44,-14.65,110.67],"on":2.14,"go":2.98},{"a":[151.54,47.33,98.91],"b":[-71.49,33.93,13.55],"m":[61.54,65.64,129.67],"on":2.36,"go":3.82},{"a":[149.75,-2.81,96.02],"b":[50.52,-53.25,53.94],"m":[91.33,-36.86,116.47],"on":2.55,"go":4.17},{"a":[151.9,-20.91,14.37],"b":[-60.49,-47.41,20.79],"m":[58.04,-55.09,57.9],"on":2.37,"go":3.64},{"a":[149.37,52.57,72.88],"b":[28.71,52.91,13.55],"m":[111.38,83.89,120.05],"on":2.54,"go":4.28},{"a":[150.95,62.73,80.19],"b":[17.96,-33.54,13.55],"m":[82.6,16.37,112.59],"on":2.25,"go":3.45},{"a":[148.83,-37.66,81.26],"b":[21.23,8.36,13.55],"m":[73.84,10.21,88.12],"on":2.45,"go":3.87},{"a":[148.42,57.18,81.42],"b":[25.39,-62.99,109.19],"m":[52.53,-22.81,137.26],"on":2.16,"go":3.16},{"a":[150.54,28.6,56.84],"b":[26.25,-57.01,75.26],"m":[112.82,-46.61,147.82],"on":2.28,"go":3.62},{"a":[149.77,51.09,59.4],"b":[-8.65,-7.28,13.55],"m":[80.2,-6.72,91.02],"on":2.16,"go":3.23},{"a":[151.49,-33.12,70.86],"b":[-62.89,14.16,13.55],"m":[10.74,19.15,94.42],"on":2.56,"go":4.36},{"a":[149.74,-15.69,24.44],"b":[-69.89,45.85,13.55],"m":[22.78,23.03,76.51],"on":2.39,"go":3.85},{"a":[150.36,-38.6,90.59],"b":[-12.52,-62.71,107.58],"m":[100.97,-24.27,141.65],"on":2.5,"go":4.09},{"a":[151.29,-23.68,70.51],"b":[0.4,-55.75,68.1],"m":[81.68,-57.82,129.04],"on":2.12,"go":3.08},{"a":[151.51,-54.77,35.61],"b":[51.08,-6.08,13.55],"m":[78.3,-48.75,67.04],"on":2.11,"go":3.16},{"a":[151.68,-70.82,19.26],"b":[34.81,23.09,13.55],"m":[63.08,-16.15,100.12],"on":2.51,"go":4.07},{"a":[149.59,-67.98,71.44],"b":[-7.45,-5.18,13.55],"m":[82.37,-4.97,84.42],"on":2.48,"go":3.98},{"a":[151.59,-46.78,26.72],"b":[54.34,-60.73,96.38],"m":[75.88,-53.68,123.89],"on":2.39,"go":3.91},{"a":[151.79,26.98,23.29],"b":[22.52,-51.24,42.55],"m":[58.92,-17.33,119.75],"on":2.1,"go":3.03},{"a":[148.47,16.72,8.48],"b":[48.1,47.56,13.55],"m":[114.93,20.27,85.18],"on":2.52,"go":4.29},{"a":[151.25,11.82,76.85],"b":[34.01,8.89,13.55],"m":[106.81,16.65,94.06],"on":2.4,"go":3.99},{"a":[148.51,-24.62,73.48],"b":[34.32,-20.12,13.55],"m":[66.27,2.27,94.36],"on":2.26,"go":3.41},{"a":[151.82,5.7,61.7],"b":[56.02,-58.42,83.24],"m":[75.85,-14.36,152.93],"on":2.46,"go":3.89},{"a":[151.11,27.35,75.23],"b":[35.13,-53.49,55.31],"m":[59.55,-32.26,128.26],"on":2.15,"go":3.29},{"a":[150.39,-56.96,11.22],"b":[14.38,20.48,13.55],"m":[76.76,-38.45,100.21],"on":2.07,"go":2.79},{"a":[22.65,74.4,88.27],"b":[-39.76,21.69,13.55],"m":[22.73,24.18,102.46],"on":2.2,"go":3.4},{"a":[-49.82,74.35,89.36],"b":[-13.43,54.6,13.55],"m":[-63.72,86.89,112.56],"on":2.2,"go":3.24},{"a":[25.9,88.51,78.71],"b":[61.52,-57.24,76.57],"m":[55.81,4.34,162.12],"on":2.44,"go":4.06},{"a":[81.1,70.27,91.34],"b":[-75.54,-55.47,66.53],"m":[1.19,-2.91,154.95],"on":2.08,"go":2.93},{"a":[-18.66,88.01,90.47],"b":[-72.93,52.13,13.55],"m":[-26.73,70.98,121.57],"on":2.55,"go":4.31},{"a":[60.93,71.51,97.75],"b":[27.78,39.56,13.55],"m":[57.12,86.55,131],"on":2.23,"go":3.44},{"a":[0.17,88.75,83.9],"b":[47.65,27.3,13.55],"m":[-4.22,60.58,109.15],"on":2.53,"go":4.36},{"a":[73.26,87.97,92.36],"b":[-51.7,-59.03,86.72],"m":[12.66,11.5,131.26],"on":2.22,"go":3.4},{"a":[81.57,89.6,77.33],"b":[-65.46,-54.43,60.61],"m":[-23.82,-4.55,137.26],"on":2.11,"go":3.07},{"a":[43.94,72.71,75.51],"b":[50,-20.27,13.55],"m":[39.48,-4.53,129.4],"on":2.08,"go":3.04},{"a":[89.73,91.91,73.58],"b":[6.58,50.57,13.55],"m":[72.84,49.53,120.3],"on":2.59,"go":4.41},{"a":[-84.61,75.29,98.34],"b":[73.67,-15.89,13.55],"m":[-29.82,63,116.57],"on":2.52,"go":4.22},{"a":[73.95,91.96,79.76],"b":[-69.89,-50.71,39.53],"m":[18.99,46.1,118.36],"on":2.33,"go":3.67},{"a":[-60.35,69.71,85.16],"b":[45.74,-55.07,64.25],"m":[4.2,4.3,139.69],"on":2.59,"go":4.37},{"a":[11.88,72.4,81.05],"b":[-27.61,-37.03,13.55],"m":[-18.02,9.66,127.24],"on":2.32,"go":3.65},{"a":[-3.81,74.44,73.54],"b":[58.07,-27.74,13.55],"m":[48.25,6.89,112.66],"on":2.18,"go":3.2},{"a":[-91.12,71.24,89.62],"b":[26.53,8.51,13.55],"m":[-58.58,32.92,116.5],"on":2.23,"go":3.44},{"a":[-6.41,88.4,92.39],"b":[-58.95,-60.37,94.34],"m":[-4.17,7.29,163.09],"on":2.13,"go":3.09},{"a":[2.16,85.81,82.86],"b":[-5.38,-56.17,70.5],"m":[-6.18,43.48,139.34],"on":2.05,"go":2.92},{"a":[22.67,92.17,93.58],"b":[-0.13,-35.43,13.55],"m":[7.36,61.33,115.26],"on":2.31,"go":3.56},{"a":[92.4,86.08,88.89],"b":[-43.19,-30.13,13.55],"m":[43.06,12.88,140.33],"on":2.29,"go":3.46},{"a":[60.54,73.11,73.83],"b":[-36.13,44.62,13.55],"m":[42.52,82.18,127.8],"on":2.39,"go":3.81},{"a":[45.32,84.52,84.07],"b":[-37.22,-55.06,64.18],"m":[21.04,24.72,133.26],"on":2.17,"go":3.28},{"a":[8.96,78.29,85.84],"b":[10.47,-62.98,109.11],"m":[33.6,19.12,167.94],"on":2.09,"go":2.9},{"a":[-75.62,70.59,74.22],"b":[-11.72,37.57,13.55],"m":[-36.1,60.55,123.61],"on":2.59,"go":4.34},{"a":[-29.16,77.27,77.6],"b":[12.97,-3.9,13.55],"m":[4.93,64.34,96.72],"on":2.55,"go":4.37},{"a":[27.98,72.01,73.46],"b":[48.19,-33.3,13.55],"m":[61.93,31.08,84.43],"on":2.43,"go":3.85},{"a":[-99.68,89.06,96.34],"b":[8.73,-56.66,73.27],"m":[-71.05,41.98,151.36],"on":2.06,"go":2.76},{"a":[-91.11,87.44,80.91],"b":[14.28,-57.33,77.1],"m":[-34.42,-1.31,135.14],"on":2.06,"go":2.84},{"a":[-19.53,90.8,94.31],"b":[11.57,9.03,13.55],"m":[-26.24,78.56,116.64],"on":2.5,"go":4.15},{"a":[-97.68,-71.03,26.11],"b":[63.34,21.3,13.55],"m":[-42.11,7.62,64.86],"on":2.51,"go":4.29},{"a":[28.57,-73.29,10.09],"b":[-17.22,-20.2,13.55],"m":[8.35,-32.35,56.54],"on":2.36,"go":3.88},{"a":[-65.46,-71.98,77.11],"b":[-16.47,-59.96,91.98],"m":[-27.46,-60.01,168.47],"on":2.49,"go":4.01},{"a":[-50.18,-71.57,82.65],"b":[-0.81,-60.97,97.74],"m":[-41.07,-76.39,170.74],"on":2.44,"go":3.99},{"a":[-36.41,-73.16,34.8],"b":[-34.43,22.31,13.55],"m":[-28.82,-39.78,109.22],"on":2.39,"go":3.98},{"a":[-49.34,-71.47,87.91],"b":[-43.6,39.1,13.55],"m":[-20.92,-38.62,101.67],"on":2.57,"go":4.26},{"a":[35.64,-73.01,87.6],"b":[-22.72,26.46,13.55],"m":[-26.84,1.96,115.35],"on":2.56,"go":4.2},{"a":[63.95,-71.75,77.74],"b":[-69.6,-53.97,58.04],"m":[-37.69,-70.24,129.14],"on":2.37,"go":3.74},{"a":[94.07,-72.23,33.54],"b":[-8.24,-58.51,83.78],"m":[8.3,-32.75,138.36],"on":2.18,"go":3.28},{"a":[42.42,-73.7,87.35],"b":[63.76,-2.28,13.55],"m":[43.2,-69.67,127.12],"on":2.16,"go":3.32},{"a":[-67.41,-71.62,68.24],"b":[74.05,-21.63,13.55],"m":[8.65,-54.12,91.15],"on":2.3,"go":3.66},{"a":[63.2,-73.13,81],"b":[39.28,-0.51,13.55],"m":[57.98,-55.45,100.08],"on":2.07,"go":3.03},{"a":[65.76,-74.83,28.56],"b":[13.47,-61.4,100.16],"m":[57.05,-56.46,140.56],"on":2.06,"go":2.74},{"a":[-60.9,-74.91,60.71],"b":[-24.09,-59.23,87.84],"m":[-13.62,-92.7,130.5],"on":2.32,"go":3.48},{"a":[62.38,-72.49,86.37],"b":[-43.72,20.79,13.55],"m":[-19.01,1.32,112.9],"on":2.5,"go":4.1},{"a":[73.09,-71.75,26.29],"b":[-3.93,-11.44,13.55],"m":[19.02,-52.44,80.14],"on":2.49,"go":4.02},{"a":[12.49,-73.16,42.9],"b":[-45.04,-13.59,13.55],"m":[17.26,-70.49,99.12],"on":2.58,"go":4.41},{"a":[7.64,-72,55.14],"b":[20.24,-56.85,74.38],"m":[43.84,-45.13,118.6],"on":2.09,"go":3.07},{"a":[-23.24,-73,29.76],"b":[67.68,-48.6,27.58],"m":[44.74,-66.28,85.04],"on":2.45,"go":4.09},{"a":[40.66,-71.91,34.66],"b":[66.79,41.27,13.55],"m":[81.07,-27.58,84.88],"on":2.54,"go":4.16},{"a":[-49.09,-72.54,58.31],"b":[-11.12,-32.65,13.55],"m":[3.51,-28.44,119.43],"on":2.06,"go":2.99},{"a":[87.64,-72.73,36.41],"b":[-25.23,22.44,13.55],"m":[53.07,-45.91,70.75],"on":2.38,"go":3.94},{"a":[20.05,-72.71,66.13],"b":[73.04,-60.21,93.4],"m":[79.13,-70.64,143.73],"on":2.15,"go":3.19},{"a":[14.22,-74.35,26.41],"b":[-35.26,-62.91,108.73],"m":[-44.42,-99.23,127.09],"on":2.17,"go":3.26},{"a":[-76.34,-73.67,65.96],"b":[-27.84,27.16,13.55],"m":[-83.51,-3.4,89.65],"on":2.44,"go":3.89},{"a":[74.92,-72.42,43.2],"b":[47.44,2.87,13.55],"m":[28.05,-53.39,80.73],"on":2.14,"go":3.07},{"a":[-30.54,71.39,17.17],"b":[26.69,29.23,13.55],"m":[-18.46,34.12,67.65],"on":2.39,"go":3.89},{"a":[-69.04,69.32,45.56],"b":[-61.49,-48.81,28.77],"m":[-60.76,16.82,85.99],"on":2.07,"go":2.94},{"a":[-24.83,69.55,58.37],"b":[-10.97,-50.07,35.89],"m":[-41.85,28.19,113.55],"on":2.11,"go":3.16},{"a":[-19.28,71.74,15.06],"b":[37.03,28.97,13.55],"m":[-11.4,29.58,64.53],"on":2.14,"go":3.09},{"a":[68.05,70.65,31.57],"b":[49.77,-20.03,13.55],"m":[72.98,29.25,66.63],"on":2.28,"go":3.61},{"a":[-75.7,70.22,42.43],"b":[-29.66,-13.76,13.55],"m":[-73.17,34.58,101.14],"on":2.23,"go":3.46},{"a":[-60.07,72.65,53.82],"b":[40.69,-47.46,21.1],"m":[-31.95,-6.09,122.7],"on":2.11,"go":3.1},{"a":[50.79,73.71,46.88],"b":[-54.8,-61.29,99.55],"m":[30.15,30.09,147.42],"on":2.58,"go":4.44},{"a":[73.39,73.11,16.77],"b":[21.11,39.28,13.55],"m":[72,32.04,69.9],"on":2.31,"go":3.55},{"a":[24.79,73.42,79.17],"b":[-23.29,9.67,13.55],"m":[-28.68,26.88,95.68],"on":2.21,"go":3.39},{"a":[15.99,74.8,30.54],"b":[-54.45,6.12,13.55],"m":[-38.95,17.43,109.82],"on":2.52,"go":4.35},{"a":[98.97,69.22,15.36],"b":[72.81,-52.41,49.15],"m":[84.51,-16.79,85.01],"on":2.14,"go":3.16},{"a":[-38.46,74.14,79.78],"b":[-1.57,-50.46,38.1],"m":[-30.81,15.16,139.35],"on":2.2,"go":3.25},{"a":[44.68,72.28,26.38],"b":[-72.74,33.83,13.55],"m":[-6.3,37.59,60.55],"on":2.09,"go":3.06}],"parts":[{"keys":[{"u":2.2,"p":[0,0,0],"s":1,"lift":0},{"u":3.4,"p":[0,7,0],"s":0.82,"lift":0}],"fade":[2.5,3.1],"a":[0,0,0],"b":[0,7,0],"sEnd":0.82},{"keys":[{"u":0.5,"p":[0,0,0],"s":1,"lift":0},{"u":1.5,"p":[-52,0,0],"s":1,"lift":0}],"fade":[2.15,2.6],"a":[0,0,0],"b":[0,0,0],"sEnd":1},{"keys":[{"u":3.4,"p":[-14,-60,7],"s":1,"lift":0},{"u":4.4,"p":[0,-16,32.55],"s":0.94,"lift":30},{"u":4.9,"p":[0,-16,10.55],"s":0.94,"lift":0}],"fade":[3.9,4.4],"a":[-14,-60,7],"b":[0,-16,10.55],"sEnd":0.94},{"keys":[{"u":0.5,"p":[0,0,0],"s":1,"lift":0},{"u":1.5,"p":[52,0,0],"s":1,"lift":0}],"fade":[2.2,2.65],"a":[0,0,0],"b":[0,0,0],"sEnd":1},{"keys":[{"u":3.8,"p":[0,71,7],"s":1,"lift":0},{"u":4.9,"p":[0,38,10.55],"s":0.4,"lift":24}],"fade":[4.25,4.7],"a":[0,71,7],"b":[0,38,10.55],"sEnd":0.4},{"keys":[{"u":0,"p":[0,0,0],"s":1,"lift":0}],"fade":[2.3,2.8],"a":[0,0,0],"b":[0,0,0],"sEnd":1},{"keys":[{"u":0,"p":[0,-45.6,10.55],"s":1,"lift":0}],"fade":[5.4,5.8],"a":[0,-45.6,10.55],"b":[0,-45.6,10.55],"sEnd":1},{"keys":[{"u":0,"p":[0,0,100],"s":1,"lift":0},{"u":1.1,"p":[0,0,140],"s":1,"lift":0},{"u":4.5,"p":[0,0,140],"s":1,"lift":0},{"u":5.6,"p":[0,-45.6,10.55],"s":0.9444444444444444,"lift":14}],"fade":[4.9,5.4],"a":[0,0,100],"b":[0,22,56],"sEnd":1},{"keys":[{"u":0,"p":[0,-45.6,10.55],"s":0.9444444444444444,"lift":0}],"fade":[6.1,6.9],"a":[0,22,56],"b":[0,22,56],"sEnd":1}]};
// Vida de la tienda → laptop: la página la recibe dentro de js/tienda.js, después de k y DATA.
const stage = document.querySelector(".tienda-stage");
if (stage) {
  const P = DATA.P;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const els = DATA.parts.map((p, i) => {
    const g = stage.querySelector(`[data-tienda="${i}"]`);
    return { ...p, d: g.querySelector("[data-d]"), l: g.querySelector("[data-l]"), A: k.iso(p.a, P), B: k.iso(p.b, P) };
  });
  const layer = stage.querySelector(".tienda-cubos");
  const cubes = DATA.cubes.map((c, i) => ({ ...c, i, el: layer.children[i] }));
  const O = k.iso([0, 0, 0], P);
  const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const r2 = (v) => Math.round(v * 100) / 100;

  function pose(keys, u) {
    if (u <= keys[0].u) return { p: keys[0].p, s: keys[0].s };
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      if (u < b.u) {
        const f = ease((u - a.u) / (b.u - a.u));
        const p = a.p.map((c, j) => c + (b.p[j] - c) * f);
        p[2] += b.lift * Math.sin(Math.PI * f);
        return { p, s: a.s + (b.s - a.s) * f };
      }
    }
    const last = keys[keys.length - 1];
    return { p: last.p, s: last.s };
  }

  // un cubo: aparece donde estaba el muro, vuela por una curva y se encoge al llegar a su pieza
  let order = "";
  function drawCubes(u) {
    const live = [];
    for (const c of cubes) {
      const on = clamp((u - c.on) / 0.35), f = clamp((u - c.go) / DATA.CUBE_FLY);
      const gone = f >= 1 || on <= 0;
      c.el.style.visibility = gone ? "hidden" : "";
      if (gone) continue;
      const e = ease(f), w = 1 - e;
      const p = c.a.map((v, j) => w * w * v + 2 * w * e * c.m[j] + e * e * c.b[j]);
      const s = Math.min(ease(on), 1 - ease(clamp((f - 0.7) / 0.3)));
      const [qx, qy] = k.iso(p, P);
      c.el.setAttribute("transform", `translate(${r2(qx)} ${r2(qy)}) scale(${r2(Math.max(s, 0.01) * 100) / 100}) translate(${r2(-O[0])} ${r2(-O[1])})`);
      c.el.style.opacity = String(ease(on));
      live.push([k.depthOf(p, P), c]);
    }
    live.sort((a, b) => a[0] - b[0]);
    const now = live.map(([, c]) => c.i).join();
    if (now !== order) { order = now; for (const [, c] of live) layer.appendChild(c.el); }
  }

  function draw(u) {
    for (const e of els) {
      const { p, s } = pose(e.keys, u);
      const [qx, qy] = k.iso(p, P);
      const mix = e.fade ? ease(clamp((u - e.fade[0]) / (e.fade[1] - e.fade[0]))) : 0;
      if (e.d) {
        e.d.setAttribute("transform", `translate(${r2(qx - s * e.A[0])} ${r2(qy - s * e.A[1])}) scale(${r2(s * 1000) / 1000})`);
        e.d.style.opacity = e.fade ? String(1 - mix) : "";
        e.d.style.visibility = e.fade && mix >= 1 ? "hidden" : "";
      }
      if (e.l) {
        const sl = s / e.sEnd;
        e.l.setAttribute("transform", `translate(${r2(qx - sl * e.B[0])} ${r2(qy - sl * e.B[1])}) scale(${r2(sl * 1000) / 1000})`);
        e.l.style.opacity = String(mix);
        e.l.style.visibility = mix <= 0 ? "hidden" : "";
      }
    }
    drawCubes(u);
  }

  // recorrido: abrir y armar (u sube), mostrar la laptop, desarmar, mostrar la tienda
  const SPEED = 0.9, HOLD = [2.2, 3.6];
  let u = 0, dir = 1, wait = HOLD[0], frame = 0, last = 0, visible = false, drawn = -1;
  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    if (wait > 0) wait -= dt;
    else {
      u += dir * SPEED * dt;
      if (u >= DATA.U_END || u <= 0) { u = clamp(u / DATA.U_END) * DATA.U_END; dir = -dir; wait = HOLD[u > 0 ? 1 : 0]; }
    }
    if (u !== drawn) { draw(u); drawn = u; }
    stage.setAttribute("aria-pressed", String(dir < 0 || u >= DATA.U_END));
    frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && visible && !still.matches) { last = 0; frame = requestAnimationFrame(tick); } };
  const flip = () => { dir = u >= DATA.U_END ? -1 : u <= 0 ? 1 : -dir; wait = 0; run(); };
  stage.addEventListener("click", flip);
  stage.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  still.addEventListener("change", () => { if (still.matches) draw(u = DATA.U_END); run(); });
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "80px 0px" }).observe(stage);
  stage.tiendaAt = (v) => { visible = false; draw(u = v); }; // para capturas
  draw(still.matches ? (u = DATA.U_END) : 0);
}
