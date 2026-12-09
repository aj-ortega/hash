// Generado por figura/build.mjs; no editar a mano.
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
const G = (() => {
const { cameraOf, iso, pathOf } = k;

const TAU = Math.PI * 2;
const LIGHT_UP = 1.2;
const BANDS = [0, 0.2, 0.42, 0.62];

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const unit3 = (a) => {
  const length = len3(a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function viewOf(P) {
  const { sinA, cosA, sinE, cosE } = cameraOf(P);
  return [cosA * cosE, sinA * cosE, sinE];
}

function lightOf(P) {
  const { sinA, cosA } = cameraOf(P);
  return unit3([-sinA, cosA, LIGHT_UP]);
}

const scaleOf = (P) => cameraOf(P).k;

function bandOf(score) {
  let tone = 0;
  while (tone < BANDS.length && score >= BANDS[tone]) tone++;
  return tone;
}

const toneOf = (normal, P) => bandOf(dot3(unit3(normal), lightOf(P)));

function frameAlong(o, a) {
  const axis = unit3(a);
  const helper = Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const u = unit3(cross3(helper, axis));
  const v = cross3(axis, u);
  return { o, a: axis, u, v };
}

const frameOf = (o, a, u, v) => ({ o, a, u, v });

function pointOf(F, s, r, angle) {
  const c = Math.cos(angle);
  const n = Math.sin(angle);
  return [
    F.o[0] + F.a[0] * s + r * (c * F.u[0] + n * F.v[0]),
    F.o[1] + F.a[1] * s + r * (c * F.u[1] + n * F.v[1]),
    F.o[2] + F.a[2] * s + r * (c * F.u[2] + n * F.v[2]),
  ];
}

const radialOf = (F, angle) => {
  const c = Math.cos(angle);
  const n = Math.sin(angle);
  return [c * F.u[0] + n * F.v[0], c * F.u[1] + n * F.v[1], c * F.u[2] + n * F.v[2]];
};

const tangentOf = (F, angle) => {
  const c = Math.cos(angle);
  const n = Math.sin(angle);
  return [-n * F.u[0] + c * F.v[0], -n * F.u[1] + c * F.v[1], -n * F.u[2] + c * F.v[2]];
};

const angleToward = (F, direction) => Math.atan2(dot3(direction, F.v), dot3(direction, F.u));

function hullTagged(points) {
  const sorted = [...points].sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1]);
  if (sorted.length < 3) return sorted;
  const cross = (o, a, b) => (a.p[0] - o.p[0]) * (b.p[1] - o.p[1]) - (a.p[1] - o.p[1]) * (b.p[0] - o.p[0]);
  const lower = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 1e-9) lower.pop();
    lower.push(point);
  }
  const upper = [];
  for (let index = sorted.length - 1; index >= 0; index--) {
    const point = sorted[index];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 1e-9) upper.pop();
    upper.push(point);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

const hullOf = (points) => hullTagged(points.map((p) => ({ p }))).map(({ p }) => p);

function runsOf(flags) {
  const count = flags.length;
  const start = flags.findIndex((flag, index) => flag !== flags[(index + count - 1) % count]);
  if (start < 0) return flags[0] ? [Array.from({ length: count + 1 }, (_, index) => index % count)] : [];
  const runs = [];
  let run = null;
  for (let step = 0; step < count; step++) {
    const index = (start + step) % count;
    if (flags[index]) {
      if (!run) run = [index];
      run.push((index + 1) % count);
    } else if (run) {
      runs.push(run);
      run = null;
    }
  }
  if (run) runs.push(run);
  return runs;
}

function groupsOf(keys) {
  const count = keys.length;
  const out = [];
  const start = keys.findIndex((key, index) => key !== keys[(index + count - 1) % count]);
  if (start < 0) {
    if (keys[0] !== null) out.push({ key: keys[0], run: Array.from({ length: count + 1 }, (_, index) => index % count) });
    return out;
  }
  let current = null;
  for (let step = 0; step < count; step++) {
    const index = (start + step) % count;
    const key = keys[index];
    if (current && current.key === key) {
      current.run.push((index + 1) % count);
      continue;
    }
    if (current && current.key !== null) out.push(current);
    current = { key, run: [index, (index + 1) % count] };
  }
  if (current && current.key !== null) out.push(current);
  return out;
}

const stepsFor = (radius, least = 16, most = 112, scale = 0) => Math.max(least, Math.min(most, scale ? Math.ceil((TAU * radius * scale) / 3) : Math.round((radius * 1.3) / 4) * 4));

function chains(edges) {
  const out = [];
  let current = null;
  for (const [a, b, keep] of edges) {
    if (!keep) {
      if (current) out.push(current);
      current = null;
      continue;
    }
    if (!current) current = [a];
    current.push(b);
  }
  if (current) out.push(current);
  if (out.length > 1 && edges[0][2] && edges[edges.length - 1][2]) {
    const last = out.pop();
    out[0] = [...last, ...out[0].slice(1)];
  }
  return out;
}

function labelledArcs(nr, na, view, light, gr = nr, ga = na) {
  const cuts = [];
  if (Math.abs(gr) > 1e-9) {
    const visibleCut = -(ga * view.a) / (gr * view.flat);
    if (visibleCut > -1 && visibleCut < 1) {
      const d = Math.acos(visibleCut);
      cuts.push(view.phi - d, view.phi + d);
    }
  }
  if (Math.abs(nr) > 1e-9) {
    for (const threshold of BANDS) {
      const c = (threshold - na * light.a) / (nr * light.flat);
      if (c > -1 && c < 1) {
        const d = Math.acos(c);
        cuts.push(light.phi - d, light.phi + d);
      }
    }
  }
  const wrap = (angle) => ((angle % TAU) + TAU) % TAU;
  const sorted = [...new Set(cuts.map((angle) => Math.round(wrap(angle) * 1e9) / 1e9))].sort((a, b) => a - b);
  const label = (angle) => {
    const facing = gr * view.flat * Math.cos(angle - view.phi) + ga * view.a;
    if (facing <= 1e-9) return -1;
    return bandOf(nr * light.flat * Math.cos(angle - light.phi) + na * light.a);
  };
  if (!sorted.length) {
    const tone = label(0);
    return tone < 0 ? [] : [{ tone, from: 0, to: TAU, full: true }];
  }
  const arcs = sorted.map((from, index) => {
    const to = index + 1 < sorted.length ? sorted[index + 1] : sorted[0] + TAU;
    return { tone: label((from + to) / 2), from, to };
  });
  const merged = [];
  for (const arc of arcs) {
    const last = merged[merged.length - 1];
    if (last && last.tone === arc.tone && Math.abs(last.to - arc.from) < 1e-9) last.to = arc.to;
    else merged.push({ ...arc });
  }
  if (merged.length > 1 && merged[0].tone === merged[merged.length - 1].tone && Math.abs(merged[merged.length - 1].to - TAU - merged[0].from) < 1e-9) {
    const last = merged.pop();
    merged[0].from = last.from - TAU;
  }
  return merged.filter((arc) => arc.tone >= 0);
}

function hermiteSlopes(run) {
  const n = run.length - 1;
  const h = Array.from({ length: n }, (_, j) => run[j + 1][0] - run[j][0]);
  const delta = h.map((value, j) => (run[j + 1][1] - run[j][1]) / value);
  const d = new Array(n + 1).fill(0);
  const end = (h0, h1, d0, d1) => {
    let value = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(value) !== Math.sign(d0)) value = 0;
    else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(value) > Math.abs(3 * d0)) value = 3 * d0;
    return value;
  };
  if (n === 1) d[0] = d[1] = delta[0];
  else {
    d[0] = end(h[0], h[1], delta[0], delta[1]);
    d[n] = end(h[n - 1], h[n - 2], delta[n - 1], delta[n - 2]);
  }
  for (let k = 1; k < n; k++) {
    if (delta[k - 1] * delta[k] <= 0) continue;
    const w1 = 2 * h[k] + h[k - 1];
    const w2 = h[k] + 2 * h[k - 1];
    d[k] = (w1 + w2) / (w1 / delta[k - 1] + w2 / delta[k]);
  }
  return d;
}

function curveRuns(meridian) {
  const m = meridian.length;
  const segments = new Array(m - 1).fill(null);
  let start = 0;
  while (start < m - 1) {
    let end = start + 1;
    while (end < m - 1 && meridian[end][2] && Math.abs(meridian[end + 1][0] - meridian[end][0]) > 1e-9 && Math.abs(meridian[end][0] - meridian[end - 1][0]) > 1e-9) end++;
    const run = meridian.slice(start, end + 1);
    const n = run.length - 1;
    if (n >= 2 && run.every((point, j) => j === 0 || Math.abs(point[0] - run[j - 1][0]) > 1e-9)) {
      const d = hermiteSlopes(run);
      for (let j = 0; j < n; j++) {
        const [s0, r0] = run[j];
        const [s1, r1] = run[j + 1];
        const hj = s1 - s0;
        const d0 = d[j];
        const d1 = d[j + 1];
        const radius = (s) => {
          const t = (s - s0) / hj;
          return (2 * t ** 3 - 3 * t ** 2 + 1) * r0 + (t ** 3 - 2 * t ** 2 + t) * hj * d0 + (-2 * t ** 3 + 3 * t ** 2) * r1 + (t ** 3 - t ** 2) * hj * d1;
        };
        const slope = (s) => {
          const t = (s - s0) / hj;
          return ((6 * t ** 2 - 6 * t) * r0 + (6 * t - 6 * t ** 2) * r1) / hj + (3 * t ** 2 - 4 * t + 1) * d0 + (3 * t ** 2 - 2 * t) * d1;
        };
        segments[start + j] = { radius, slope };
      }
    }
    start = end;
  }
  return segments;
}

function curved(meridian, P, segments, { error = 0.2, depth = 6 } = {}) {
  const k = scaleOf(P);
  const out = [meridian[0]];
  for (let i = 0; i < meridian.length - 1; i++) {
    const curve = segments[i];
    const [s0] = meridian[i];
    const [s1] = meridian[i + 1];
    if (curve) {
      const split = (a, b, level) => {
        const mid = (a + b) / 2;
        const chord = (curve.radius(a) + curve.radius(b)) / 2;
        if (level < depth && Math.abs(curve.radius(mid) - chord) * k > error) {
          split(a, mid, level + 1);
          out.push([mid, curve.radius(mid), 1]);
          split(mid, b, level + 1);
        }
      };
      split(s0, s1, 0);
    }
    out.push(meridian[i + 1]);
  }
  return out;
}

function smoothRows(meridian, F, P, { rows = 6, slope = null, radius = null, steps = 48, error = 0.35, depth: deepest = 8, fineness = 0.1 } = {}) {
  const V = viewOf(P);
  const L = lightOf(P);
  const view = { a: dot3(F.a, V), flat: Math.hypot(dot3(F.u, V), dot3(F.v, V)), phi: Math.atan2(dot3(F.v, V), dot3(F.u, V)) };
  const light = { a: dot3(F.a, L), flat: Math.hypot(dot3(F.u, L), dot3(F.v, L)), phi: Math.atan2(dot3(F.v, L), dot3(F.u, L)) };
  const m = meridian.length;
  const faces = [];
  for (let i = 0; i < m - 1; i++) {
    const ds = meridian[i + 1][0] - meridian[i][0];
    const dr = meridian[i + 1][1] - meridian[i][1];
    const length = Math.hypot(ds, dr) || 1;
    faces.push([ds / length, -dr / length]);
  }
  const splines = slope ? null : curveRuns(meridian);
  const vertexNormal = (k, own) => {
    if (k <= 0 || k >= m - 1 || !meridian[k][2]) return own;
    const a = faces[k - 1];
    const b = faces[k];
    const x = a[0] + b[0];
    const y = a[1] + b[1];
    const length = Math.hypot(x, y) || 1;
    return [x / length, y / length];
  };
  const normalAt = (i, u) => {
    const [s0] = meridian[i];
    const [s1] = meridian[i + 1];
    const s = s0 + (s1 - s0) * u;
    const sign = Math.sign(s1 - s0) || 1;
    const g = slope ? slope(s) : splines[i] ? splines[i].slope(s) : null;
    if (g !== null) {
      const length = Math.hypot(1, g);
      return [sign / length, (-sign * g) / length];
    }
    const a = vertexNormal(i, faces[i]);
    const b = vertexNormal(i + 1, faces[i]);
    const x = a[0] + (b[0] - a[0]) * u;
    const y = a[1] + (b[1] - a[1]) * u;
    const length = Math.hypot(x, y) || 1;
    return [x / length, y / length];
  };
  const pointAt = (i, u, angle) => {
    const [s0, r0] = meridian[i];
    const [s1, r1] = meridian[i + 1];
    const s = s0 + (s1 - s0) * u;
    return iso(pointOf(F, s, radius ? radius(s) : splines && splines[i] ? splines[i].radius(s) : r0 + (r1 - r0) * u, angle), P);
  };
  const buckets = [[], [], [], [], []];
  const fine = TAU / Math.max(24, Math.min(192, steps * 1.5));
  const arcPoints = (i, u, from, to) => {
    const count = Math.max(1, Math.ceil((to - from) / fine));
    return Array.from({ length: count + 1 }, (_, index) => pointAt(i, u, from + ((to - from) * index) / count));
  };
  const centreOf = (arc, reference) => {
    let mid = (arc.from + arc.to) / 2 - reference;
    mid = ((mid % TAU) + TAU) % TAU;
    return mid;
  };
  const levelOf = (i, u) => {
    const [nr, na] = normalAt(i, u);
    const groups = new Map();
    for (const arc of labelledArcs(nr, na, view, light, faces[i][0], faces[i][1])) {
      if (!groups.has(arc.tone)) groups.set(arc.tone, []);
      groups.get(arc.tone).push(arc);
    }
    for (const list of groups.values()) list.sort((x, y) => centreOf(x, light.phi) - centreOf(y, light.phi));
    return { i, u, groups };
  };
  const same = (x, y) => {
    if (x.groups.size !== y.groups.size) return false;
    for (const [tone, list] of x.groups) if ((y.groups.get(tone) ?? []).length !== list.length) return false;
    return true;
  };
  const align = (reference, arc) => {
    const out = { ...arc };
    const centre = (reference.from + reference.to) / 2;
    while ((out.from + out.to) / 2 - centre > Math.PI) {
      out.from -= TAU;
      out.to -= TAU;
    }
    while (centre - (out.from + out.to) / 2 > Math.PI) {
      out.from += TAU;
      out.to += TAU;
    }
    return out;
  };
  const strayOf = (i, a, mid, b) => {
    let worst = 0;
    for (const [tone, list] of mid.groups) {
      list.forEach((arc, index) => {
        const lo = align(arc, a.groups.get(tone)[index]);
        const hi = align(arc, b.groups.get(tone)[index]);
        for (const key of ["from", "to"]) {
          const p = pointAt(i, mid.u, arc[key]);
          const p0 = pointAt(i, a.u, lo[key]);
          const p1 = pointAt(i, b.u, hi[key]);
          worst = Math.max(worst, Math.hypot(p[0] - (p0[0] + p1[0]) / 2, p[1] - (p0[1] + p1[1]) / 2));
        }
      });
    }
    return worst;
  };
  const sheet = (tone, levels) => {
    levels[0].groups.get(tone).forEach((arc, index) => {
      const chain = [arc];
      for (let k = 1; k < levels.length; k++) chain.push(align(chain[k - 1], levels[k].groups.get(tone)[index]));
      const last = levels.length - 1;
      const points = [...arcPoints(levels[0].i, levels[0].u, chain[0].from, chain[0].to)];
      for (let k = 1; k < last; k++) points.push(pointAt(levels[k].i, levels[k].u, chain[k].to));
      points.push(...arcPoints(levels[last].i, levels[last].u, chain[last].from, chain[last].to).reverse());
      for (let k = last - 1; k >= 1; k--) points.push(pointAt(levels[k].i, levels[k].u, chain[k].from));
      buckets[tone].push(pathOf(oriented(points), true));
    });
  };
  const overlap = (x, y) => Math.min(x.to, y.to) - Math.max(x.from, y.from);
  const strip = (tone, a, b) => {
    const below = a.groups.get(tone) ?? [];
    const above = (b.groups.get(tone) ?? []).map((arc) => ({ arc, used: false }));
    const quad = (lo, hi) => {
      const points = [...arcPoints(a.i, a.u, lo.from, lo.to), ...arcPoints(b.i, b.u, hi.from, hi.to).reverse()];
      buckets[tone].push(pathOf(oriented(points), true));
    };
    for (const arc of below) {
      let best = null;
      let score = -Infinity;
      for (const entry of above) {
        if (entry.used) continue;
        const aligned = align(arc, entry.arc);
        const value = overlap(arc, aligned);
        if (value > score) (score = value), (best = entry);
      }
      if (best && score > -0.05) {
        best.used = true;
        quad(arc, align(arc, best.arc));
      } else {
        const centre = (arc.from + arc.to) / 2;
        quad(arc, { from: centre, to: centre });
      }
    }
    for (const entry of above) {
      if (entry.used) continue;
      const centre = (entry.arc.from + entry.arc.to) / 2;
      quad({ from: centre, to: centre }, entry.arc);
    }
  };
  const k = scaleOf(P);
  let run = [];
  const flush = () => {
    const tones = [...new Set(run.flatMap((level) => [...level.groups.keys()]))].sort((x, y) => x - y);
    for (const tone of tones) {
      const countOf = (level) => (level.groups.get(tone) ?? []).length;
      let start = 0;
      for (let at = 1; at <= run.length; at++) {
        if (at < run.length && countOf(run[at - 1]) === countOf(run[at])) continue;
        if (at - 1 > start && countOf(run[start])) sheet(tone, run.slice(start, at));
        if (at < run.length) strip(tone, run[at - 1], run[at]);
        start = at;
      }
    }
    run = [];
  };
  for (let i = 0; i < m - 1; i++) {
    const ds = meridian[i + 1][0] - meridian[i][0];
    if (Math.abs(ds) < 1e-9) {
      flush();
      continue;
    }
    const count = Math.max(1, rows);
    const reach = (Math.hypot(ds, meridian[i + 1][1] - meridian[i][1]) * k) / count;
    const limit = Math.max(1, Math.min(deepest, Math.ceil(Math.log2(Math.max(2, reach / fineness)))));
    const coarse = Array.from({ length: count + 1 }, (_, index) => levelOf(i, index / count));
    run.push(coarse[0]);
    const refine = (a, b, depth) => {
      const mid = levelOf(i, (a.u + b.u) / 2);
      const split = depth < limit && (!same(a, b) || !same(a, mid) || (depth < 6 && strayOf(i, a, mid, b) > error));
      if (!split) {
        run.push(b);
        return;
      }
      refine(a, mid, depth + 1);
      refine(mid, b, depth + 1);
    };
    for (let index = 1; index <= count; index++) refine(coarse[index - 1], coarse[index], 0);
  }
  flush();
  return buckets;
}

function sideOf(meridian) {
  const m = meridian.length;
  let first = 0;
  let last = m - 1;
  if (meridian[0][1] <= 1e-9) first = 1;
  if (meridian[m - 1][1] <= 1e-9) last = m - 2;
  const side = meridian.slice(first, last + 1);
  for (let index = 1; index < side.length; index++) if (side[index][0] - side[index - 1][0] <= 1e-9) return null;
  return side.length >= 3 ? side : null;
}

function surfaceOf(side, F, P, rims, { samples = 96, slope = null } = {}) {
  const V = viewOf(P);
  const aV = dot3(F.a, V);
  const facing = Math.atan2(dot3(F.v, V), dot3(F.u, V));
  const [left, right] = silhouettePoints(side, F, P, { samples, slope });
  if (left.length <= samples || right.length <= samples) return null;
  const s0 = side[0][0];
  const s1 = side[side.length - 1][0];
  const angleOf = (point) => angleToward(F, sub3(point, add3(F.o, mul3(F.a, dot3(sub3(point, F.o), F.a)))));
  const wrap = (angle) => ((angle % TAU) + TAU) % TAU;
  const arc = (s, r, from, to, through) => {
    let sweep = wrap(to - from);
    if (wrap(through - from) > sweep) sweep -= TAU;
    const count = Math.max(4, Math.ceil(Math.abs(sweep) / (TAU / 96)), Math.ceil((Math.abs(sweep) * r * scaleOf(P)) / 1.5));
    return Array.from({ length: count + 1 }, (_, index) => iso(pointOf(F, s, r, from + (sweep * index) / count), P));
  };
  const r0 = side[0][1];
  const r1 = side[side.length - 1][1];
  const bottom = -aV > 0 ? facing + Math.PI : facing;
  const top = aV > 0 ? facing + Math.PI : facing;
  const L = left.map((point) => iso(point, P));
  const R = right.map((point) => iso(point, P));
  const topArc = arc(s1, r1, angleOf(left[left.length - 1]), angleOf(right[right.length - 1]), top);
  const bottomArc = arc(s0, r0, angleOf(right[0]), angleOf(left[0]), bottom);
  const keepFirst = rims === "all" || rims === "first" || rims === "ends";
  const keepLast = rims === "all" || rims === "last" || rims === "ends";
  const fill = pathOf([...L, ...topArc, ...[...R].reverse(), ...bottomArc], true);
  const outline = [pathOf(L), pathOf(R), keepLast ? pathOf(topArc) : "", keepFirst ? pathOf(bottomArc) : ""].join("");
  const hull = hullOf([...arc(s0, r0, 0, TAU - 1e-6, Math.PI), ...arc(s1, r1, 0, TAU - 1e-6, Math.PI), ...L, ...R]);
  let gap = 0;
  for (const p of [...L, ...R]) {
    let best = Infinity;
    for (let index = 0; index < hull.length; index++) {
      const a = hull[index];
      const b = hull[(index + 1) % hull.length];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t));
    }
    gap = Math.max(gap, best);
  }
  return { fill, outline, gap };
}

const softOf = (meridian) => meridian.some((point) => Boolean(point[2]));

function lathe(meridian, F, P, { steps = stepsFor(Math.max(...meridian.map(([, r]) => r)), 32, 160, scaleOf(P)), fill = "auto", hole = null, bevel = 0, rims = "all", smooth: asked = "auto", waist = 0.5 } = {}) {
  const smooth = asked === "auto" ? softOf(meridian) : asked;
  const V = viewOf(P);
  const L = lightOf(P);
  const aV = dot3(F.a, V);
  const uV = dot3(F.u, V);
  const vV = dot3(F.v, V);
  const aL = dot3(F.a, L);
  const uL = dot3(F.u, L);
  const vL = dot3(F.v, L);
  const n = steps;
  const m = meridian.length;
  const rings = meridian.map(([s, r]) => Array.from({ length: n }, (_, j) => iso(pointOf(F, s, r, (j / n) * TAU), P)));
  const midC = [];
  const midS = [];
  for (let j = 0; j < n; j++) {
    const t = ((j + 0.5) / n) * TAU;
    midC.push(Math.cos(t));
    midS.push(Math.sin(t));
  }
  const seen = [];
  const tones = [];
  for (let i = 0; i < m - 1; i++) {
    const ds = meridian[i + 1][0] - meridian[i][0];
    const dr = meridian[i + 1][1] - meridian[i][1];
    const length = Math.hypot(ds, dr);
    const row = [];
    const toneRow = [];
    for (let j = 0; j < n; j++) {
      if (length < 1e-9) {
        row.push(false);
        toneRow.push(0);
        continue;
      }
      const facing = ds * (midC[j] * uV + midS[j] * vV) - dr * aV;
      const lit = (ds * (midC[j] * uL + midS[j] * vL) - dr * aL) / length;
      row.push(facing > 1e-6 * length);
      toneRow.push(bandOf(lit));
    }
    seen.push(row);
    tones.push(toneRow);
  }
  const buckets = [[], [], [], [], []];
  const all = [];
  const smoothed = smooth ? smoothRows(meridian, F, P, { steps, ...(smooth === true ? {} : smooth) }) : null;
  if (smoothed) smoothed.forEach((list, tone) => list.forEach((d) => (buckets[tone].push(d), all.push(d))));
  for (let i = 0; i < m - 1; i++) {
    if (smoothed && Math.abs(meridian[i + 1][0] - meridian[i][0]) > 1e-9) continue;
    const keys = seen[i].map((visible, j) => (visible ? tones[i][j] : null));
    for (const { key, run } of groupsOf(keys)) {
      const a = run.map((j) => rings[i][j]);
      const b = run.map((j) => rings[i + 1][j]).reverse();
      const d = pathOf(oriented([...a, ...b]), true);
      buckets[key].push(d);
      all.push(d);
    }
  }
  const phi = Math.atan2(vV, uV);
  const flatV = Math.hypot(uV, vV);
  const rangeOf = (i) => {
    const ds = meridian[i + 1][0] - meridian[i][0];
    const dr = meridian[i + 1][1] - meridian[i][1];
    if (Math.hypot(ds, dr) < 1e-9) return null;
    if (Math.abs(ds) < 1e-9 || flatV < 1e-9) return -dr * aV > 1e-9 ? [-1, 1] : null;
    const c = (dr * aV) / (ds * flatV);
    return ds > 0 ? [Math.max(-1, c), 1] : [-1, Math.min(1, c)];
  };
  const arcsOf = (ranges) => {
    if (ranges.some((range) => !range)) return [];
    const lo = Math.max(...ranges.map(([x]) => x));
    const hi = Math.min(...ranges.map(([, x]) => x));
    if (lo >= hi - 1e-9) return [];
    const near = Math.acos(Math.min(1, hi));
    const far = Math.acos(Math.max(-1, lo));
    if (hi >= 1 && lo <= -1) return [[phi, phi + TAU]];
    if (hi >= 1) return [[phi - far, phi + far]];
    if (lo <= -1) return [[phi + near, phi + TAU - near]];
    return [[phi + near, phi + far], [phi - far, phi - near]];
  };
  const along = (s, r, [from, to]) => {
    const count = Math.max(2, Math.ceil(((to - from) * Math.max(r, 1e-6) * scaleOf(P)) / 1.5));
    return Array.from({ length: count + 1 }, (_, j) => iso(pointOf(F, s, r, from + ((to - from) * j) / count), P));
  };
  const creases = [];
  for (let i = 1; i < m - 1; i++) {
    if (meridian[i][2] || meridian[i][1] <= 1e-9) continue;
    for (const arc of arcsOf([rangeOf(i - 1), rangeOf(i)])) creases.push(pathOf(along(meridian[i][0], meridian[i][1], arc)));
  }
  let bevelPath = "";
  if (bevel > 0 && m > 2) {
    const ends = [];
    if (meridian[0][1] <= 1e-9) ends.push([0, 1, 1]);
    if (meridian[m - 1][1] <= 1e-9) ends.push([m - 2, m - 2, m - 3]);
    for (const [cap, rim, side] of ends) {
      const [s, r] = meridian[rim];
      for (const arc of arcsOf([rangeOf(cap), rangeOf(side)])) {
        const inset = along(s, Math.max(0, r - bevel), arc);
        const edge = along(s, r, arc);
        bevelPath += pathOf([edge[0], ...inset.slice(1, -1), edge[edge.length - 1]]);
      }
    }
  }
  const { fill: fillPath, outline } = outlineOf(meridian, F, P, { steps: n, fill, hole, rims, smooth, waist, all });
  return {
    fill: fillPath,
    outline,
    crease: creases.join(""),
    top: buckets[4].join(""),
    shades: buckets.slice(0, 4).map((list) => list.join("")),
    bevel: bevelPath || undefined,
    seamless: Boolean(smoothed),
  };
}

function shapeOf(meridian, P, smooth) {
  if (smooth && smooth.radius) {
    const segments = meridian.slice(0, -1).map(([s0], index) => (Math.abs(meridian[index + 1][0] - s0) > 1e-9 ? { radius: smooth.radius, slope: smooth.slope } : null));
    return curved(meridian, P, segments);
  }
  const curves = smooth && !smooth.slope ? curveRuns(meridian) : null;
  return curves && curves.some(Boolean) ? curved(meridian, P, curves) : meridian;
}

function outlineOf(meridian, F, P, { steps = stepsFor(Math.max(...meridian.map(([, r]) => r)), 32, 160, scaleOf(P)), fill = "auto", hole = null, rims = "all", smooth: asked = "auto", waist = 0.5, all = null } = {}) {
  const smooth = asked === "auto" ? softOf(meridian) : asked;
  const n = steps;
  let fillPath;
  let outline;
  const shape = shapeOf(meridian, P, smooth);
  const side = fill === "auto" || fill === "surface" ? sideOf(shape) : null;
  const surface = side && !hole ? surfaceOf(side, F, P, rims, { slope: smooth && smooth.slope ? smooth.slope : null }) : null;
  if (surface && (fill === "surface" || surface.gap > waist)) {
    fillPath = surface.fill;
    outline = surface.outline;
  } else if (fill === "hull" || fill === "auto" || fill === "surface") {
    const most = Math.max(...shape.map(([, r]) => r));
    const around = Math.min(320, Math.max(n, Math.ceil((TAU * most * scaleOf(P)) / 1.5)));
    const tagged = [];
    shape.forEach(([s, r], index) => {
      for (let j = 0; j < around; j++) tagged.push({ p: iso(pointOf(F, s, r, (j / around) * TAU), P), ring: index });
    });
    const hull = hullTagged(tagged);
    const holePath = hole ? pathOf(Array.from({ length: around }, (_, j) => iso(pointOf(F, hole[0], hole[1], (j / around) * TAU), P)), true) : "";
    fillPath = pathOf(hull.map(({ p }) => p), true) + holePath;
    if (rims === "all") {
      outline = pathOf(hull.map(({ p }) => p), true) + holePath;
    } else {
      const keepFirst = rims === "first" || rims === "ends";
      const keepLast = rims === "last" || rims === "ends";
      const edges = hull.map((a, index) => {
        const b = hull[(index + 1) % hull.length];
        const same = a.ring === b.ring;
        const keep = !same || (a.ring !== 0 && a.ring !== shape.length - 1) || (keepFirst && a.ring === 0) || (keepLast && a.ring === shape.length - 1);
        return [a.p, b.p, keep];
      });
      outline = chains(edges).map((points) => pathOf(points)).join("") + holePath;
    }
  } else {
    fillPath = all ? all.join("") : (({ shades, top }) => [...shades, top].join(""))(lathe(meridian, F, P, { steps: n, fill: "auto", hole, rims, smooth, waist }));
    outline = "";
  }
  return { fill: fillPath, outline };
}

const signedArea = (points) => points.reduce((sum, [x, y], index) => {
  const [nx, ny] = points[(index + 1) % points.length];
  return sum + x * ny - nx * y;
}, 0);

const oriented = (points) => (signedArea(points) < 0 ? [...points].reverse() : points);

const saddleStart = (R, a, angle) => Math.sqrt(Math.max(0, R * R - a * a * Math.cos(angle) ** 2));

function saddleOf(F, a, start, s1, P, { steps = stepsFor(a, 24) } = {}) {
  const V = viewOf(P);
  const L = lightOf(P);
  const n = steps;
  const angle = (j) => (j / n) * TAU;
  const from = typeof start === "function" ? start : (t) => saddleStart(start, a, t);
  const low = Array.from({ length: n }, (_, j) => iso(pointOf(F, from(angle(j)), a, angle(j)), P));
  const high = Array.from({ length: n }, (_, j) => iso(pointOf(F, s1, a, angle(j)), P));
  const seen = [];
  const tones = [];
  for (let j = 0; j < n; j++) {
    const normal = radialOf(F, angle(j + 0.5));
    seen.push(dot3(normal, V) > 1e-6);
    tones.push(bandOf(dot3(normal, L)));
  }
  const buckets = [[], [], [], [], []];
  const fills = [];
  const keys = seen.map((visible, j) => (visible ? tones[j] : null));
  for (const { key, run } of groupsOf(keys)) {
    const d = pathOf(oriented([...run.map((j) => low[j]), ...run.map((j) => high[j]).reverse()]), true);
    buckets[key].push(d);
    fills.push(d);
  }
  const capSeen = dot3(F.a, V) > 1e-6;
  if (capSeen) {
    const d = pathOf(oriented(high), true);
    buckets[bandOf(dot3(F.a, L))].push(d);
    fills.push(d);
  }
  const front = runsOf(seen);
  const back = runsOf(seen.map((visible) => !visible));
  const edges = [];
  for (const run of front) {
    edges.push(pathOf(run.map((j) => low[j])));
    edges.push(pathOf([low[run[0]], high[run[0]]]), pathOf([low[run[run.length - 1]], high[run[run.length - 1]]]));
  }
  for (const run of capSeen ? back : front) edges.push(pathOf(run.map((j) => high[j])));
  return {
    fill: fills.join(""),
    outline: edges.join(""),
    crease: capSeen ? front.map((run) => pathOf(run.map((j) => high[j]))).join("") : "",
    top: buckets[4].join(""),
    shades: buckets.slice(0, 4).map((list) => list.join("")),
    seamless: true,
  };
}

function prismOf(F, polygon, s0, s1, P) {
  const V = viewOf(P);
  const L = lightOf(P);
  const ring = oriented(polygon.map(([x, y]) => [x, y]));
  const n = ring.length;
  const at = (s, [x, y]) => [F.o[0] + F.a[0] * s + F.u[0] * x + F.v[0] * y, F.o[1] + F.a[1] * s + F.u[1] * x + F.v[1] * y, F.o[2] + F.a[2] * s + F.u[2] * x + F.v[2] * y];
  const low = ring.map((point) => iso(at(s0, point), P));
  const high = ring.map((point) => iso(at(s1, point), P));
  const buckets = [[], [], [], [], []];
  const seen = [];
  for (let j = 0; j < n; j++) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[(j + 1) % n];
    const normal = unit3(add3(mul3(F.u, y1 - y0), mul3(F.v, -(x1 - x0))));
    const visible = dot3(normal, V) > 1e-6;
    seen.push(visible);
    if (visible) buckets[bandOf(dot3(normal, L))].push(pathOf([low[j], low[(j + 1) % n], high[(j + 1) % n], high[j]], true));
  }
  const ends = [[s0, low, mul3(F.a, -1)], [s1, high, F.a]];
  const capSeen = ends.map(([, , normal]) => dot3(normal, V) > 1e-6);
  ends.forEach(([, points, normal], index) => capSeen[index] && buckets[bandOf(dot3(normal, L))].push(pathOf(points, true)));
  const hull = hullOf([...low, ...high]);
  const creases = [];
  for (let j = 0; j < n; j++) {
    const prev = (j - 1 + n) % n;
    const a = [ring[j][0] - ring[prev][0], ring[j][1] - ring[prev][1]];
    const b = [ring[(j + 1) % n][0] - ring[j][0], ring[(j + 1) % n][1] - ring[j][1]];
    const sharp = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]) || 1) < Math.cos(0.35);
    if (sharp && seen[j] && seen[prev]) creases.push(pathOf([low[j], high[j]]));
    ends.forEach(([, points], index) => capSeen[index] && seen[j] && creases.push(pathOf([points[j], points[(j + 1) % n]])));
  }
  return { fill: pathOf(hull, true), outline: pathOf(hull, true), crease: creases.join(""), top: buckets[4].join(""), shades: buckets.slice(0, 4).map((list) => list.join("")) };
}

function stadium(r0, r1, offset, steps = 32) {
  const circle = (cx, r) => Array.from({ length: steps }, (_, index) => [cx + r * Math.cos((index / steps) * TAU), r * Math.sin((index / steps) * TAU)]);
  return hullOf([...circle(0, r0), ...circle(offset, r1)]);
}

function sphereOf(centre, r, P, { steps = 48 } = {}) {
  const V = viewOf(P);
  const L = lightOf(P);
  const F = frameAlong(centre, V);
  const flat = (p) => iso(p, P);
  const rim = Array.from({ length: steps }, (_, index) => pointOf(F, 0, r, (index / steps) * TAU));
  const outline = pathOf(rim.map(flat), true);
  const capOf = (threshold) => {
    const points = rim.filter((p) => dot3(sub3(p, centre), L) / r >= threshold).map(flat);
    const c = dot3(L, V);
    const LF = frameAlong(add3(centre, mul3(L, r * threshold)), L);
    const radius = r * Math.sqrt(Math.max(0, 1 - threshold * threshold));
    for (let index = 0; index < steps; index++) {
      const p = pointOf(LF, 0, radius, (index / steps) * TAU);
      if (dot3(sub3(p, centre), V) >= -1e-9) points.push(flat(p));
    }
    if (c > threshold) points.push(flat(add3(centre, mul3(V, r))));
    return points.length > 2 ? pathOf(hullOf(points), true) : "";
  };
  const shades = [outline, capOf(BANDS[1]), capOf(BANDS[2]), capOf(BANDS[3])];
  return { fill: outline, outline, crease: "", top: "", shades, seamless: true };
}

const disc = (s0, s1, r, F, P, options = {}) =>
  lathe(
    [
      [s0, 0],
      [s0, r],
      [s1, r],
      [s1, 0],
    ],
    F,
    P,
    { steps: stepsFor(r, 32, 160, scaleOf(P)), ...options },
  );

const ringBand = (s0, s1, rIn, rOut, F, P, options = {}) =>
  lathe(
    [
      [s0, rIn],
      [s0, rOut],
      [s1, rOut],
      [s1, rIn],
    ],
    F,
    P,
    { steps: stepsFor(rOut, 32, 160, scaleOf(P)), hole: null, ...options },
  );

function solidOf(profile, F, P, options = {}) {
  const first = profile[0];
  const last = profile[profile.length - 1];
  const meridian = [[first[0], 0], ...profile, [last[0], 0]];
  const most = Math.max(...profile.map(([, r]) => r));
  return lathe(meridian, F, P, { steps: stepsFor(most, 32, 160, scaleOf(P)), ...options });
}

function bandOfProfile(profile, F, P, options = {}) {
  const most = Math.max(...profile.map(([, r]) => r));
  return lathe(profile, F, P, { steps: stepsFor(most, 32, 160, scaleOf(P)), ...options });
}

function silhouettePoints(profile, F, P, { samples = 72, slope: given = null, radius = null } = {}) {
  const V = viewOf(P);
  const aV = dot3(F.a, V);
  const uV = dot3(F.u, V);
  const vV = dot3(F.v, V);
  const facing = Math.atan2(vV, uV);
  const flat = Math.hypot(uV, vV) || 1e-9;
  const s0 = profile[0][0];
  const s1 = profile[profile.length - 1][0];
  const radiusAt = radius ?? ((s) => {
    let index = 1;
    while (index < profile.length - 1 && profile[index][0] < s) index++;
    const [sa, ra] = profile[index - 1];
    const [sb, rb] = profile[index];
    return ra + ((rb - ra) * (s - sa)) / (sb - sa || 1);
  });
  const side = (sign) => {
    const points = [];
    for (let step = 0; step <= samples; step++) {
      const s = s0 + ((s1 - s0) * step) / samples;
      const h = (s1 - s0) / samples / 2 || 0.01;
      const slope = given ? given(s) : (radiusAt(Math.min(s1, s + h)) - radiusAt(Math.max(s0, s - h))) / (Math.min(s1, s + h) - Math.max(s0, s - h) || 1);
      const c = (slope * aV) / flat;
      if (Math.abs(c) > 1) continue;
      points.push(pointOf(F, s, radiusAt(s), facing + sign * Math.acos(c)));
    }
    return points;
  };
  return [side(1), side(-1)];
}

const silhouetteOf = (profile, F, P, options = {}) =>
  silhouettePoints(profile, F, P, options)
    .map((points) => pathOf(points.map((point) => iso(point, P))))
    .join("");

function profileCurve(profile, { slope = null, radius = null } = {}) {
  for (let index = 1; index < profile.length; index++) if (profile[index][0] - profile[index - 1][0] <= 1e-9) throw new Error(`profileCurve: s must rise along the profile (point ${index} at s = ${profile[index][0]})`);
  const segments = curveRuns(profile);
  const s0 = profile[0][0];
  const s1 = profile[profile.length - 1][0];
  const find = (s) => {
    let lo = 0;
    let hi = profile.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (profile[mid][0] <= s) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const linear = (index, s) => {
    const [sa, ra] = profile[index];
    const [sb, rb] = profile[index + 1];
    return [ra + ((rb - ra) * (s - sa)) / (sb - sa), (rb - ra) / (sb - sa)];
  };
  const radiusAt = radius ?? ((s) => {
    const at = Math.max(s0, Math.min(s1, s));
    const index = find(at);
    return segments[index] ? segments[index].radius(at) : linear(index, at)[0];
  });
  const slopeAt = slope ?? ((s) => {
    const at = Math.max(s0, Math.min(s1, s));
    const index = find(at);
    return segments[index] ? segments[index].slope(at) : linear(index, at)[1];
  });
  return { s0, s1, radius: radiusAt, slope: slopeAt, analytic: Boolean(slope && radius) };
}

function bandsOf(profile, cuts, F, P, { slope = null, radius = null, steps, rows = 6, rims = "none", fill = "auto", samples = 72 } = {}) {
  const curve = profileCurve(profile, { slope, radius });
  const { s0, s1 } = curve;
  const stops = [s0, ...[...new Set(cuts)].filter((s) => s > s0 + 1e-6 && s < s1 - 1e-6).sort((a, b) => a - b), s1];
  const most = Math.max(...profile.map(([, r]) => r), ...stops.map((s) => curve.radius(s)));
  const n = steps ?? stepsFor(most, 32, 160, scaleOf(P));
  const knot = (s, soft) => (soft ? [s, curve.radius(s), 1] : [s, curve.radius(s)]);
  const meridianOf = (a, b) => [knot(a), ...profile.filter(([s]) => s > a + 1e-9 && s < b - 1e-9).map(([s, , soft]) => knot(s, soft)), knot(b)];
  const shading = { slope: curve.slope, radius: curve.radius, rows };
  const bands = stops.slice(0, -1).map((a, index) => {
    const b = stops[index + 1];
    const meridian = meridianOf(a, b);
    const paths = lathe(meridian, F, P, { steps: n, rims, fill, smooth: shading });
    const seam = index < stops.length - 2 ? arcOf(F, b, curve.radius(b), P, { slope: curve.slope(b) }) : "";
    return { s0: a, s1: b, profile: meridian, paths: { ...paths, outline: "" }, outline: paths.outline, seam };
  });
  const sidesOf = (from = s0, to = s1, { ends = false, count = samples } = {}) => {
    const span = [Math.max(s0, from), Math.min(s1, to)];
    const dense = Array.from({ length: count + 1 }, (_, index) => knot(span[0] + ((span[1] - span[0]) * index) / count, true));
    const points = silhouettePoints(dense, F, P, { samples: count, slope: curve.slope, radius: curve.radius });
    const rim = (s) => arcOf(F, s, curve.radius(s), P, { slope: curve.slope(s) });
    const rimsAt = ends === true ? span : ends === "first" ? [span[0]] : ends === "last" ? [span[1]] : [];
    return { d: points.map((list) => pathOf(list.map((point) => iso(point, P)))).join("") + rimsAt.map(rim).join(""), points };
  };
  return { bands, sidesOf, radius: curve.radius, slope: curve.slope, steps: n, s0, s1 };
}

function arcOf(F, s, r, P, { slope = 0, steps = 0, least = 0.02, inward = false, from = 0, to = TAU, trim = 0.3 } = {}) {
  const V = viewOf(P);
  const aV = dot3(F.a, V);
  const uV = dot3(F.u, V);
  const vV = dot3(F.v, V);
  const flat = Math.hypot(uV, vV);
  const phi = Math.atan2(vV, uV);
  const norm = Math.hypot(1, slope);
  const full = Math.abs(to - from - TAU) < 1e-9;
  let visible;
  if (flat < 1e-9) visible = (inward ? slope * aV / norm > least : -slope * aV / norm > least) ? [[phi, phi + TAU]] : [];
  else if (inward) {
    const c = (slope * aV - least * norm) / flat;
    visible = c <= -1 ? [] : c >= 1 ? [[phi, phi + TAU]] : [[phi + Math.acos(c), phi + TAU - Math.acos(c)]];
  } else {
    const c = (least * norm + slope * aV) / flat;
    visible = c >= 1 ? [] : c <= -1 ? [[phi, phi + TAU]] : [[phi - Math.acos(c), phi + Math.acos(c)]];
  }
  const at = (t) => iso(pointOf(F, s, r, t), P);
  const speed = (t) => {
    const a = at(t - 1e-3);
    const b = at(t + 1e-3);
    return Math.hypot(b[0] - a[0], b[1] - a[1]) / 2e-3;
  };
  const count = (span) => Math.max(2, Math.ceil(((steps || stepsFor(r, 24, 112)) * span) / TAU), Math.ceil((span * r * scaleOf(P)) / 1.5));
  const out = [];
  for (const [a, b] of visible) {
    if (b - a >= TAU - 1e-9 && full) {
      const n = count(TAU);
      out.push(pathOf(Array.from({ length: n }, (_, j) => at(from + (j / n) * TAU)), true));
      continue;
    }
    const pieces = full ? [[a, b, true, true]] : [];
    if (!full)
      for (let turn = -2; turn <= 2; turn++) {
        const lo = Math.max(a + turn * TAU, from);
        const hi = Math.min(b + turn * TAU, to);
        if (hi - lo > 1e-6) pieces.push([lo, hi, lo > from + 1e-9, hi < to - 1e-9]);
      }
    for (const [lo, hi, limb0, limb1] of pieces) {
      const span = hi - lo;
      const cut0 = limb0 && trim > 0 ? Math.min(span * 0.25, trim / (speed(lo) || 1)) : 0;
      const cut1 = limb1 && trim > 0 ? Math.min(span * 0.25, trim / (speed(hi) || 1)) : 0;
      const t0 = lo + cut0;
      const t1 = hi - cut1;
      const n = count(t1 - t0);
      out.push(pathOf(Array.from({ length: n + 1 }, (_, j) => at(t0 + ((t1 - t0) * j) / n))));
    }
  }
  return out.join("");
}

function circleOf(F, s, r, P, steps = 0) {
  const count = steps || stepsFor(r, 24, 112);
  return pathOf(
    Array.from({ length: count }, (_, j) => iso(pointOf(F, s, r, (j / count) * TAU), P)),
    true,
  );
}

function spokesOf(F, s, r0, r1, count, P, { phase = 0, sweep = 0, from = 0, to = TAU } = {}) {
  const lines = [];
  for (let index = 0; index < count; index++) {
    const t = phase + from + (index / count) * (to - from);
    lines.push(pathOf([iso(pointOf(F, s, r0, t), P), iso(pointOf(F, s, r1, t + sweep), P)]));
  }
  return lines.join("");
}

const fadeOf = (value, [lo, hi]) => {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo || 1e-9)));
  return t * t * (3 - 2 * t);
};

function ribsOf(F, s0, s1, r, count, P, { phase = 0, twist = 0, least = 0.12, r1 = r, fade = null, seams = false } = {}) {
  const V = viewOf(P);
  const lines = [];
  const slope = (r1 - r) / (s1 - s0 || 1);
  for (let index = 0; index < count; index++) {
    const t = phase + (index / count) * TAU;
    const radial = radialOf(F, t + twist / 2);
    const normal = unit3([radial[0] - slope * F.a[0], radial[1] - slope * F.a[1], radial[2] - slope * F.a[2]]);
    const facing = dot3(normal, V);
    const d = pathOf([iso(pointOf(F, s0, r, t), P), iso(pointOf(F, s1, r1, t + twist), P)]);
    if (fade) {
      const alpha = fadeOf(facing, fade);
      if (alpha > 0.02) lines.push({ d, alpha });
      continue;
    }
    if (facing < least) continue;
    lines.push(d);
  }
  const ends = seams ? [seams === "last" ? "" : arcOf(F, s0, r, P, { slope }), seams === "first" ? "" : arcOf(F, s1, r1, P, { slope })].filter(Boolean) : [];
  if (fade) return [...lines, ...ends.map((d) => ({ d, alpha: 1 }))];
  return [...lines, ...ends].join("");
}

function rodOut(F, from, to, r, P, { stroke = 0, ...options } = {}) {
  const pad = 0.35 / scaleOf(P);
  const ring = (s) => Array.from({ length: 48 }, (_, index) => iso(pointOf(F, s, r + pad, (index / 48) * TAU), P));
  return {
    paths: disc(from - stroke, to, r, F, P, options),
    clip: pathOf(hullOf([...ring(from), ...ring(to + stroke)]), true),
    from,
    to,
    stroke,
    reach: to + stroke,
  };
}

function dotsOf(F, s, r, count, P, { phase = 0, slope = 0, least = 0.08, all = false, fade = null } = {}) {
  const V = viewOf(P);
  const out = [];
  for (let index = 0; index < count; index++) {
    const t = phase + (index / count) * TAU;
    let alpha = 1;
    if (!all) {
      const radial = radialOf(F, t);
      const normal = unit3([radial[0] - slope * F.a[0], radial[1] - slope * F.a[1], radial[2] - slope * F.a[2]]);
      const facing = dot3(normal, V);
      if (fade) alpha = fadeOf(facing, fade);
      else if (facing < least) continue;
      if (alpha <= 0.02) continue;
    }
    const [x, y] = iso(pointOf(F, s, r, t), P);
    out.push(alpha < 1 ? [x, y, alpha] : [x, y]);
  }
  return out;
}

function facingOf(F, angle, P, slope = 0) {
  const radial = radialOf(F, angle);
  return dot3(unit3([radial[0] - slope * F.a[0], radial[1] - slope * F.a[1], radial[2] - slope * F.a[2]]), viewOf(P));
}

function fillet(points, radius, perArc = 7, { P = null, tube = 0, margin = 1.3 } = {}) {
  if (points.length < 3) return points.map((p) => [...p]);
  const V = P && tube ? viewOf(P) : null;
  const out = [[...points[0]]];
  for (let index = 1; index < points.length - 1; index++) {
    const prev = points[index - 1];
    const here = points[index];
    const next = points[index + 1];
    const into = unit3(sub3(here, prev));
    const outOf = unit3(sub3(next, here));
    const cosTurn = Math.max(-1, Math.min(1, dot3(into, outOf)));
    const turn = Math.acos(cosTurn);
    if (turn < 1e-3) {
      out.push([...here]);
      continue;
    }
    const room = Math.min(len3(sub3(here, prev)), len3(sub3(next, here))) * 0.48;
    const facing = V ? Math.abs(dot3(unit3(cross3(into, outOf)), V)) : 1;
    const bend = V ? Math.max(radius, (margin * tube) / (0.7 * Math.max(0.05, facing) ** 2)) : radius;
    const cut = Math.min(bend * Math.tan(turn / 2), room);
    const a = sub3(here, mul3(into, cut));
    const b = add3(here, mul3(outOf, cut));
    const count = Math.max(2, Math.ceil((perArc * turn) / (Math.PI / 2)));
    for (let step = 0; step <= count; step++) {
      const t = step / count;
      const p0 = lerp3(a, here, t);
      const p1 = lerp3(here, b, t);
      out.push(lerp3(p0, p1, t));
    }
  }
  out.push([...points[points.length - 1]]);
  return out;
}

function resample(points, spacing) {
  const lengths = [0];
  for (let index = 1; index < points.length; index++) lengths.push(lengths[index - 1] + len3(sub3(points[index], points[index - 1])));
  const total = lengths[lengths.length - 1];
  const count = Math.max(1, Math.round(total / spacing));
  const out = [];
  let segment = 1;
  for (let step = 0; step <= count; step++) {
    const at = (total * step) / count;
    while (segment < points.length - 1 && lengths[segment] < at) segment++;
    const a = points[segment - 1];
    const b = points[segment];
    const span = lengths[segment] - lengths[segment - 1] || 1;
    out.push(lerp3(a, b, Math.min(1, Math.max(0, (at - lengths[segment - 1]) / span))));
  }
  return out;
}

function pathLength(points) {
  let total = 0;
  for (let index = 1; index < points.length; index++) total += len3(sub3(points[index], points[index - 1]));
  return total;
}

function cut(points, from, to) {
  const out = [];
  let walked = 0;
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    const length = len3(sub3(b, a));
    const start = walked;
    const end = walked + length;
    if (end >= from && start <= to) {
      const t0 = Math.max(0, (from - start) / (length || 1));
      const t1 = Math.min(1, (to - start) / (length || 1));
      if (!out.length) out.push(lerp3(a, b, t0));
      out.push(lerp3(a, b, t1));
    }
    walked = end;
  }
  return out;
}

const pointAlong = (points, at) => {
  const piece = cut(points, at, at + 0.01);
  return piece[0] ?? points[points.length - 1];
};

function tangentAlong(points, at) {
  const total = pathLength(points);
  const a = pointAlong(points, Math.max(0, at - 0.6));
  const b = pointAlong(points, Math.min(total, at + 0.6));
  return unit3(sub3(b, a));
}

function spiral(F, s, r0, r1, a0, a1, steps = 28) {
  const out = [];
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    out.push(pointOf(F, s, r0 + (r1 - r0) * t, a0 + (a1 - a0) * t));
  }
  return out;
}

function arcPoints(F, s, r, a0, a1, steps = 24) {
  return Array.from({ length: steps + 1 }, (_, index) => pointOf(F, s, r, a0 + ((a1 - a0) * index) / steps));
}

return { dot3, add3, sub3, mul3, len3, unit3, cross3, lerp3, viewOf, lightOf, scaleOf, bandOf, toneOf, frameAlong, frameOf, pointOf, radialOf, tangentOf, angleToward, hullOf, runsOf, stepsFor, curveRuns, softOf, lathe, outlineOf, saddleStart, saddleOf, prismOf, stadium, sphereOf, disc, ringBand, solidOf, bandOfProfile, silhouettePoints, silhouetteOf, profileCurve, bandsOf, arcOf, circleOf, spokesOf, fadeOf, ribsOf, rodOut, dotsOf, facingOf, fillet, resample, pathLength, cut, pointAlong, tangentAlong, spiral, arcPoints };
})();
const L = (() => {
// Modelo y dibujo en vivo del telurio. Lo usan figura/build.mjs (primer cuadro, sin JS)
// y js/tierra.js (empaquetado por el build). Todo número visible sale de aquí.



const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// --- Verdad astronómica y tren de engranajes ------------------------------------------
// t = días solares desde el equinoccio de marzo de 2026 (20 mar, 14:46 UTC).
const EPOCH = Date.UTC(2026, 2, 20, 14, 46);
const SIDEREAL = 1.0027379093; // vueltas del globo respecto a las estrellas por día solar
const TILT = 23.44;
const TEETH = {
  d: 40, idler: 20, day: 40, barrel: 60,          // nivel 1: día 1:1 por rueda loca, barrilete
  d2: 11, e1: 51, e2: 11, moon: 65,               // niveles 2–3: Luna sidérea
  moon2: 12, h1: 55, h2: 12, sun: 35,             // niveles 4–5: año
};
const MOON_RATIO = (TEETH.d2 / TEETH.e1) * (TEETH.e2 / TEETH.moon);
const SUN_RATIO = MOON_RATIO * (TEETH.moon2 / TEETH.h1) * (TEETH.h2 / TEETH.sun);
const MOON_DAYS = 1 / (MOON_RATIO * SIDEREAL); // 27,3217 d (real 27,32166)
const YEAR_DAYS = 1 / (SUN_RATIO * SIDEREAL);  // 365,2393 d (real 365,2422)
const MOON_LEAD = 19.2 / 360; // luna nueva el 19 mar 2026 01:23 UTC: 1,56 d antes del equinoccio
const G0 = 41.5;              // 14:46 UTC: Greenwich 41,5° al este del Sol

function machine(t) {
  const drive = t * SIDEREAL;                  // vueltas del árbol motor = vueltas del globo
  return { drive, moon: drive * MOON_RATIO + MOON_LEAD, sun: drive * SUN_RATIO };
}

// --- Marco diestro para el cielo: el kit usa y invertida -------------------------------
const flip = ([x, y, z]) => [x, -y, z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
const rot90 = ([x, y]) => [-y, x, 0];

const LAYOUT = {
  pivot: 92, globeR: 60, stem: 12, ringR: 68, ringW: 4.4, moonR: 108, moonSize: 9,
  moonArmZ: 71, sunR: 150, sunArmZ: 28, lampR: 9,
};

function sky(P) {
  const { sinA, cosA } = k.cameraOf(P);
  const right = [sinA, cosA, 0];
  const n = unit(add(mul([0, 0, 1], Math.cos(TILT * DEG)), mul(right, Math.sin(TILT * DEG))));
  const b1 = [cosA, -sinA, 0];             // equinoccio de marzo: el Sol mira al lector
  const b2 = cross(n, b1);
  const v = flip(G.viewOf(P));
  const L = LAYOUT;
  const pivot = [0, 0, L.pivot];
  const centre = add(pivot, mul(n, L.globeR + L.stem));
  const e1 = unit(cross(v, [0, 0, 1]));
  const e2 = cross(v, e1);
  return { P, n, b1, b2, ecl: rot90(b1), v, right, pivot, centre, e1, e2, scale: G.scaleOf(P) };
}

const sunDir = (S, sunTurns) => {
  const a = sunTurns * TAU;
  return add(mul(S.b1, Math.cos(a)), mul(S.ecl, Math.sin(a)));
};

function clock(t, S) {
  const m = machine(t);
  const s = sunDir(S, m.sun);
  const psi = Math.atan2(dot(s, S.b2), dot(s, S.b1)) / DEG;
  const phi = ((m.drive * 360 + G0 - psi) % 360 + 360) % 360;
  const elong = ((m.moon - m.sun) % 1 + 1) % 1;
  return { ...m, s, hours: (12 + phi / 15) % 24, elong, lit: (1 - Math.cos(elong * TAU)) / 2 };
}

// --- Recorte al hemisferio visible ------------------------------------------------------
// Anillo cerrado de vectores unitarios, antihorario visto desde fuera alrededor de su interior.
function frontRuns(ring, v, closed) {
  const count = ring.length;
  const d = ring.map((p) => dot(p, v));
  const visible = d.map((x) => x > 0);
  if (visible.every(Boolean)) return { all: true };
  if (!visible.some(Boolean)) return { none: true };
  const cut = (i, j) => unit(add(ring[i], mul(add(ring[j], mul(ring[i], -1)), d[i] / (d[i] - d[j]))));
  const runs = [];
  const start = closed ? visible.findIndex((x, i) => x && !visible[(i - 1 + count) % count]) : 0;
  let run = null;
  for (let step = 0; step < count; step++) {
    const i = (start + step) % count;
    if (!visible[i]) continue;
    if (!run) {
      run = [];
      if (closed || i > 0) {
        const prev = (i - 1 + count) % count;
        if (!visible[prev]) run.push(cut(prev, i));
      }
    }
    run.push(ring[i]);
    if (!closed && i === count - 1) { runs.push(run); run = null; continue; }
    const next = (i + 1) % count;
    if (!visible[next]) { run.push(cut(i, next)); runs.push(run); run = null; }
  }
  if (run) runs.push(run);
  return { runs };
}

function limbAngle(p, S) {
  return Math.atan2(dot(p, S.e2), dot(p, S.e1));
}

function stitch(runs, S) {
  const items = runs.map((pts) => ({ pts, inA: limbAngle(pts[0], S), outA: limbAngle(pts[pts.length - 1], S) }));
  const used = new Set();
  const polys = [];
  for (const first of items) {
    if (used.has(first)) continue;
    const poly = [];
    let item = first;
    for (let guard = 0; guard < items.length + 1; guard++) {
      used.add(item);
      poly.push(...item.pts);
      let best = null, gap = Infinity;
      for (const other of items) {
        const delta = ((other.inA - item.outA) % TAU + TAU) % TAU;
        if (delta < gap && (other === first || !used.has(other))) { gap = delta; best = other; }
      }
      const steps = Math.ceil(gap / (4 * DEG));
      for (let j = 1; j < steps; j++) {
        const a = item.outA + (gap * j) / steps;
        poly.push(add(mul(S.e1, Math.cos(a)), mul(S.e2, Math.sin(a))));
      }
      if (!best || best === first) break;
      item = best;
    }
    polys.push(poly);
  }
  return polys;
}

const screenOf = (S, centre, r) => (p) => k.iso(flip(add(centre, mul(p, r))), S.P);
const pathFrom = (pts, closed) => k.pathOf(pts, closed);

function areaOnFront(ring, S, centre, r, insideFront) {
  const out = frontRuns(ring, S.v, true);
  const toScreen = screenOf(S, centre, r);
  if (out.all) return pathFrom(ring.map(toScreen), true);
  if (out.none) {
    if (!insideFront) return "";
    const disc = Array.from({ length: 90 }, (_, i) => add(mul(S.e1, Math.cos((i / 90) * TAU)), mul(S.e2, Math.sin((i / 90) * TAU))));
    return pathFrom(disc.map(toScreen), true);
  }
  return stitch(out.runs, S).map((poly) => pathFrom(poly.map(toScreen), true)).join("");
}

function linesOnFront(line, S, centre, r, closed = false) {
  const out = frontRuns(line, S.v, closed);
  const toScreen = screenOf(S, centre, r);
  if (out.all) return pathFrom(line.map(toScreen), closed);
  if (out.none) return "";
  return out.runs.map((run) => pathFrom(run.map(toScreen), false)).join("");
}

// Casquete {p · axis > c} como anillo antihorario visto desde fuera.
function capRing(axis, c, count = 120) {
  const helper = Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const e1 = unit(cross(helper, axis));
  const e2 = cross(axis, e1);
  const rho = Math.sqrt(Math.max(0, 1 - c * c));
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TAU;
    return add(mul(axis, c), add(mul(e1, rho * Math.cos(a)), mul(e2, rho * Math.sin(a))));
  });
}

function capOnFront(axis, c, S, centre, r) {
  return areaOnFront(capRing(axis, c), S, centre, r, dot(axis, S.v) > c);
}

// --- Continentes (longitud, latitud), simplificados a mano ------------------------------
const LAND = [
  // Norteamérica
  [[-167,66],[-160,60],[-151,60],[-140,59],[-134,55],[-130,54],[-127,50],[-124,47],[-124,41],[-121,36],[-117,33],[-114,30],[-112,25],[-109,23],[-110,28],[-106,24],[-105,20],[-101,17],[-97,16],[-94,18],[-91,19],[-90,22],[-87,21],[-88,17],[-86,15],[-83,15],[-83,10],[-80,8],[-77,8],[-77,6],[-83,8],[-87,12],[-92,15],[-97,19],[-97,23],[-97,27],[-94,29],[-89,29],[-86,30],[-83,29],[-81,25],[-80,26],[-81,32],[-78,34],[-76,36],[-75,40],[-71,42],[-69,45],[-65,44],[-61,47],[-59,51],[-63,50],[-67,48],[-72,47],[-67,52],[-59,54],[-61,59],[-65,58],[-70,60],[-77,62],[-80,59],[-78,55],[-80,53],[-83,55],[-88,56],[-93,58],[-95,62],[-90,66],[-98,67],[-104,69],[-113,68],[-122,69],[-133,69],[-141,70],[-152,71],[-160,71]],
  // Sudamérica
  [[-81,9],[-78,9],[-75,11],[-71,12],[-70,10],[-65,10],[-61,10],[-59,8],[-59,6],[-55,5],[-52,4],[-49,0],[-46,-1],[-43,-3],[-38,-4],[-34,-7],[-36,-12],[-39,-16],[-39,-20],[-41,-23],[-47,-25],[-49,-28],[-52,-33],[-54,-35],[-58,-36],[-62,-39],[-64,-43],[-66,-45],[-66,-49],[-70,-52],[-72,-53],[-75,-50],[-74,-47],[-74,-43],[-73,-38],[-72,-33],[-71,-28],[-70,-23],[-71,-18],[-76,-14],[-78,-9],[-81,-5],[-80,-1],[-78,2],[-77,5]],
  // Groenlandia, islas árticas y Caribe
  [[-73,79],[-67,82],[-48,83],[-28,82],[-20,77],[-20,71],[-25,67],[-33,66],[-42,60],[-48,60],[-53,65],[-55,70],[-59,74],[-65,76]],
  [[-90,73],[-84,77],[-74,77],[-70,73],[-64,69],[-68,65],[-74,68],[-81,69],[-87,71]],
  [[-101,73],[-108,76],[-105,80],[-95,81],[-90,78],[-95,75]],
  [[-85,22],[-82,23],[-79,22],[-75,21],[-77,20],[-81,21]],
  [[-74,20],[-70,20],[-68,19],[-70,18],[-74,18]],
  [[-67,-54],[-63,-55],[-67,-56],[-71,-55]],
  // Eurasia
  [[-9,37],[-9,43],[-2,43.5],[-1,46],[-4.5,48.5],[-1,49.5],[2,51],[4,52],[5,53.5],[8.5,54],[8,57],[10.5,57.7],[10.5,56],[12.5,55.5],[11,54],[14,54],[19,54.5],[21,57],[24,57.5],[24,59.5],[29,60],[23,60],[21.5,61.5],[22,64],[25.5,65],[22,65.8],[21,64.5],[19,63],[17.5,61],[19,60],[18,59],[16.5,57],[16,56.2],[14,55.5],[12.8,56],[12,57.7],[11.2,59],[10,59],[8,58],[5.5,58.5],[5,60.5],[5,62],[8,63.5],[12,65],[14,67],[16,68.5],[19,70],[24,71],[28,71],[31,70],[36,69],[41,67],[39,66],[34,66.5],[36,64.5],[38,64.5],[44,66],[44,68],[53,68.5],[55,68],[60,69],[66,70],[69,73],[73,72.5],[73,68],[78,72],[83,70],[87,74],[95,76],[104,77.7],[113,73.5],[120,73],[129,72],[131,71],[140,72.5],[150,71.5],[160,70],[170,70],[180,69],[185,67],[190,66],[180,65],[178,62.5],[173,61],[166,60],[163,58],[162,56],[156,51],[156,57],[160,61],[154,59.5],[143,59.3],[137,54],[141,53],[140,48],[135,43.5],[130,42.5],[129,35],[127,38],[126,37],[124.5,40],[121.5,41],[118,39],[119,37],[122,37],[120,35],[121,32],[122,30],[120,27],[117,23.5],[113,22.3],[110,21],[109,22],[106,20],[106,18],[109,15],[109,11.5],[105,8.8],[104,10.5],[100,13.5],[100,9],[103,5],[104,1.3],[101,2.8],[98,8],[98.5,13],[97.5,16.5],[94,16],[94,19],[92,22],[90,22],[87,21.5],[86.5,20],[84,18],[80,15.5],[80,10],[78,8],[76.5,8.5],[74,14],[73,19],[72.6,21.5],[70,22.5],[68,23.7],[66.5,25.3],[61.5,25],[57.5,25.7],[56.5,27],[54,26.7],[51.5,27.9],[50,30],[48.5,29.8],[47.7,29],[48.5,28],[50,26],[51.5,24.5],[51.6,25.9],[53,24],[56,26],[56.4,24.8],[58.7,23.6],[59.8,22.4],[58.5,20.4],[57.7,19],[55,17],[52,15.6],[49,14],[45,12.7],[43.5,12.7],[42.7,15],[42.6,16.8],[40.8,19.5],[39,21.6],[38.4,24],[36,26.7],[34.5,28],[32.5,30],[34.2,31.3],[35,33],[35.9,35.5],[36,36.8],[34,36.3],[32,36.1],[30.5,36.4],[28,36.7],[26.5,38.2],[26.2,39.5],[27,40.4],[29,41],[30,41.2],[32,41.8],[35,42],[38,41],[41.5,41.6],[39.5,44],[37,45],[39.5,47],[38,47],[36.5,45.2],[34,44.4],[32.5,44.5],[33,46],[30,45.6],[28,43.3],[28,41.9],[29,41.1],[26.5,40.7],[24,40.8],[23.5,38],[22,36.5],[21,38.5],[19.5,40.5],[19,42],[16,43.5],[13.7,45.5],[12.4,45],[12.4,44.2],[14,42],[16,41.5],[18,40.3],[16.6,38.4],[15.7,40],[13.5,41.2],[12,41.8],[10.5,43],[8.7,44.4],[7,43.6],[4.8,43.4],[3.1,43],[3.2,41.9],[0.5,40.5],[-0.3,39.5],[0,38.7],[-0.8,37.6],[-2.1,36.7],[-5.4,36.1],[-6.3,36.8],[-7.5,37.2]],
  // África y Madagascar
  [[-17,21],[-16,24],[-13,27.5],[-10,29.5],[-9.5,32],[-6.5,34],[-5.5,35.8],[-2,35],[1,36.5],[5,36.8],[10,37.3],[11,36.8],[10.3,34],[11.5,33.2],[15,32.3],[19.5,30.5],[20,32],[23,32.7],[25,32],[29,30.9],[32,31.2],[32.5,30],[33,28],[34,26],[35.5,24],[37,21],[37.3,18.5],[38.5,17.5],[39.5,15.5],[41.5,13.5],[43.3,12.3],[44,10.5],[46,10.7],[51.2,11.8],[51,10.4],[49,6],[46,2],[42,-1],[40,-3],[39,-6],[39.5,-9],[40.5,-11],[40.5,-15],[37,-17.5],[35,-20],[35.5,-24],[33,-25.5],[32.8,-28.5],[30.5,-31],[27.5,-33.5],[25,-34],[22,-34.2],[20,-34.8],[18.5,-34],[17.8,-32],[15.5,-27],[14.5,-23],[13.5,-21],[11.8,-17],[12.3,-13],[13.7,-11],[12,-6],[12.2,-5],[9.3,-1],[9.5,2],[9.7,3.8],[8.5,4.5],[6,4.3],[4.5,6.3],[2,6.3],[-2,4.8],[-4,5.2],[-7.5,4.4],[-9,5],[-11.5,6.8],[-13,8],[-15,11],[-16.8,12.5],[-17.4,14.7],[-16.5,16.5],[-16,19]],
  [[49.3,-12],[50.4,-15.5],[49.7,-17],[47.5,-24.8],[45.2,-25.5],[43.6,-23.5],[44.4,-20],[44,-17],[46.3,-15.7],[48,-13.5]],
  // Islas británicas, Islandia, Japón
  [[-5.7,50],[1.3,51.2],[1.7,52.7],[0,53.5],[-1.5,55.6],[-2,57],[-3.5,58.6],[-5,58.6],[-6,57.5],[-5,55.5],[-3,54.9],[-3.3,53.4],[-4.6,53.1],[-4.2,52.3],[-5.2,51.7],[-3.3,51.4],[-4.2,51.2]],
  [[-6,52],[-6,54.3],[-7.3,55.3],[-8.5,54.5],[-10,53.5],[-10.2,52],[-8,51.5]],
  [[-22,64],[-24,65.5],[-22,66.4],[-16,66.5],[-13.5,65.2],[-15,64.2],[-18.7,63.4]],
  [[130,31.2],[131.5,31.5],[132,33.8],[135,33.5],[136.8,34.3],[139.8,35],[141,36.5],[141.5,38.5],[142,40],[141.4,41.4],[140,40.5],[139.8,38],[137,37],[136,35.7],[133,35.5],[131,34.3],[130,33.5]],
  [[140,42],[141.2,41.8],[143.3,42],[145.5,43.3],[144,44.2],[141.8,45.4],[141.4,43.3]],
  // Sudeste asiático
  [[95.3,5.6],[98,4],[100.5,1.5],[104,-1],[106,-3],[105.8,-5.8],[104.5,-5.9],[102,-4],[100,-1],[98.5,1.7]],
  [[105.2,-6.8],[108,-6.2],[111,-6.5],[114.5,-7.7],[114.4,-8.7],[110,-8.1],[106,-7.4]],
  [[109,1.5],[110.5,1.6],[114,4.5],[116,6.9],[117.6,6.3],[119,5],[118,1],[117.5,0.5],[116.5,-3.5],[114.5,-3.6],[110.2,-3],[110,-1.5],[109,0]],
  [[131,-1],[134,-0.8],[138,-1.6],[141,-2.6],[144.5,-3.8],[147.5,-6.2],[147.2,-8],[150,-10.3],[147,-10.1],[144,-7.8],[141,-9],[138.5,-8.3],[137.5,-5],[135,-4.4],[132.5,-3.7],[132,-2.5]],
  [[120,18.5],[122.3,18.4],[121.5,15],[124,13],[124,11],[126.3,9],[126,6.5],[125,5.9],[123.5,7.5],[122,7],[122.5,9],[121.5,12],[120.5,14.5],[120,16]],
  [[120.2,23],[121,25.3],[122,25],[121,22]],
  [[79.8,6.1],[80,9.8],[81.9,7.3],[81,6]],
  // Oceanía
  [[113.5,-22],[114,-26],[115,-30],[115,-33.6],[117.9,-35.1],[123,-33.9],[126,-32.3],[131,-31.5],[134,-32.8],[135.6,-34.8],[137.6,-33],[137.8,-35.8],[140,-37.5],[143.5,-38.8],[146.3,-39],[150,-37.5],[151.2,-33.8],[153.1,-30],[153.2,-26],[150.8,-22.5],[146.3,-19],[145.4,-15],[143.5,-14],[142.5,-10.7],[141.6,-13],[141.5,-16.5],[140.6,-17.5],[139,-16.8],[136.5,-15.6],[135.9,-13.3],[136.8,-12],[132.6,-11.5],[131,-12.2],[129.5,-14.9],[127,-14],[125.2,-14.6],[122.2,-17.2],[121.6,-19],[118.8,-20.3],[116.7,-20.6]],
  [[144.6,-40.7],[148.3,-40.9],[148,-43.2],[146,-43.6],[145.2,-42.2]],
  [[172.7,-34.4],[174.5,-36],[175.9,-37.4],[178.5,-37.7],[177,-39.3],[175,-41.6],[174.6,-41.2],[174.6,-39.8],[173.8,-39.2],[174.5,-37.2]],
  [[172.7,-40.5],[174.3,-41.7],[173.3,-43.5],[171.2,-44.5],[170.6,-45.9],[168.4,-46.6],[166.5,-45.8],[168.5,-44],[170.5,-43],[172,-41.5]],
  // Antártida
  [[-180,-78],[-160,-77],[-150,-76],[-140,-75],[-125,-74],[-110,-74],[-100,-73],[-90,-72.5],[-75,-71.5],[-68,-68],[-62,-64],[-58,-63.2],[-62,-66],[-61,-70],[-60,-74],[-45,-78],[-35,-77.5],[-25,-75],[-15,-72],[0,-70],[15,-69.8],[30,-69.5],[45,-67.5],[60,-67],[70,-68.5],[80,-66.8],[95,-66.3],[110,-66],[120,-66.8],[135,-66],[150,-68.5],[160,-70],[170,-72],[165,-75],[165,-78]],
];

// Coordenadas del cuerpo: x hacia (0°, 0°), y hacia (90° E, 0°), z al polo norte.
const body = (lon, lat) => [Math.cos(lat * DEG) * Math.cos(lon * DEG), Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG)];

function densify(points, closed, stepDeg = 2.5) {
  const out = [];
  const count = points.length;
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const a = points[i], b = points[(i + 1) % count];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / stepDeg));
    for (let j = 0; j < n; j++) out.push(body(a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n));
  }
  if (!closed) out.push(body(...points[count - 1]));
  return out;
}

function counterClockwise(ring) {
  const c = unit(ring.reduce((sum, p) => add(sum, p), [0, 0, 0]));
  let total = 0;
  ring.forEach((p, i) => { total += dot(c, cross(p, ring[(i + 1) % ring.length])); });
  return total > 0 ? ring : [...ring].reverse();
}

const LAND_BODY = LAND.map((ring) => counterClockwise(densify(ring, true)));
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const MERIDIANS = range(0, 330, 30).map((lon) => densify(range(-90, 90, 6).map((lat) => [lon, lat]), false, 3));
const PARALLELS = [-60, -30, 0, 30, 60].map((lat) => densify(range(-180, 176, 4).map((lon) => [lon, lat]), true, 4));
const CIRCLES = [-66.56, -TILT, TILT, 66.56].map((lat) => densify(range(-180, 176, 4).map((lon) => [lon, lat]), true, 4));

function spun(S, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = add(mul(S.b1, c), mul(S.b2, s));
  const y = add(mul(S.b1, -s), mul(S.b2, c));
  return (p) => add(add(mul(x, p[0]), mul(y, p[1])), mul(S.n, p[2]));
}

// Todo lo que cambia en la cara del globo para un instante t.
function globeFrame(t, S) {
  const c = clock(t, S);
  const turn = spun(S, (c.drive * 360 + G0) * DEG);
  const R = LAYOUT.globeR;
  const centre = S.centre;
  const land = LAND_BODY.map((ring) => areaOnFront(ring.map(turn), S, centre, R, false)).join("");
  const grid = [...MERIDIANS.map((line) => linesOnFront(line.map(turn), S, centre, R, false)), ...PARALLELS.map((line) => linesOnFront(line.map(turn), S, centre, R, true))].join("");
  const circles = CIRCLES.map((line) => linesOnFront(line.map(turn), S, centre, R, true)).join("");
  const night = mul(c.s, -1);
  return {
    clock: c,
    land,
    grid,
    circles,
    day: capOnFront(c.s, -0.02, S, centre, R),
    dusk: [0.1, 0, -0.1].map((edge) => capOnFront(night, edge, S, centre, R)),
    glare: [0.55, 0.8, 0.93].map((edge) => capOnFront(c.s, edge, S, centre, R)),
    terminator: linesOnFront(capRing(night, 0, 144), S, centre, R, true),
  };
}

// --- Brazos del Sol y de la Luna ----------------------------------------------------------
const kitPoint = (p) => flip(p);

function moonFrame(t, S, moonPaths) {
  const c = clock(t, S);
  const L = LAYOUT;
  const a = c.moon * TAU;
  const dir = add(mul(S.b1, Math.cos(a)), mul(S.ecl, Math.sin(a)));
  const tip = kitPoint(mul(dir, L.moonR));
  const centre = add(mul(dir, L.moonR), [0, 0, S.centre[2]]);
  const kdir = kitPoint(dir);
  const side = [-kdir[1], kdir[0]];
  const armRing = [[9.5, -2], [L.moonR - 3, -2], [L.moonR - 3, 2], [9.5, 2]].map(([r, w]) => [kdir[0] * r + side[0] * w, kdir[1] * r + side[1] * w]);
  const arm = k.solidSvg(k.extrude(armRing, L.moonArmZ, 2.6, S.P, { bevel: 0.4 }), { tone: "mid" });
  const shift = k.translateAlong(S.P, [tip[0], tip[1], 0]);
  const shade = capOnFront(mul(c.s, -1), 0, S, centre, L.moonSize);
  const lit = capOnFront(c.s, 0, S, centre, L.moonSize);
  return {
    depth: k.depthOf([tip[0], tip[1], S.centre[2]], S.P),
    svg: `${arm}<g transform="${shift}">${moonPaths}</g><path class="tl-moon-day" d="${lit}"/><path class="tl-moon-night" d="${shade}"/>`,
  };
}

function sunFrame(t, S, sunPaths) {
  const c = clock(t, S);
  const L = LAYOUT;
  const kdir = kitPoint(c.s);
  const tip = [kdir[0] * L.sunR, kdir[1] * L.sunR];
  const side = [-kdir[1], kdir[0]];
  const armRing = [[12, -3.2], [L.sunR - 4, -3.2], [L.sunR - 4, 3.2], [12, 3.2]].map(([r, w]) => [kdir[0] * r + side[0] * w, kdir[1] * r + side[1] * w]);
  const arm = k.solidSvg(k.extrude(armRing, L.sunArmZ, 3, S.P, { bevel: 0.5 }), { tone: "mid" });
  const index = k.lineOnTop([kdir[0] * (L.sunR - 22), kdir[1] * (L.sunR - 22)], [kdir[0] * (L.sunR - 4), kdir[1] * (L.sunR - 4)], L.sunArmZ + 3, S.P);
  const z = S.centre[2];
  const head = [tip[0], tip[1], z];
  const F = G.frameAlong(head, [-kdir[0], -kdir[1], 0]);
  const housing = G.solidOf([[-11, 6], [-6, L.lampR], [5, L.lampR]], F, S.P, { steps: 40 });
  const bezel = G.solidOf([[5, L.lampR + 0.6], [7, L.lampR + 0.6]], F, S.P, { steps: 40 });
  const lens = G.circleOf(F, 7.05, L.lampR - 1.2, S.P, 40);
  const backCap = G.circleOf(F, -11, 4.2, S.P, 32);
  const lensFaces = k.depthOf(G.pointOf(F, 8, 0, 0), S.P) > k.depthOf(head, S.P);
  const lamp = k.solidSvg(housing, { tone: "hi" }) + k.solidSvg(bezel, { tone: "mid" }) +
    (lensFaces ? `<path class="tl-lens" d="${lens}"/>` : k.lineSvg(backCap, { tone: "lo" }) + k.dotsSvg([k.iso(G.pointOf(F, -11, 0, 0), S.P)], { size: 0.6, tone: "mid" }));
  const shift = k.translateAlong(S.P, [tip[0], tip[1], 0]);
  return {
    depth: k.depthOf([tip[0], tip[1], z], S.P),
    svg: `${arm}${k.lineSvg(index, { tone: "hi", free: "start" })}<g transform="${shift}">${sunPaths}</g>${lamp}`,
  };
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function readoutOf(t, c) {
  const date = new Date(EPOCH + t * 86400000);
  const pad = (n) => String(n).padStart(2, "0");
  const phase = c.lit < 0.03 ? "Luna nueva" : c.lit > 0.97 ? "Luna llena" : `Luna ${Math.round(c.lit * 100)} % ${c.elong < 0.5 ? "creciente" : "menguante"}`;
  const h = Math.floor(c.hours), m = Math.floor((c.hours - h) * 60);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} · ${pad(h)}:${pad(m)} UTC · ${phase}`;
}

return { EPOCH, SIDEREAL, TILT, TEETH, MOON_RATIO, SUN_RATIO, MOON_DAYS, YEAR_DAYS, machine, LAYOUT, sky, sunDir, clock, areaOnFront, linesOnFront, capRing, capOnFront, globeFrame, moonFrame, sunFrame, readoutOf };
})();
const DATA = {"P":{"origin":[320,413.75887615659053],"scale":1.4081120623138534,"azimuth":52,"elevation":24},"T_START":0.32,"centreDepth":64.2881243638991,"gears":[{"id":"d40","rate":-1,"phase":0},{"id":"i20","rate":2,"phase":16.68},{"id":"c40","rate":-1,"phase":7.32},{"id":"b60","rate":0.6666666666666666,"phase":3.67},{"id":"d11","rate":-1,"phase":0},{"id":"e51","rate":0.21568627450980393,"phase":3.61},{"id":"e11","rate":0.21568627450980393,"phase":3.61},{"id":"m65","rate":-0.036500754147812974,"phase":3.15},{"id":"m12","rate":-0.036500754147812974,"phase":3.15},{"id":"h55","rate":0.007963800904977376,"phase":4.84},{"id":"h12","rate":0.007963800904977376,"phase":4.84},{"id":"s35","rate":-0.002730446024563672,"phase":9.88},{"id":"r24","rate":0.6666666666666666,"phase":0}],"sunPaths":"<g class=\"iso-solid\"><path class=\"iso-fill\" d=\"M310.4 360.6L310.7 359.8L311.4 359.1L312.4 358.5L313.7 357.9L315.3 357.5L317 357.2L318.8 357L320.7 357L322.6 357.1L324.3 357.4L325.9 357.8L327.3 358.3L328.4 359L329.1 359.7L329.5 360.4L329.6 361.2L329.6 370.9L329.3 371.7L328.6 372.4L327.6 373L326.3 373.6L324.7 374L323 374.4L321.2 374.5L319.3 374.5L317.4 374.4L315.7 374.1L314.1 373.7L312.7 373.2L311.6 372.6L310.9 371.9L310.5 371.1L310.4 370.3Z\"/><path class=\"iso-shade\" data-shade=\"0\" d=\"M327.6 373L326.3 373.6L326.3 363.8L327.6 363.3ZM326.3 373.6L324.7 374L324.7 364.3L326.3 363.8ZM329.6 370.9L329.3 371.7L329.3 361.9L329.6 361.2ZM329.3 371.7L328.6 372.4L328.6 362.6L329.3 361.9ZM328.6 372.4L327.6 373L327.6 363.3L328.6 362.6Z\"/><path class=\"iso-shade\" data-shade=\"1\" d=\"M324.7 374L323 374.4L323 364.6L324.7 364.3ZM323 374.4L321.2 374.5L321.2 364.8L323 364.6ZM321.2 374.5L319.3 374.5L319.3 364.8L321.2 364.8Z\"/><path class=\"iso-shade\" data-shade=\"2\" d=\"M319.3 374.5L317.4 374.4L317.4 364.6L319.3 364.8ZM317.4 374.4L315.7 374.1L315.7 364.4L317.4 364.6Z\"/><path class=\"iso-shade\" data-shade=\"3\" d=\"M315.7 374.1L314.1 373.7L314.1 364L315.7 364.4ZM314.1 373.7L312.7 373.2L312.7 363.4L314.1 364ZM312.7 373.2L311.6 372.6L311.6 362.8L312.7 363.4ZM311.6 372.6L310.9 371.9L310.9 362.1L311.6 362.8ZM310.9 371.9L310.5 371.1L310.5 361.4L310.9 362.1ZM310.5 371.1L310.4 370.3L310.4 360.6L310.5 361.4Z\"/><path class=\"iso-top\" d=\"M327.6 363.3L326.3 363.8L324.7 364.3L323 364.6L321.2 364.8L319.3 364.8L317.4 364.6L315.7 364.4L314.1 364L312.7 363.4L311.6 362.8L310.9 362.1L310.5 361.4L310.4 360.6L310.7 359.8L311.4 359.1L312.4 358.5L313.7 357.9L315.3 357.5L317 357.2L318.8 357L320.7 357L322.6 357.1L324.3 357.4L325.9 357.8L327.3 358.3L328.4 359L329.1 359.7L329.5 360.4L329.6 361.2L329.3 361.9L328.6 362.6Z\"/><path class=\"iso-line iso-crease\" data-tone=\"faint\" d=\"M329.6 361.2L329.3 361.9L328.6 362.6L327.6 363.3L326.3 363.8L324.7 364.3L323 364.6L321.2 364.8L319.3 364.8L317.4 364.6L315.7 364.4L314.1 364L312.7 363.4L311.6 362.8L310.9 362.1L310.5 361.4L310.4 360.6\"/><path class=\"iso-line iso-bevel\" data-tone=\"faint\" d=\"M329.6 361.2L328.6 361.8L328 362.5L327 363.1L325.8 363.6L324.4 364L322.8 364.3L321.1 364.5L319.3 364.5L317.6 364.4L316 364.1L314.5 363.7L313.3 363.2L312.2 362.7L311.5 362L311.2 361.3L310.4 360.6\"/><path class=\"iso-line iso-edge\" data-tone=\"mid\" d=\"M310.4 360.6L310.7 359.8L311.4 359.1L312.4 358.5L313.7 357.9L315.3 357.5L317 357.2L318.8 357L320.7 357L322.6 357.1L324.3 357.4L325.9 357.8L327.3 358.3L328.4 359L329.1 359.7L329.5 360.4L329.6 361.2M329.6 370.9L329.3 371.7L328.6 372.4L327.6 373L326.3 373.6L324.7 374L323 374.4L321.2 374.5L319.3 374.5L317.4 374.4L315.7 374.1L314.1 373.7L312.7 373.2L311.6 372.6L310.9 371.9L310.5 371.1L310.4 370.3M310.4 360.6L310.4 370.3M329.6 361.2L329.6 370.9\"/></g><g class=\"iso-solid\"><path class=\"iso-fill\" d=\"M315.8 176.3L315.9 175.6L316.6 175L317.9 174.6L319.5 174.4L321.1 174.4L322.6 174.7L323.7 175.2L324.2 175.9L324.2 360.7L324.1 361.3L323.4 361.9L322.1 362.4L320.5 362.6L318.9 362.6L317.4 362.2L316.3 361.7L315.8 361.1Z\"/><path class=\"iso-shade\" data-shade=\"0\" d=\"M323.4 361.9L322.1 362.4L322.1 177.6L323.4 177.2ZM324.2 360.7L324.1 361.3L324.1 176.6L324.2 175.9ZM324.1 361.3L323.4 361.9L323.4 177.2L324.1 176.6Z\"/><path class=\"iso-shade\" data-shade=\"1\" d=\"M322.1 362.4L320.5 362.6L320.5 177.8L322.1 177.6Z\"/><path class=\"iso-shade\" data-shade=\"2\" d=\"M320.5 362.6L318.9 362.6L318.9 177.8L320.5 177.8ZM318.9 362.6L317.4 362.2L317.4 177.5L318.9 177.8Z\"/><path class=\"iso-shade\" data-shade=\"3\" d=\"M317.4 362.2L316.3 361.7L316.3 177L317.4 177.5ZM316.3 361.7L315.8 361.1L315.8 176.3L316.3 177Z\"/><path class=\"iso-top\" d=\"M323.4 177.2L322.1 177.6L320.5 177.8L318.9 177.8L317.4 177.5L316.3 177L315.8 176.3L315.9 175.6L316.6 175L317.9 174.6L319.5 174.4L321.1 174.4L322.6 174.7L323.7 175.2L324.2 175.9L324.1 176.6Z\"/><path class=\"iso-line iso-edge\" data-tone=\"mid\" d=\"M315.8 176.3L315.9 175.6L316.6 175L317.9 174.6L319.5 174.4L321.1 174.4L322.6 174.7L323.7 175.2L324.2 175.9M324.2 360.7L324.1 361.3L323.4 361.9L322.1 362.4L320.5 362.6L318.9 362.6L317.4 362.2L316.3 361.7L315.8 361.1M315.8 176.3L315.8 361.1M324.2 175.9L324.2 360.7\"/></g><g class=\"iso-solid\"><path class=\"iso-fill\" d=\"M313.3 174.8L313.3 174.1L313.8 173.4L314.7 172.8L315.9 172.3L317.5 171.9L319.2 171.7L320.9 171.7L322.6 171.9L324.2 172.3L325.4 172.8L326.3 173.4L326.7 174.1L326.7 179L326.7 179.7L326.2 180.4L325.3 181L324.1 181.6L322.5 181.9L320.8 182.1L319.1 182.1L317.4 181.9L315.8 181.5L314.6 181L313.7 180.4L313.3 179.7Z\"/><path class=\"iso-shade\" data-shade=\"0\" d=\"M325.3 181L324.1 181.6L324.1 176.7L325.3 176.2ZM326.7 179L326.7 179.7L326.7 174.9L326.7 174.1ZM326.7 179.7L326.2 180.4L326.2 175.5L326.7 174.9ZM326.2 180.4L325.3 181L325.3 176.2L326.2 175.5Z\"/><path class=\"iso-shade\" data-shade=\"1\" d=\"M324.1 181.6L322.5 181.9L322.5 177L324.1 176.7ZM322.5 181.9L320.8 182.1L320.8 177.2L322.5 177Z\"/><path class=\"iso-shade\" data-shade=\"2\" d=\"M320.8 182.1L319.1 182.1L319.1 177.2L320.8 177.2ZM319.1 182.1L317.4 181.9L317.4 177L319.1 177.2Z\"/><path class=\"iso-shade\" data-shade=\"3\" d=\"M317.4 181.9L315.8 181.5L315.8 176.6L317.4 177ZM315.8 181.5L314.6 181L314.6 176.1L315.8 176.6ZM314.6 181L313.7 180.4L313.7 175.5L314.6 176.1ZM313.7 180.4L313.3 179.7L313.3 174.8L313.7 175.5Z\"/><path class=\"iso-top\" d=\"M325.3 176.2L324.1 176.7L322.5 177L320.8 177.2L319.1 177.2L317.4 177L315.8 176.6L314.6 176.1L313.7 175.5L313.3 174.8L313.3 174.1L313.8 173.4L314.7 172.8L315.9 172.3L317.5 171.9L319.2 171.7L320.9 171.7L322.6 171.9L324.2 172.3L325.4 172.8L326.3 173.4L326.7 174.1L326.7 174.9L326.2 175.5Z\"/><path class=\"iso-line iso-crease\" data-tone=\"faint\" d=\"M326.7 174.1L326.7 174.9L326.2 175.5L325.3 176.2L324.1 176.7L322.5 177L320.8 177.2L319.1 177.2L317.4 177L315.8 176.6L314.6 176.1L313.7 175.5L313.3 174.8\"/><path class=\"iso-line iso-edge\" data-tone=\"mid\" d=\"M313.3 174.8L313.3 174.1L313.8 173.4L314.7 172.8L315.9 172.3L317.5 171.9L319.2 171.7L320.9 171.7L322.6 171.9L324.2 172.3L325.4 172.8L326.3 173.4L326.7 174.1M326.7 179L326.7 179.7L326.2 180.4L325.3 181L324.1 181.6L322.5 181.9L320.8 182.1L319.1 182.1L317.4 181.9L315.8 181.5L314.6 181L313.7 180.4L313.3 179.7M313.3 174.8L313.3 179.7M326.7 174.1L326.7 179\"/></g><g class=\"iso-solid\" data-seamless=\"\"><path class=\"iso-fill\" d=\"M313.6 170.2L313.7 169L314.1 167.8L314.7 166.7L315.5 165.7L316.4 164.9L317.5 164.3L318.7 164L320 163.8L321.3 164L322.5 164.3L323.6 164.9L324.5 165.7L325.3 166.7L325.9 167.8L326.3 169L326.4 170.2L326.3 171.5L325.9 172.7L325.3 173.8L324.5 174.8L323.6 175.6L322.5 176.2L321.3 176.5L320 176.7L318.7 176.5L317.5 176.2L316.4 175.6L315.5 174.8L314.7 173.8L314.1 172.7L313.7 171.5Z\"/><path class=\"iso-shade\" data-shade=\"0\" d=\"M313.6 170.2L313.7 169L314.1 167.8L314.7 166.7L315.5 165.7L316.4 164.9L317.5 164.3L318.7 164L320 163.8L321.3 164L322.5 164.3L323.6 164.9L324.5 165.7L325.3 166.7L325.9 167.8L326.3 169L326.4 170.2L326.3 171.5L325.9 172.7L325.3 173.8L324.5 174.8L323.6 175.6L322.5 176.2L321.3 176.5L320 176.7L318.7 176.5L317.5 176.2L316.4 175.6L315.5 174.8L314.7 173.8L314.1 172.7L313.7 171.5Z\"/><path class=\"iso-shade\" data-shade=\"1\" d=\"M313.6 170.2L313.7 169L314.1 167.8L314.7 166.7L315.5 165.7L316.4 164.9L317.5 164.3L318.7 164L320 163.8L321.3 164L322.5 164.3L323.6 164.9L323.9 165.2L324 165.7L323.9 166.2L323.6 166.9L323.2 167.7L322.6 168.6L321.9 169.4L321 170.3L320.1 171.1L319.2 171.9L318.2 172.6L317.3 173.1L316.5 173.5L315.8 173.7L315.2 173.8L314.7 173.7L314.1 172.7L313.7 171.5Z\"/><path class=\"iso-shade\" data-shade=\"2\" d=\"M313.6 170.2L313.7 169L314.1 167.8L314.7 166.7L315.5 165.7L316.4 164.9L317.5 164.3L318.7 164L320 163.8L321.3 164L322.4 164.3L322.7 164.6L322.7 164.9L322.7 165.5L322.4 166.1L322 166.8L321.4 167.6L320.8 168.4L320 169.2L319.1 170L318.3 170.7L317.4 171.3L316.6 171.8L315.8 172.2L315.1 172.4L314.6 172.5L314.1 172.4L313.9 172.2L313.7 171.5Z\"/><path class=\"iso-shade\" data-shade=\"3\" d=\"M313.6 170.2L313.7 169L314.1 167.8L314.7 166.7L315.5 165.7L316.4 164.9L317.5 164.3L318.7 164L320 163.8L321 164L321.2 164.2L321.3 164.5L321.2 165L321 165.5L320.7 166.1L320.2 166.8L319.6 167.5L318.9 168.2L318.2 168.9L317.5 169.5L316.7 170L316 170.5L315.3 170.8L314.7 171L314.2 171L313.9 171L313.7 170.7Z\"/><path class=\"iso-top\" d=\"\"/><path class=\"iso-line iso-edge\" data-tone=\"mid\" d=\"M313.6 170.2L313.7 169L314.1 167.8L314.7 166.7L315.5 165.7L316.4 164.9L317.5 164.3L318.7 164L320 163.8L321.3 164L322.5 164.3L323.6 164.9L324.5 165.7L325.3 166.7L325.9 167.8L326.3 169L326.4 170.2L326.3 171.5L325.9 172.7L325.3 173.8L324.5 174.8L323.6 175.6L322.5 176.2L321.3 176.5L320 176.7L318.7 176.5L317.5 176.2L316.4 175.6L315.5 174.8L314.7 173.8L314.1 172.7L313.7 171.5Z\"/></g>","moonPaths":"<g class=\"iso-solid\"><path class=\"iso-fill\" d=\"M314 292.7L314 292L314.4 291.4L315.2 290.9L316.4 290.4L317.7 290.1L319.3 289.9L320.8 289.9L322.4 290.1L323.7 290.4L324.8 290.9L325.6 291.5L326 292.1L326 299.6L326 300.2L325.6 300.8L324.8 301.4L323.6 301.8L322.3 302.1L320.7 302.3L319.2 302.3L317.6 302.1L316.3 301.8L315.2 301.3L314.4 300.8L314 300.2Z\"/><path class=\"iso-shade\" data-shade=\"0\" d=\"M324.8 301.4L323.6 301.8L323.6 294.3L324.8 293.9ZM326 299.6L326 300.2L326 292.7L326 292.1ZM326 300.2L325.6 300.8L325.6 293.3L326 292.7ZM325.6 300.8L324.8 301.4L324.8 293.9L325.6 293.3Z\"/><path class=\"iso-shade\" data-shade=\"1\" d=\"M323.6 301.8L322.3 302.1L322.3 294.7L323.6 294.3ZM322.3 302.1L320.7 302.3L320.7 294.8L322.3 294.7Z\"/><path class=\"iso-shade\" data-shade=\"2\" d=\"M320.7 302.3L319.2 302.3L319.2 294.8L320.7 294.8ZM319.2 302.3L317.6 302.1L317.6 294.6L319.2 294.8Z\"/><path class=\"iso-shade\" data-shade=\"3\" d=\"M317.6 302.1L316.3 301.8L316.3 294.3L317.6 294.6ZM316.3 301.8L315.2 301.3L315.2 293.9L316.3 294.3ZM315.2 301.3L314.4 300.8L314.4 293.3L315.2 293.9ZM314.4 300.8L314 300.2L314 292.7L314.4 293.3Z\"/><path class=\"iso-top\" d=\"M324.8 293.9L323.6 294.3L322.3 294.7L320.7 294.8L319.2 294.8L317.6 294.6L316.3 294.3L315.2 293.9L314.4 293.3L314 292.7L314 292L314.4 291.4L315.2 290.9L316.4 290.4L317.7 290.1L319.3 289.9L320.8 289.9L322.4 290.1L323.7 290.4L324.8 290.9L325.6 291.5L326 292.1L326 292.7L325.6 293.3Z\"/><path class=\"iso-line iso-crease\" data-tone=\"faint\" d=\"M326 292.1L326 292.7L325.6 293.3L324.8 293.9L323.6 294.3L322.3 294.7L320.7 294.8L319.2 294.8L317.6 294.6L316.3 294.3L315.2 293.9L314.4 293.3L314 292.7\"/><path class=\"iso-line iso-bevel\" data-tone=\"faint\" d=\"M326 292.1L325.5 292.7L325.1 293.3L324.4 293.8L323.3 294.2L322.1 294.5L320.7 294.6L319.2 294.6L317.8 294.4L316.6 294.1L315.6 293.7L314.9 293.2L314 292.7\"/><path class=\"iso-line iso-edge\" data-tone=\"mid\" d=\"M314 292.7L314 292L314.4 291.4L315.2 290.9L316.4 290.4L317.7 290.1L319.3 289.9L320.8 289.9L322.4 290.1L323.7 290.4L324.8 290.9L325.6 291.5L326 292.1M326 299.6L326 300.2L325.6 300.8L324.8 301.4L323.6 301.8L322.3 302.1L320.7 302.3L319.2 302.3L317.6 302.1L316.3 301.8L315.2 301.3L314.4 300.8L314 300.2M314 292.7L314 300.2M326 292.1L326 299.6\"/></g><g class=\"iso-solid\"><path class=\"iso-fill\" d=\"M317.7 170.4L318.2 170L319.1 169.7L320.3 169.6L321.4 169.8L322.1 170.2L322.3 170.7L322.3 292.5L321.8 293L320.9 293.2L319.7 293.3L318.6 293.1L317.9 292.7L317.7 292.2Z\"/><path class=\"iso-shade\" data-shade=\"0\" d=\"M321.8 293L320.9 293.2L320.9 171.4L321.8 171.1ZM322.3 292.5L321.8 293L321.8 171.1L322.3 170.7Z\"/><path class=\"iso-shade\" data-shade=\"1\" d=\"M320.9 293.2L319.7 293.3L319.7 171.5L320.9 171.4Z\"/><path class=\"iso-shade\" data-shade=\"2\" d=\"M319.7 293.3L318.6 293.1L318.6 171.3L319.7 171.5Z\"/><path class=\"iso-shade\" data-shade=\"3\" d=\"M318.6 293.1L317.9 292.7L317.9 170.9L318.6 171.3ZM317.9 292.7L317.7 292.2L317.7 170.4L317.9 170.9Z\"/><path class=\"iso-top\" d=\"M321.8 171.1L320.9 171.4L319.7 171.5L318.6 171.3L317.9 170.9L317.7 170.4L318.2 170L319.1 169.7L320.3 169.6L321.4 169.8L322.1 170.2L322.3 170.7Z\"/><path class=\"iso-line iso-edge\" data-tone=\"mid\" d=\"M317.7 170.4L318.2 170L319.1 169.7L320.3 169.6L321.4 169.8L322.1 170.2L322.3 170.7M322.3 292.5L321.8 293L320.9 293.2L319.7 293.3L318.6 293.1L317.9 292.7L317.7 292.2M317.7 170.4L317.7 292.2M322.3 170.7L322.3 292.5\"/></g><g class=\"iso-solid\" data-seamless=\"\"><path class=\"iso-fill\" d=\"M304 156.6L304.1 154.5L304.5 152.4L305.2 150.4L306.1 148.6L307.3 146.8L308.7 145.2L310.2 143.9L312 142.7L313.9 141.8L315.9 141.1L317.9 140.7L320 140.5L322.1 140.7L324.1 141.1L326.1 141.8L328 142.7L329.8 143.9L331.3 145.2L332.7 146.8L333.9 148.6L334.8 150.4L335.5 152.4L335.9 154.5L336 156.6L335.9 158.7L335.5 160.7L334.8 162.7L333.9 164.6L332.7 166.3L331.3 167.9L329.8 169.3L328 170.5L326.1 171.4L324.1 172.1L322.1 172.5L320 172.6L317.9 172.5L315.9 172.1L313.9 171.4L312 170.5L310.2 169.3L308.7 167.9L307.3 166.3L306.1 164.6L305.2 162.7L304.5 160.7L304.1 158.7Z\"/><path class=\"iso-shade\" data-shade=\"0\" d=\"M304 156.6L304.1 154.5L304.5 152.4L305.2 150.4L306.1 148.6L307.3 146.8L308.7 145.2L310.2 143.9L312 142.7L313.9 141.8L315.9 141.1L317.9 140.7L320 140.5L322.1 140.7L324.1 141.1L326.1 141.8L328 142.7L329.8 143.9L331.3 145.2L332.7 146.8L333.9 148.6L334.8 150.4L335.5 152.4L335.9 154.5L336 156.6L335.9 158.7L335.5 160.7L334.8 162.7L333.9 164.6L332.7 166.3L331.3 167.9L329.8 169.3L328 170.5L326.1 171.4L324.1 172.1L322.1 172.5L320 172.6L317.9 172.5L315.9 172.1L313.9 171.4L312 170.5L310.2 169.3L308.7 167.9L307.3 166.3L306.1 164.6L305.2 162.7L304.5 160.7L304.1 158.7Z\"/><path class=\"iso-shade\" data-shade=\"1\" d=\"M304 156.6L304.1 154.5L304.5 152.4L305.2 150.4L306.1 148.6L307.3 146.8L308.7 145.2L310.2 143.9L312 142.7L313.9 141.8L315.9 141.1L317.9 140.7L320 140.5L322.1 140.7L324.1 141.1L326.1 141.8L328 142.7L329.6 143.8L329.9 144.4L330 145.1L329.9 146.1L329.6 147.1L329.1 148.3L328.4 149.6L327.5 150.9L326.5 152.3L325.3 153.8L324 155.3L322.6 156.7L321.1 158.1L319.5 159.5L317.9 160.7L316.4 161.9L314.8 162.9L313.3 163.7L311.9 164.4L310.6 165L309.4 165.3L308.4 165.5L307.5 165.5L306.8 165.3L306.3 164.9L306.1 164.6L305.2 162.7L304.5 160.7L304.1 158.7Z\"/><path class=\"iso-shade\" data-shade=\"2\" d=\"M304 156.6L304.1 154.5L304.5 152.4L305.2 150.4L306.1 148.6L307.3 146.8L308.7 145.2L310.2 143.9L312 142.7L313.9 141.8L315.9 141.1L317.9 140.7L320 140.5L322.1 140.7L324.1 141.1L326 141.7L326.5 142.1L326.8 142.6L326.9 143.3L326.8 144.2L326.5 145.2L326 146.3L325.4 147.4L324.6 148.7L323.6 150L322.5 151.4L321.3 152.7L320 154.1L318.6 155.4L317.1 156.6L315.7 157.8L314.2 158.8L312.8 159.8L311.4 160.6L310.1 161.2L308.9 161.7L307.8 162L306.8 162.2L306 162.2L305.4 162L304.9 161.6L304.6 161.1L304.5 160.7L304.1 158.7Z\"/><path class=\"iso-shade\" data-shade=\"3\" d=\"M304 156.6L304.1 154.5L304.5 152.4L305.2 150.4L306.1 148.6L307.3 146.8L308.7 145.2L310.2 143.9L312 142.7L313.9 141.8L315.9 141.1L317.9 140.7L320 140.5L322 140.7L322.6 140.8L323 141.2L323.2 141.6L323.3 142.2L323.2 143L323 143.8L322.6 144.8L322 145.8L321.3 146.9L320.5 148L319.5 149.2L318.5 150.4L317.3 151.5L316.1 152.6L314.9 153.7L313.6 154.7L312.4 155.6L311.1 156.4L309.9 157.1L308.8 157.7L307.8 158.1L306.8 158.4L306 158.5L305.3 158.5L304.7 158.4L304.3 158L304.1 157.6Z\"/><path class=\"iso-top\" d=\"\"/><path class=\"iso-line iso-edge\" data-tone=\"hi\" d=\"M304 156.6L304.1 154.5L304.5 152.4L305.2 150.4L306.1 148.6L307.3 146.8L308.7 145.2L310.2 143.9L312 142.7L313.9 141.8L315.9 141.1L317.9 140.7L320 140.5L322.1 140.7L324.1 141.1L326.1 141.8L328 142.7L329.8 143.9L331.3 145.2L332.7 146.8L333.9 148.6L334.8 150.4L335.5 152.4L335.9 154.5L336 156.6L335.9 158.7L335.5 160.7L334.8 162.7L333.9 164.6L332.7 166.3L331.3 167.9L329.8 169.3L328 170.5L326.1 171.4L324.1 172.1L322.1 172.5L320 172.6L317.9 172.5L315.9 172.1L313.9 171.4L312 170.5L310.2 169.3L308.7 167.9L307.3 166.3L306.1 164.6L305.2 162.7L304.5 160.7L304.1 158.7Z\"/></g>","stops":[0.36,94.09,186.75,276.61]};
// Vida del telurio: la página la recibe dentro de js/tierra.js, después de k, G, L y DATA.
const stage = document.querySelector(".tl-stage");
if (stage) {
  const svg = stage.querySelector("svg");
  const figure = stage.closest(".iso-figure");
  const readout = figure.querySelector("[data-readout]");
  const S = L.sky(DATA.P);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const paths = Object.fromEntries([...svg.querySelectorAll("[data-g]")].map((el) => [el.dataset.g, el]));
  const slots = { back: svg.querySelector('[data-slot="back"]'), front: svg.querySelector('[data-slot="front"]') };
  const units = {};
  for (const name of ["sun", "moon"]) {
    units[name] = svg.querySelector(`[data-unit="${name}"]`) || Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "g"), {});
    units[name].setAttribute("data-unit", name);
  }
  const gears = DATA.gears.map((g) => {
    const el = svg.querySelector(`[data-gear="${g.id}"]`);
    return { ...g, spins: [...el.querySelectorAll("[data-spin]")], blur: el.querySelector(".tl-blur"), teeth: [...el.querySelectorAll("[data-spin]")] };
  });
  const YEAR = 365.2422;
  const DAY = 86400000;
  const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const KEY_DATES = [[0, "equinoccio de marzo"], [93.73, "solsticio de junio"], [186.39, "equinoccio de septiembre"], [276.25, "solsticio de diciembre"]];
  const SEASONS = ["primavera en el norte", "verano en el norte", "otoño en el norte", "invierno en el norte"];

  let t = DATA.T_START, target = t, rate = 0;
  let touring = !still.matches, stop = 0, dwell = 0, leg = null;
  let frame = 0, last = 0, visible = false, idle = 0;
  const pad = (n) => String(n).padStart(2, "0");

  function say(c) {
    const date = new Date(L.EPOCH + t * DAY);
    const cycle = ((t % YEAR) + YEAR) % YEAR;
    const near = KEY_DATES.find(([d]) => Math.abs(cycle - d) < 1.2 || Math.abs(cycle - d - YEAR) < 1.2);
    const season = near ? near[1] : SEASONS[Math.floor(((c.sun % 1) + 1) % 1 * 4)];
    const phase = c.lit < 0.03 ? "Luna nueva" : c.lit > 0.97 ? "Luna llena" : `Luna ${Math.round(c.lit * 100)} % ${c.elong < 0.5 ? "creciente" : "menguante"}`;
    const hours = Math.floor(c.hours), minutes = Math.floor((c.hours - hours) * 60);
    const text = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()} · ${pad(hours)}:${pad(minutes)} UTC · ${season} · ${phase}`;
    const short = L.readoutOf(t, c);
    if (readout.textContent !== short) readout.textContent = short;
    stage.setAttribute("aria-valuenow", String(Math.round(cycle)));
    stage.setAttribute("aria-valuetext", text);
  }

  function draw(speed) {
    const f = L.globeFrame(t, S);
    paths.land.setAttribute("d", f.land);
    paths.grid.setAttribute("d", f.grid);
    paths.circles.setAttribute("d", f.circles);
    f.dusk.forEach((d, i) => paths[`dusk${i}`].setAttribute("d", d));
    f.glare.forEach((d, i) => paths[`glare${i}`].setAttribute("d", d));
    paths.terminator.setAttribute("d", f.terminator);
    paths.day.setAttribute("d", f.day);
    // a más de una vuelta por segundo el ojo ya no ve continentes: se funden como en un trompo
    const spin = Math.abs(speed) * 1.0027;
    const blur = Math.min(1, Math.max(0, (spin - 0.6) / 1.6));
    paths.land.style.opacity = String(1 - 0.85 * blur);
    paths.grid.style.opacity = String(1 - blur);

    const sun = L.sunFrame(t, S, DATA.sunPaths);
    const moon = L.moonFrame(t, S, DATA.moonPaths);
    units.sun.innerHTML = sun.svg;
    units.moon.innerHTML = moon.svg;
    const order = [["sun", sun.depth], ["moon", moon.depth]].sort((a, b) => a[1] - b[1]);
    for (const [name, depth] of order) {
      const slot = depth < DATA.centreDepth ? slots.back : slots.front;
      slot.appendChild(units[name]);
    }

    const drive = L.machine(t).drive;
    for (const g of gears) {
      const deg = ((360 * g.rate * drive + g.phase) % 360).toFixed(2);
      for (const el of g.spins) el.setAttribute("transform", `rotate(${deg})`);
      const turns = Math.abs(g.rate * speed * 1.0027);
      const b = Math.min(1, Math.max(0, (turns - 0.8) / 1.6));
      g.spins.forEach((el) => { el.style.opacity = el.classList.contains("tl-gear-side") ? "" : String(1 - b); });
      if (g.blur) g.blur.style.opacity = String(b * 0.5);
    }
    say(f.clock);
  }

  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
  function tourStep(dt) {
    if (leg) {
      leg.time += dt;
      const x = leg.time / leg.length;
      t = leg.from + (leg.to - leg.from) * ease(x);
      if (x >= 1) { leg = null; dwell = 0; }
      return;
    }
    dwell += dt;
    t += dt / 10; // 2,4 h por segundo: un día en 10 s
    if (dwell > 6) {
      const base = Math.floor((t - DATA.stops[0]) / YEAR) * YEAR;
      stop = (stop + 1) % 4;
      let to = base + DATA.stops[stop] + (stop === 0 ? YEAR : 0);
      while (to < t + 20) to += YEAR;
      leg = { from: t, to, time: 0, length: 3.2 };
    }
  }

  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    const before = t;
    if (touring) tourStep(dt);
    else if (still.matches) t = target;
    else {
      t += (target - t) * (1 - Math.exp(-dt / 0.45));
      if (Math.abs(target - t) < 1e-4) t = target;
    }
    rate += ((t - before) / dt - rate) * (1 - Math.exp(-dt / 0.12));
    draw(rate);
    const settled = !touring && t === target && Math.abs(rate) < 1e-3;
    frame = visible && !settled ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
  const steer = (next) => {
    if (touring) { touring = false; leg = null; }
    target = next;
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (still.matches) return;
      touring = true; dwell = 0;
      const cycle = ((t % YEAR) + YEAR) % YEAR;
      stop = KEY_DATES.reduce((best, [d], i) => (d <= cycle ? i : best), 0);
      run();
    }, 5000);
    if (still.matches) { t = target; rate = 0; draw(0); return; }
    run();
  };

  stage.addEventListener("pointermove", (event) => {
    const box = svg.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const start = Math.floor(t / YEAR) * YEAR;
    const hour = ((t % 1) + 1) % 1;
    steer(start + Math.min(364, Math.round(share * 364)) + hour);
  });
  stage.addEventListener("keydown", (event) => {
    const base = touring ? t : target;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 1 / 24, ArrowDown: -1 / 24, PageUp: 30, PageDown: -30 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    steer(base + step);
  });
  still.addEventListener("change", () => { touring = !still.matches; run(); });
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) run();
  }, { rootMargin: "80px 0px" }).observe(stage);
  draw(0);
}
