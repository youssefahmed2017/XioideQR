const $ = id => document.getElementById(id);
const f = n => +n.toFixed(3);
if (qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

// ================= content types =================
// field: [id,label,kind,placeholder,default,options]
const E = encodeURIComponent, T = (v, k) => (v[k] || '').trim();
const TYPES = {
  url:   ['Link', [['url','URL','text','https://example.com','https://example.com']], v => { const u = T(v,'url'); return u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u; }],
  text:  ['Text', [['text','Text','area','Any text…','']], v => v.text || ''],
  email: ['Email', [['to','To','text','name@example.com',''],['subject','Subject','text','',''],['body','Message','area','','']],
          v => { if (!T(v,'to')) return ''; const q = ['subject','body'].filter(k => v[k]).map(k => k + '=' + E(v[k])).join('&'); return 'mailto:' + T(v,'to') + (q ? '?' + q : ''); }],
  phone: ['Phone', [['tel','Phone number','text','+1 555 123 4567','']], v => T(v,'tel') ? 'tel:' + T(v,'tel').replace(/\s/g,'') : ''],
  sms:   ['SMS', [['tel','Phone number','text','+1 555 123 4567',''],['msg','Message','area','','']], v => T(v,'tel') ? 'SMSTO:' + T(v,'tel').replace(/\s/g,'') + ':' + (v.msg || '') : ''],
  wifi:  ['WiFi', [['ssid','Network name (SSID)','text','',''],['pass','Password','text','',''],['enc','Encryption','select','','WPA',['WPA','WEP','nopass']],['hidden','Hidden network','check','','']],
          v => { if (!T(v,'ssid')) return ''; const x = s => (s || '').replace(/([\\;,:"])/g, '\\$1'); const nop = v.enc === 'nopass';
                 return `WIFI:T:${nop ? 'nopass' : v.enc};S:${x(v.ssid)};${nop ? '' : 'P:' + x(v.pass) + ';'}${v.hidden ? 'H:true;' : ''};`; }],
  vcard: ['vCard', [['first','First name','text','',''],['last','Last name','text','',''],['org','Company','text','',''],['title','Job title','text','',''],['tel','Phone','text','',''],['email','Email','text','',''],['url','Website','text','',''],['adr','Address','text','','']],
          v => { if (!T(v,'first') && !T(v,'last')) return ''; const L = ['BEGIN:VCARD','VERSION:3.0',`N:${T(v,'last')};${T(v,'first')};;;`,`FN:${(T(v,'first') + ' ' + T(v,'last')).trim()}`];
                 [['ORG','org'],['TITLE','title'],['TEL;TYPE=CELL','tel'],['EMAIL','email'],['URL','url']].forEach(([k, id]) => T(v,id) && L.push(k + ':' + T(v,id)));
                 T(v,'adr') && L.push(`ADR:;;${T(v,'adr')};;;;`); return L.concat('END:VCARD').join('\n'); }],
  mecard:['MeCard', [['name','Name (Last,First)','text','',''],['tel','Phone','text','',''],['email','Email','text','',''],['url','Website','text','','']],
          v => { if (!T(v,'name')) return ''; return 'MECARD:N:' + T(v,'name') + ';' + [['TEL','tel'],['EMAIL','email'],['URL','url']].filter(([, id]) => T(v,id)).map(([k, id]) => k + ':' + T(v,id) + ';').join('') + ';'; }],
  geo:   ['Location', [['lat','Latitude','number','24.7136',''],['lng','Longitude','number','46.6753','']], v => T(v,'lat') && T(v,'lng') ? `geo:${T(v,'lat')},${T(v,'lng')}` : ''],
  event: ['Event', [['title','Title','text','',''],['start','Starts','datetime-local','',''],['end','Ends','datetime-local','',''],['loc','Location','text','',''],['desc','Description','area','','']],
          v => { if (!T(v,'title') || !v.start) return ''; const d = s => s.replace(/[-:]/g,'') + (s.length === 16 ? '00' : '');
                 const L = ['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT',`SUMMARY:${v.title}`,`DTSTART:${d(v.start)}`]; v.end && L.push(`DTEND:${d(v.end)}`);
                 T(v,'loc') && L.push('LOCATION:' + v.loc); T(v,'desc') && L.push('DESCRIPTION:' + v.desc); return L.concat('END:VEVENT','END:VCALENDAR').join('\n'); }],
  crypto:['Crypto', [['coin','Coin','select','','bitcoin',['bitcoin','bitcoincash','ethereum','litecoin','dash']],['addr','Address','text','',''],['amount','Amount','text','','']],
          v => T(v,'addr') ? `${v.coin}:${T(v,'addr')}${v.amount ? '?amount=' + E(v.amount) : ''}` : ''],
  social:['Social profile', [['net','Network','select','','instagram',['facebook','x','instagram','youtube','tiktok','linkedin','github','telegram','whatsapp','snapchat']],['user','Username (or number for WhatsApp)','text','','']],
          v => { const u = T(v,'user').replace(/^@/, ''); if (!u) return ''; if (/^https?:\/\//i.test(u)) return u;
                 return ({facebook:'https://facebook.com/',x:'https://x.com/',instagram:'https://instagram.com/',youtube:'https://youtube.com/@',tiktok:'https://tiktok.com/@',linkedin:'https://linkedin.com/in/',github:'https://github.com/',telegram:'https://t.me/',whatsapp:'https://wa.me/',snapchat:'https://snapchat.com/add/'})[v.net] + u; }],
};
(function buildForms() {
  const sel = $('ctype'), box = $('fields');
  Object.entries(TYPES).forEach(([k, [label, fields]]) => {
    sel.add(new Option(label, k));
    const d = document.createElement('div'); d.id = 'ff_' + k; d.hidden = k !== 'url';
    fields.forEach(([id, lab, kind, ph, def, opts]) => {
      const fid = `f_${k}_${id}`;
      if (kind === 'check') { d.insertAdjacentHTML('beforeend', `<label class="chk"><input type="checkbox" id="${fid}"> ${lab}</label>`); return; }
      d.insertAdjacentHTML('beforeend', `<label>${lab}</label>` + (kind === 'area' ? `<textarea id="${fid}" placeholder="${ph}"></textarea>`
        : kind === 'select' ? `<select id="${fid}">${opts.map(o => `<option>${o}</option>`).join('')}</select>`
        : `<input type="${kind}" id="${fid}" placeholder="${ph}" ${kind === 'number' ? 'step="any"' : ''}>`));
      if (def) d.querySelector('#' + fid).value = def;
    });
    box.appendChild(d);
  });
  sel.onchange = () => { Object.keys(TYPES).forEach(k => $('ff_' + k).hidden = k !== sel.value); S.ov.clear(); render(); };
})();
function payload() {
  const k = $('ctype').value, v = {};
  TYPES[k][1].forEach(([id, , kind]) => { const e = $(`f_${k}_${id}`); v[id] = kind === 'check' ? e.checked : e.value; });
  return TYPES[k][2](v);
}

// ================= geometry =================
// rounded/cut rectangle with per-corner radii R=[tl,tr,br,bl]
function rrect(X, Y, W, H, R, kind) {
  const C = [[X, Y], [X + W, Y], [X + W, Y + H], [X, Y + H]], I = [[0, 1], [-1, 0], [0, -1], [1, 0]], O = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let d = '';
  C.forEach(([cx, cy], i) => {
    const r = R[i], a = `${f(cx + I[i][0] * r)} ${f(cy + I[i][1] * r)}`;
    d += (i ? 'L' : 'M') + a;
    if (r) d += kind === 'cut' ? `L${f(cx + O[i][0] * r)} ${f(cy + O[i][1] * r)}` : `A${r} ${r} 0 0 1 ${f(cx + O[i][0] * r)} ${f(cy + O[i][1] * r)}`;
  });
  return d + 'z';
}
const poly = pts => 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'z';
const starPts = (cx, cy, R, r) => [...Array(10)].map((_, i) => { const a = Math.PI * i / 5 - Math.PI / 2, q = i % 2 ? r : R; return [cx + q * Math.cos(a), cy + q * Math.sin(a)]; });
const hz = (r, c) => ((r * 73856093 ^ c * 19349663) >>> 0) % 100 / 100;

// body shapes: k box scale, r corner radius, kind round|cut, force (round every corner), pick (corners allowed),
// rule (custom per-corner), inner (concave fillets), box (custom inset box), sp (special polygon)
const SH = {
  square:{l:'Square',o:{}},
  mosaic:{l:'Mosaic',o:{k:h => .72 + .28 * h}},
  small:{l:'Small squares',o:{k:.7}},
  rounded:{l:'Rounded squares',o:{k:.9,r:.3,force:1}},
  dots:{l:'Dots',o:{k:.9,r:.5,force:1}},
  circle:{l:'Circles',o:{r:.5,force:1}},
  liquid:{l:'Liquid',o:{r:.5}},
  'liquid-in':{l:'Liquid · inner curves',o:{r:.5,inner:.5}},
  'liquid-soft':{l:'Liquid · soft',o:{r:.3,inner:.3}},
  'edge-cut':{l:'Edge cut',o:{r:.4,kind:'cut'}},
  'edge-cut-in':{l:'Edge cut · inner',o:{r:.4,kind:'cut',inner:.4}},
  octagon:{l:'Octagon',o:{r:.28,kind:'cut',force:1}},
  leaf:{l:'Leaf',o:{r:.5,force:1,pick:[1,0,1,0]}},
  leaf2:{l:'Leaf (flipped)',o:{r:.5,force:1,pick:[0,1,0,1]}},
  'zebra-h':{l:'Zebra · horizontal',o:{box:[0,.12,1,.76],r:.38,rule:(i, nb) => (i === 0 || i === 3) ? !nb.l : !nb.r}},
  'zebra-v':{l:'Zebra · vertical',o:{box:[.12,0,.76,1],r:.38,rule:(i, nb) => (i < 2) ? !nb.t : !nb.b}},
  'bars-h':{l:'Bars · horizontal',o:{box:[0,.15,1,.7],r:.35,force:1}},
  'bars-v':{l:'Bars · vertical',o:{box:[.15,0,.7,1],r:.35,force:1}},
  diamond:{l:'Diamond',o:{sp:(x, y) => poly([[x + .5, y - .1], [x + 1.1, y + .5], [x + .5, y + 1.1], [x - .1, y + .5]])}},
  star:{l:'Star',o:{sp:(x, y) => poly(starPts(x + .5, y + .5, .62, .25))}},
  plus:{l:'Plus',o:{sp:(x, y) => poly([[.33,0],[.67,0],[.67,.33],[1,.33],[1,.67],[.67,.67],[.67,1],[.33,1],[.33,.67],[0,.67],[0,.33],[.33,.33]].map(p => [x + p[0], y + p[1]]))}},
};
function cell(o, x, y, nb, h, m) {
  if (o.sp) return o.sp(x, y);
  let [bx, by, bw, bh] = o.box || (() => { const k = typeof o.k === 'function' ? o.k(h) : (o.k || 1), i = (1 - k) / 2; return [i, i, k, k]; })();
  bx = .5 + (bx - .5) * m; by = .5 + (by - .5) * m; bw *= m; bh *= m;
  const adj = [[nb.t, nb.l], [nb.t, nb.r], [nb.b, nb.r], [nb.b, nb.l]];
  const R = adj.map((a, i) => {
    let on = o.rule ? o.rule(i, nb) : (!a[0] && !a[1]);
    if (o.force) on = true; if (o.pick && !o.pick[i]) on = false;
    return on ? Math.min(o.r || 0, bw / 2, bh / 2) : 0;
  });
  let d = rrect(x + bx, y + by, bw, bh, R, o.kind);
  if (o.inner) [[nb.t && nb.l && !nb.tl, -1, -1], [nb.t && nb.r && !nb.tr, 1, -1], [nb.b && nb.r && !nb.br, 1, 1], [nb.b && nb.l && !nb.bl, -1, 1]].forEach(([on, sx, sy]) => {
    if (!on) return; const cx = x + (sx > 0 ? 1 : 0), cy = y + (sy > 0 ? 1 : 0), r = o.inner;
    d += `M${cx} ${cy}L${f(cx + sx * r)} ${cy}A${r} ${r} 0 0 ${sx * sy > 0 ? 0 : 1} ${cx} ${f(cy + sy * r)}z`;
  });
  return d;
}

// eye frames (7x7 ring) and balls (3x3): per-corner radii, drawn for the top-left eye and mirrored for the others
const FR = {
  square:['Square',[0,0,0,0]], rounded:['Rounded',[2,2,2,2]], circle:['Circle',[3.5,3.5,3.5,3.5]], soft:['Soft square',[1,1,1,1]],
  leaf:['Leaf',[3,0,3,0]], leaf2:['Leaf (flipped)',[0,3,0,3]], drop:['Drop',[3.5,3.5,3.5,0]], 'drop-out':['Corner out',[0,3,3,3]],
  cut:['Edge cut',[2,2,2,2],'cut'], 'cut-one':['Cut corner',[0,2.5,0,0],'cut'], 'leaf-soft':['Leaf soft',[2,0,2,0]],
};
const BL = {
  square:['Square',[0,0,0,0]], rounded:['Rounded',[.8,.8,.8,.8]], circle:['Circle',[1.5,1.5,1.5,1.5]],
  leaf:['Leaf',[1.5,0,1.5,0]], leaf2:['Leaf (flipped)',[0,1.5,0,1.5]], drop:['Drop',[1.5,1.5,1.5,0]], cut:['Edge cut',[.8,.8,.8,.8],'cut'],
  diamond:['Diamond'],
};
const mir = (R, i) => i === 1 ? [R[1], R[0], R[3], R[2]] : i === 2 ? [R[3], R[2], R[1], R[0]] : R;
function eyeFrame(name, x, y, i) {
  const [, R0, kind] = FR[name], R = mir(R0, i);
  return rrect(x, y, 7, 7, R, kind) + rrect(x + 1, y + 1, 5, 5, R.map(r => Math.max(0, r - 1)), kind);
}
function eyeBall(name, x, y, i) {
  if (name === 'diamond') return poly([[x + 1.5, y - .3], [x + 3.3, y + 1.5], [x + 1.5, y + 3.3], [x - .3, y + 1.5]]);
  const [, R, kind] = BL[name]; return rrect(x, y, 3, 3, mir(R, i), kind);
}
Object.entries(SH).forEach(([k, v]) => $('shape').add(new Option(v.l, k)));
Object.entries(FR).forEach(([k, v]) => $('frame').add(new Option(v[0], k)));
Object.entries(BL).forEach(([k, v]) => $('ball').add(new Option(v[0], k)));

// ================= render =================
const S = {stops: ['#000000'], logo: null, logoSrc: null, mask: null, ov: new Map(), mode: 'toggle'};
const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(u => u <= .03928 ? u / 12.92 : ((u + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };

function readCfg() {
  return {p: payload(), ecc: $('ecc').value, shape: $('shape').value, m: +$('msize').value / 100, frame: $('frame').value, ball: $('ball').value, q: +$('quiet').value,
    stops: S.stops, gm: $('gmode').value, ang: +$('gang').value, em: $('emode').value,
    fc: [0, 1, 2].map(i => $('fc' + i).value), bc: [0, 1, 2].map(i => $('bc' + i).value), bg: $('bgc').value, bgt: $('bgt').checked,
    logo: S.logo, mask: S.mask, ls: +$('lsize').value / 100, lm: +$('lmargin').value, lr: $('lround').checked, lclear: $('lclear').value, lfit: $('lfit').checked};
}
// ---- logo fitting: whole squares only, tested against a real decoder
function makeHide(c, n, L) {
  if (c.lclear === 'none') return () => false;
  const ctr = (n - 1) / 2;
  if (c.lclear === 'hug' && c.mask) { // orthogonal hull of the logo's opaque pixels, grown by the margin
    const M = c.mask, N = M.n, x0 = (n - L) / 2;
    return (r, k) => {
      const u0 = Math.max(0, Math.floor((k - x0 - c.lm) / L * N)), u1 = Math.min(N - 1, Math.ceil((k + 1 - x0 + c.lm) / L * N) - 1);
      const v0 = Math.max(0, Math.floor((r - x0 - c.lm) / L * N)), v1 = Math.min(N - 1, Math.ceil((r + 1 - x0 + c.lm) / L * N) - 1);
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) if (M.a[v * N + u]) return true;
      return false;
    };
  }
  let side = Math.ceil(L + 2 * c.lm); if (side % 2 === 0) side++; // odd, centred on the middle square
  const half = (side - 1) / 2;
  return (r, k) => Math.abs(r - ctr) <= half && Math.abs(k - ctr) <= half;
}
function decodes(c, n, hide, dark) { // worst cases: hidden squares light, dark, and noisy
  const Q = 4, px = 4, W = (n + 2 * Q) * px;
  for (let v = 0; v < 3; v++) {
    const d = new Uint8ClampedArray(W * W * 4).fill(255);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
      const on = hide(r, k) ? (v === 0 ? 0 : v === 1 ? 1 : hz(r * 3 + v, k) > .5) : dark(r, k);
      if (!on) continue;
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const i = (((r + Q) * px + y) * W + (k + Q) * px + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; }
    }
    const res = jsQR(d, W, W, {inversionAttempts: 'dontInvert'});
    if (!res || res.data !== c.p) return false;
  }
  return true;
}
function fitLogo(c, n, dark) {
  const want = c.ls * n;
  for (let L = want; L >= 2; L -= .5) {
    const hide = makeHide(c, n, L);
    if (!c.lfit || decodes(c, n, hide, dark)) return {L, hide, reduced: L < want - .01};
  }
  return {L: 2, hide: makeHide(c, n, 2), reduced: true, failed: true};
}

let svgN = 0;
function build(c, ov = new Map()) {
  if (!c.p) return {svg: '', warn: 'Fill in the content to generate a code.'};
  const qr = qrcode(0, c.ecc);
  try { qr.addData(c.p); qr.make(); } catch (e) { return {svg: '', warn: 'Content is too long for a QR code.'}; }
  const n = qr.getModuleCount(), Q = c.q, T = n + 2 * Q;
  const eyes = [[0, 0], [n - 7, 0], [0, n - 7]];
  const inEye = (r, k) => eyes.findIndex(([ex, ey]) => k >= ex && k < ex + 7 && r >= ey && r < ey + 7);
  const key = (r, k) => r * 1000 + k;
  const dark = (r, k) => { const o = ov.get(key(r, k)); return o && o.d !== undefined ? o.d : (r >= 0 && k >= 0 && r < n && k < n && qr.isDark(r, k)); };
  const dirty = new Set([...ov.keys()].map(k => inEye(Math.floor(k / 1000), k % 1000)));
  const lg = c.logo ? fitLogo(c, n, dark) : null, lsz = lg ? lg.L : 0, lc = n / 2, hidden = lg ? lg.hide : () => false;

  const stops = c.stops, solid = c.gm === 'solid' || stops.length < 2, gid = 'g' + (++svgN), lid = 'lc' + svgN;
  let defs = '', body = solid ? stops[0] : `url(#${gid})`;
  if (!solid) {
    const st = stops.map((s, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${s}"/>`).join('');
    if (c.gm === 'radial') defs = `<radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${T / 2}" cy="${T / 2}" r="${f(T * .7)}">${st}</radialGradient>`;
    else { const a = (c.gm === 'angle' ? c.ang : +c.gm) * Math.PI / 180, dx = Math.cos(a) * T / 2, dy = Math.sin(a) * T / 2;
      defs = `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${f(T / 2 - dx)}" y1="${f(T / 2 - dy)}" x2="${f(T / 2 + dx)}" y2="${f(T / 2 + dy)}">${st}</linearGradient>`; }
  }
  const efill = (i, ball) => c.em === 'body' ? body : c.em === 'one' ? (ball ? c.bc[0] : c.fc[0]) : (ball ? c.bc[i] : c.fc[i]);
  const o = SH[c.shape].o, crisp = c.shape === 'square' && c.m === 1;

  let path = '', painted = '';
  const dirtyF = ['', '', ''], dirtyB = ['', '', ''];
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
    const ei = inEye(r, k);
    if (ei >= 0 && !dirty.has(ei)) continue;
    if (!dark(r, k) || hidden(r, k)) continue;
    const nb = {t: dark(r - 1, k), r: dark(r, k + 1), b: dark(r + 1, k), l: dark(r, k - 1), tl: dark(r - 1, k - 1), tr: dark(r - 1, k + 1), br: dark(r + 1, k + 1), bl: dark(r + 1, k - 1)};
    const d = ei >= 0 ? `M${k + Q} ${r + Q}h1v1h-1z` : cell(o, k + Q, r + Q, nb, hz(r, k), c.m);
    const ov1 = ov.get(key(r, k));
    if (ov1 && ov1.c) painted += `<path d="${d}" fill="${ov1.c}"/>`;
    else if (ei >= 0) { const lx = k - eyes[ei][0], ly = r - eyes[ei][1]; (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4 ? dirtyB : dirtyF)[ei] += d; }
    else path += d;
  }
  let eyeSvg = '';
  eyes.forEach(([ex, ey], i) => {
    if (dirty.has(i)) eyeSvg += `<path d="${dirtyF[i]}" fill="${efill(i)}"/><path d="${dirtyB[i]}" fill="${efill(i, 1)}"/>`;
    else eyeSvg += `<path d="${eyeFrame(c.frame, ex + Q, ey + Q, i)}" fill="${efill(i)}" fill-rule="evenodd"/><path d="${eyeBall(c.ball, ex + Q + 2, ey + Q + 2, i)}" fill="${efill(i, 1)}"/>`;
  });
  let logo = '';
  if (lg) {
    const x = Q + lc - lsz / 2, y = Q + lc - lsz / 2;
    logo = `<defs><clipPath id="${lid}">${c.lr ? `<circle cx="${Q + lc}" cy="${Q + lc}" r="${lsz / 2}"/>` : `<rect x="${x}" y="${y}" width="${lsz}" height="${lsz}"/>`}</clipPath></defs>`
      + `<image href="${c.logo}" x="${x}" y="${y}" width="${lsz}" height="${lsz}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${lid})"/>`;
  }
  const bgSvg = c.bgt ? '' : `<rect width="${T}" height="${T}" fill="${c.bg}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T} ${T}" shape-rendering="${crisp ? 'crispEdges' : 'auto'}"><defs>${defs}</defs>${bgSvg}<path d="${path}" fill="${body}"/>${painted}${eyeSvg}${logo}</svg>`;

  // guardrails
  const cols = [...stops, ...(c.em === 'body' ? [] : [...c.fc, ...c.bc]), ...[...ov.values()].map(v => v.c).filter(Boolean)];
  const bgL = c.bgt ? 1 : lum(c.bg), worst = Math.min(...cols.map(x => (bgL + .05) / (lum(x) + .05)));
  let warn = '';
  if (worst < 1) warn = 'Lighter squares on a darker background (inverted) fail on many scanners.';
  else if (worst < 3) warn = 'Low contrast between squares and background: scanning may fail.';
  else if (dirty.has(0) || dirty.has(1) || dirty.has(2)) warn = 'You edited a corner eye: phones lock onto those first, so test before printing.';
  else if (c.logo && c.ecc !== 'H') warn = 'Logo set: use error correction H.';
  else if (lg && lg.failed) warn = 'Even the smallest logo breaks the strict test decoder: try more content or a bigger code.';
  else if (lg && lg.reduced) warn = `Logo reduced to ${Math.round(lg.L / n * 100)}% (you asked for ${Math.round(c.ls * 100)}%) so the code still scans. More content allows a bigger logo.`;
  else if (c.q < 4) warn = 'Quiet zone under 4 modules can hurt scanning.';
  return {svg, n, Q, T, warn, dark, logo: lg && {pct: Math.round(lsz / n * 100), reduced: lg.reduced, failed: lg.failed}};
}

let cur = {};
function render() {
  $('szv').textContent = Math.round($('msize').value) + '%'; $('lsv').textContent = $('lsize').value + '%'; $('lmv').textContent = $('lmargin').value; $('ltv').textContent = $('ltol').value; $('qv').textContent = $('quiet').value;
  $('gang').hidden = $('gmode').value !== 'angle';
  const em = $('emode').value; $('eyec').hidden = em === 'body';
  ['fc', 'bc'].forEach(p => [1, 2].forEach(i => $(p + i).hidden = em !== 'each'));
  cur = build(readCfg(), S.ov);
  $('svgbox').innerHTML = cur.svg || `<div style="padding:60px;color:#555;line-height:1.4">${cur.warn}</div>`;
  $('view').classList.toggle('edit', S.mode !== 'view' && !!cur.svg);
  const g = $('grid-o'), u = cur.T ? 100 / cur.T : 0; g.style.display = $('grid').checked && cur.svg ? 'block' : 'none';
  g.style.backgroundImage = 'linear-gradient(to right,rgba(124,92,255,.5) 1px,transparent 1px),linear-gradient(to bottom,rgba(124,92,255,.5) 1px,transparent 1px)'; g.style.backgroundSize = `${u}% ${u}%`;
  $('warn').textContent = cur.svg ? cur.warn : '';
  $('lstat').textContent = !S.logo ? '' : cur.logo ? `Logo covers ${cur.logo.pct}% of the width${cur.logo.reduced ? ' (reduced to keep it scannable)' : ''}.` : '';
  syncGal(); scanSoon();
}

// live scan check with an in-page decoder
let st;
function scanSoon() { clearTimeout(st); $('scan').textContent = ''; if (cur.svg) st = setTimeout(scanNow, 250); }
async function toCanvas(svg, px, flat) {
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
  if (flat) { g.fillStyle = $('bgt').checked ? '#fff' : $('bgc').value; g.fillRect(0, 0, px, px); }
  g.drawImage(img, 0, 0, px, px); return c;
}
async function scanNow() {
  const svg = cur.svg, want = readCfg().p;
  try {
    const c = await toCanvas(svg, 600, true), d = c.getContext('2d').getImageData(0, 0, 600, 600), r = jsQR(d.data, 600, 600);
    if (svg !== cur.svg) return;
    $('scan').innerHTML = r && r.data === want ? '<span style="color:#4ade80">✓ Scan check passed</span>' : '<span style="color:#ffb454">⚠ Strict test decoder could not read it. Many phones are more forgiving, but test with yours.</span>';
  } catch (e) { $('scan').textContent = ''; }
}

// ================= controls =================
function pill(parent, items, get, set) {
  const draw = () => [...parent.children].forEach(b => b.classList.toggle('on', b.dataset.k === get()));
  Object.entries(items).forEach(([k, v]) => { const b = document.createElement('button'); b.textContent = v; b.dataset.k = k; b.onclick = () => { set(k); draw(); render(); }; parent.appendChild(b); });
  draw();
}
pill($('modes'), {view: 'Off', toggle: 'Flip', paint: 'Paint', erase: 'Unpaint', restore: 'Restore', pick: 'Pick', fill: 'Fill'}, () => S.mode, k => { S.mode = k; if (k !== 'view') $('ecc').value = 'H'; });

const NEXT = ['#1d4ed8', '#e63946', '#2a9d8f', '#7c3aed', '#d97706', '#0f766e', '#be185d', '#4d7c0f'];
const newStop = () => NEXT.find(c => !S.stops.includes(c)) || '#1d4ed8'; // always a color not used yet, so the change is visible
function drawStops() {
  const p = $('stops'); p.innerHTML = '';
  S.stops.forEach((c, i) => { const e = document.createElement('input'); e.type = 'color'; e.value = c; e.oninput = () => { S.stops[i] = e.value; render(); }; p.appendChild(e); });
  const b = (t, fn) => { const x = document.createElement('button'); x.textContent = t; x.onclick = fn; p.appendChild(x); };
  b('+', () => { if (S.stops.length < 8) { S.stops.push(newStop()); drawStops(); render(); } });
  b('−', () => { if (S.stops.length > 1) { S.stops.pop(); drawStops(); render(); } });
}
[0, 1, 2].forEach(i => $('eyec').insertAdjacentHTML('beforeend', `<span class="fit">${i ? '' : 'Frame/Ball'}</span><input type="color" id="fc${i}" value="#000000" title="Eye ${i + 1} frame"><input type="color" id="bc${i}" value="#000000" title="Eye ${i + 1} ball">`));

$('gmode').addEventListener('input', () => { if ($('gmode').value !== 'solid' && S.stops.length < 2) { S.stops.push(newStop()); drawStops(); render(); } });
// edits are positional: new content or error level (changes the matrix) invalidates them
const MATRIX = ['ecc', 'quiet'];
document.querySelectorAll('#panel input:not([type=file]):not([type=color]), #panel select, #panel textarea').forEach(el => el.addEventListener('input', () => {
  if (MATRIX.includes(el.id) || el.id.startsWith('f_')) S.ov.clear();
  render();
}));
document.querySelectorAll('#panel input[type=color]').forEach(el => el.addEventListener('input', () => render()));
['lbg', 'ltol'].forEach(id => $(id).addEventListener('input', processLogo));

// ================= logo =================
$('logo').onchange = e => { const fl = e.target.files[0]; if (!fl) return; const fr = new FileReader(); fr.onload = () => setLogo(fr.result); fr.readAsDataURL(fl); };
function setLogo(src) { S.logoSrc = src; $('ecc').value = 'H'; S.ov.clear(); processLogo(); }
$('lremove').onclick = () => { S.logoSrc = S.logo = S.mask = null; $('logo').value = ''; render(); };
// draw the logo on a 640px canvas, optionally knock out its solid background, and derive a shape mask
async function processLogo() {
  if (!S.logoSrc) { S.logo = S.mask = null; return render(); }
  const img = new Image(); img.src = S.logoSrc; try { await img.decode(); } catch (e) { return; }
  const N = 640, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', {willReadFrequently: true});
  const sc = Math.min(N / (img.naturalWidth || 240), N / (img.naturalHeight || 240)), w = (img.naturalWidth || 240) * sc, h = (img.naturalHeight || 240) * sc;
  g.drawImage(img, (N - w) / 2, (N - h) / 2, w, h);
  const im = g.getImageData(0, 0, N, N);
  if ($('lbg').checked) cutBackground(im, +$('ltol').value);
  g.putImageData(im, 0, 0);
  // mask: any opaque pixel in each cell, then fill rows and columns to close holes (orthogonal hull)
  const M = 48, a = new Uint8Array(M * M), cs = N / M;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (im.data[(y * N + x) * 4 + 3] > 40) a[Math.floor(y / cs) * M + Math.floor(x / cs)] = 1;
  const rows = new Uint8Array(M * M), cols = new Uint8Array(M * M);
  for (let y = 0; y < M; y++) { let lo = -1, hi = -1; for (let x = 0; x < M; x++) if (a[y * M + x]) { if (lo < 0) lo = x; hi = x; } for (let x = lo; lo >= 0 && x <= hi; x++) rows[y * M + x] = 1; }
  for (let x = 0; x < M; x++) { let lo = -1, hi = -1; for (let y = 0; y < M; y++) if (a[y * M + x]) { if (lo < 0) lo = y; hi = y; } for (let y = lo; lo >= 0 && y <= hi; y++) cols[y * M + x] = 1; }
  for (let i = 0; i < M * M; i++) a[i] = rows[i] & cols[i];
  S.logo = c.toDataURL('image/png'); S.mask = {n: M, a}; render();
}
function cutBackground(im, tol) { // flood from the border through pixels close to the corner color
  const {data, width: W, height: H} = im, px = (x, y) => (y * W + x) * 4;
  const corners = [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]].map(([x, y]) => px(x, y)).filter(i => data[i + 3] > 200);
  if (corners.length < 2) return; // already transparent at the corners
  const ref = [0, 1, 2].map(k => Math.round(corners.reduce((s, i) => s + data[i + k], 0) / corners.length));
  const dist = i => Math.hypot(data[i] - ref[0], data[i + 1] - ref[1], data[i + 2] - ref[2]);
  if (corners.some(i => dist(i) > tol)) return; // corners disagree: not a plain background
  const seenP = new Uint8Array(W * H), st = []; let cleared = 0;
  const push = (x, y) => { const k = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || seenP[k]) return; const i = k * 4; if (data[i + 3] > 0 && dist(i) > tol) return; seenP[k] = 1; st.push(k); };
  for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); } for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
  while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; data[k * 4 + 3] = 0; cleared++; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
  if (cleared > W * H * .9) im.data.set(data.map((v, i) => i % 4 === 3 ? 255 : v)); // logo is the background color: undo
  else for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (!seenP[k] && data[k * 4 + 3] > 0 && (seenP[k - 1] || seenP[k + 1] || seenP[k - W] || seenP[k + W]) && dist(k * 4) < tol * 1.6) data[k * 4 + 3] = 90; } // soften the fringe
}
const ICONS = {
  heart: c => `<path fill="${c}" d="M12 21s-8-4.9-9.7-10C1 7.3 3.2 4 6.500 4c2 0 3.700 1 5.500 3 1.800-2 3.500-3 5.500-3 3.300 0 5.500 3.300 4.200 7C20 16.100 12 21 12 21z"/>`,
  star: c => `<path fill="${c}" d="${poly(starPts(12, 12.5, 10, 4.2))}"/>`,
  bolt: c => `<path fill="${c}" d="M13 2 4 14h6l-1 8 9-12h-6z"/>`,
  home: c => `<path fill="${c}" d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>`,
  pin: c => `<path fill="${c}" d="M12 2a7 7 0 0 0-7 7c0 5.300 7 13 7 13s7-7.700 7-13a7 7 0 0 0-7-7zm0 9.500A2.500 2.500 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z"/>`,
  phone: c => `<path fill="${c}" d="M6.600 10.800a15 15 0 0 0 6.600 6.600l2.200-2.200a1 1 0 0 1 1-.25c1.100.35 2.300.55 3.600.55a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.500a1 1 0 0 1 1 1c0 1.300.2 2.500.6 3.600a1 1 0 0 1-.25 1z"/>`,
  mail: c => `<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="${c}" stroke-width="2"/><path d="m3.500 7 8.500 6.500L20.500 7" fill="none" stroke="${c}" stroke-width="2"/>`,
  wifi: c => `<path d="M2 9a15 15 0 0 1 20 0M5 12.500a10.500 10.500 0 0 1 14 0M8.500 16a5.500 5.500 0 0 1 7 0" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="19.500" r="1.600" fill="${c}"/>`,
  link: c => `<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`,
  check: c => `<circle cx="12" cy="12" r="10" fill="${c}"/><path d="m7 12.500 3.500 3.500L17 9" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>`,
  chat: c => `<path fill="${c}" d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>`,
  user: c => `<circle cx="12" cy="8" r="4.500" fill="${c}"/><path fill="${c}" d="M3 21c0-5 4-7.500 9-7.500s9 2.500 9 7.500z"/>`,
  cart: c => `<path d="M2 3h3l2.500 12h11L21 7H6" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/><circle cx="9" cy="20" r="1.800" fill="${c}"/><circle cx="17" cy="20" r="1.800" fill="${c}"/>`,
  music: c => `<path d="M9 18V5l12-2v13" fill="none" stroke="${c}" stroke-width="2"/><circle cx="6.500" cy="18" r="3" fill="${c}"/><circle cx="18.500" cy="16" r="3" fill="${c}"/>`,
};
const iconSvg = k => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${ICONS[k]($('logoc').value)}</svg>`;
function drawIcons() { $('icons').innerHTML = ''; Object.keys(ICONS).forEach(k => { const b = document.createElement('button'); b.title = k; b.innerHTML = iconSvg(k); b.onclick = () => setLogo('data:image/svg+xml;utf8,' + encodeURIComponent(iconSvg(k))); $('icons').appendChild(b); }); }
$('logoc').addEventListener('input', drawIcons); drawIcons();

// ================= editing =================
let hist = [], redo = [], drag = false, seen = new Set(), start = null;
const snap = () => hist.push(new Map(S.ov)), key = (r, c) => r * 1000 + c;
const inb = (r, c) => r >= 0 && c >= 0 && r < cur.n && c < cur.n;
const pos = e => { const b = $('view').getBoundingClientRect(), u = cur.T / b.width; return [Math.floor((e.clientY - b.top) * u - cur.Q), Math.floor((e.clientX - b.left) * u - cur.Q)]; };
const setMode = k => { S.mode = k; document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); };
function expand(list) { // add mirrored squares, drop out-of-range and already-touched ones
  const m = $('mirror').value, n = cur.n, out = new Map();
  list.forEach(([r, c]) => { const pts = [[r, c]]; if (m === 'h' || m === 'both') pts.push([r, n - 1 - c]); if (m === 'v' || m === 'both') pts.push([n - 1 - r, c]); if (m === 'both') pts.push([n - 1 - r, n - 1 - c]);
    pts.forEach(p => inb(p[0], p[1]) && !seen.has(key(p[0], p[1])) && out.set(key(p[0], p[1]), p)); });
  return [...out.values()];
}
function apply(list) {
  list = expand(list); if (!list.length) return;
  list.forEach(([r, c]) => {
    const k = key(r, c); seen.add(k); const o = {...(S.ov.get(k) || {})};
    if (S.mode === 'toggle') o.d = !cur.dark(r, c);
    else if (S.mode === 'paint' || S.mode === 'fill') { o.c = $('paintc').value; if (!cur.dark(r, c)) o.d = true; }
    else if (S.mode === 'erase') delete o.c;
    else if (S.mode === 'restore') { S.ov.delete(k); return; }
    S.ov.set(k, o);
  });
  render();
}
const around = (r, c) => { const b = +$('brush').value >> 1, l = []; for (let i = r - b; i <= r + b; i++) for (let j = c - b; j <= c + b; j++) l.push([i, j]); return l; };
function flood(r, c) { // connected dark squares of the same edit-color
  if (!cur.dark(r, c)) return [[r, c]];
  const col = (S.ov.get(key(r, c)) || {}).c, seenF = new Set([key(r, c)]), q = [[r, c]], out = [];
  while (q.length) { const [a, b] = q.pop(); out.push([a, b]); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => { const x = a + dr, y = b + dc, k = key(x, y);
    if (inb(x, y) && !seenF.has(k) && cur.dark(x, y) && (S.ov.get(k) || {}).c === col) { seenF.add(k); q.push([x, y]); } }); }
  return out;
}
const rectList = (a, b) => { const l = []; for (let r = Math.min(a[0], b[0]); r <= Math.max(a[0], b[0]); r++) for (let c = Math.min(a[1], b[1]); c <= Math.max(a[1], b[1]); c++) l.push([r, c]); return l; };
function showCursor(a, b) { // hover / rubber-band box
  const el = $('cursor'); if (!cur.svg || S.mode === 'view' || !a) { el.style.display = 'none'; return; }
  let r0, c0, r1, c1;
  if (b) [r0, c0, r1, c1] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  else { const h = +$('brush').value >> 1, st = $('estyle').value; [r0, c0, r1, c1] = st === 'row' ? [a[0], 0, a[0], cur.n - 1] : st === 'col' ? [0, a[1], cur.n - 1, a[1]] : [a[0] - h, a[1] - h, a[0] + h, a[1] + h]; }
  const u = 100 / cur.T; Object.assign(el.style, {display: 'block', left: (c0 + cur.Q) * u + '%', top: (r0 + cur.Q) * u + '%', width: (c1 - c0 + 1) * u + '%', height: (r1 - r0 + 1) * u + '%'});
}
$('view').onpointerdown = e => {
  if (S.mode === 'view' || !cur.svg) return;
  const [r, c] = pos(e); if (!inb(r, c)) return;
  if (S.mode === 'pick') { const o = S.ov.get(key(r, c)); $('paintc').value = o && o.c ? o.c : S.stops[0]; setMode('paint'); return; }
  snap(); redo = []; seen = new Set(); const st = $('estyle').value;
  if (S.mode === 'fill') return apply(flood(r, c));
  if (st === 'row') return apply([...Array(cur.n)].map((_, i) => [r, i]));
  if (st === 'col') return apply([...Array(cur.n)].map((_, i) => [i, c]));
  drag = true; start = [r, c];
  if (st === 'free') apply(around(r, c)); else showCursor(start, start);
};
addEventListener('pointermove', e => {
  if (!cur.svg) return; const [r, c] = pos(e), over = inb(r, c) && $('view').contains(e.target);
  if (drag) { if ($('estyle').value === 'free') { over && apply(around(r, c)); } else showCursor(start, [Math.max(0, Math.min(cur.n - 1, r)), Math.max(0, Math.min(cur.n - 1, c))]); }
  showCursor(over && !(drag && $('estyle').value === 'rect') ? [r, c] : (drag ? null : null)); 
  if (drag && $('estyle').value === 'rect') showCursor(start, [Math.max(0, Math.min(cur.n - 1, r)), Math.max(0, Math.min(cur.n - 1, c))]);
});
addEventListener('pointerup', e => {
  if (drag && $('estyle').value === 'rect') { const [r, c] = pos(e); apply(rectList(start, [Math.max(0, Math.min(cur.n - 1, r)), Math.max(0, Math.min(cur.n - 1, c))])); }
  drag = false; if (!$('view').contains(e.target)) showCursor(null);
});
$('view').onpointerleave = () => !drag && showCursor(null);
$('grid').oninput = render; $('estyle').oninput = () => showCursor(null);
const undo = () => { if (hist.length) { redo.push(new Map(S.ov)); S.ov = hist.pop(); render(); } };
const redoF = () => { if (redo.length) { hist.push(new Map(S.ov)); S.ov = redo.pop(); render(); } };
$('undo').onclick = undo; $('redo').onclick = redoF;
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? redoF() : undo(); } });
$('reset').onclick = () => { snap(); S.ov.clear(); render(); };
$('scatter').onclick = () => {
  if (!cur.svg) return; snap();
  const pal = S.stops.length > 1 ? S.stops : [S.stops[0], '#e63946', '#1d4ed8'];
  for (let r = 0; r < cur.n; r++) for (let c = 0; c < cur.n; c++) if (cur.dark(r, c)) { const o = {...(S.ov.get(key(r, c)) || {})}; o.c = pal[Math.floor(Math.random() * pal.length)]; S.ov.set(key(r, c), o); }
  render();
};
$('photopea').onclick = async () => { // hash URLs cannot carry a 1024px PNG; open a tab that iframes Photopea and posts the bytes
  if (!cur.svg) return;
  const w = window.open('about:blank', '_blank');
  if (!w) { $('warn').textContent = 'Pop-up blocked: allow pop-ups to edit in Photopea.'; return; }
  try {
    const data = (await toCanvas(cur.svg, 1024, false)).toDataURL('image/png');
    const pea = 'https://www.photopea.com#' + encodeURIComponent(JSON.stringify({environment: {}}));
    const html = `<!DOCTYPE html><title>Photopea</title><style>html,body,iframe{margin:0;border:0;width:100%;height:100%}</style><iframe id="p" src="${pea}"></iframe><script>
const data=${JSON.stringify(data)}, p=document.getElementById('p'), bin=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));
let sent=0; addEventListener('message', e => { if (!sent && e.data==='done' && e.source===p.contentWindow) { sent=1; p.contentWindow.postMessage(bin.buffer, '*'); } });
<\/script>`;
    w.location = URL.createObjectURL(new Blob([html], {type: 'text/html'}));
  } catch (e) { w.close(); $('warn').textContent = 'Could not prepare the image for Photopea.'; }
};

// ================= preview galleries =================
const gal = {};
function gallery(id, thumb) { const sel = $(id); sel.hidden = true; const d = document.createElement('div'); d.className = 'gal'; sel.after(d); gal[id] = {d, thumb, sig: ''}; }
const PAT = ['11010', '01111', '11101', '10111', '01101'].map(r => [...r].map(Number));
const svgBox = (vb, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><rect x="-1" y="-1" width="20" height="20" fill="#fff"/>${inner}</svg>`;
gallery('shape', (k, col) => { const d = (r, c) => r >= 0 && c >= 0 && r < 5 && c < 5 && PAT[r][c] === 1; let path = '';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (d(r, c)) path += cell(SH[k].o, c, r, {t: d(r - 1, c), r: d(r, c + 1), b: d(r + 1, c), l: d(r, c - 1), tl: d(r - 1, c - 1), tr: d(r - 1, c + 1), br: d(r + 1, c + 1), bl: d(r + 1, c - 1)}, hz(r, c), 1);
  return svgBox('-.3 -.3 5.6 5.6', `<path d="${path}" fill="${col}"/>`); });
gallery('frame', (k, col) => svgBox('-.5 -.5 8 8', `<path d="${eyeFrame(k, 0, 0, 0)}" fill="${col}" fill-rule="evenodd"/><path d="${eyeBall($('ball').value, 2, 2, 0)}" fill="${col}"/>`));
gallery('ball', (k, col) => svgBox('-.5 -.5 8 8', `<path d="${eyeFrame($('frame').value, 0, 0, 0)}" fill="${col}" fill-rule="evenodd"/><path d="${eyeBall(k, 2, 2, 0)}" fill="${col}"/>`));
gallery('gmode', v => { const pal = S.stops.length > 1 ? S.stops : [S.stops[0], '#7c5cff'], l = pal.join(','), css = v === 'solid' ? S.stops[0] : v === 'radial' ? `radial-gradient(circle,${l})` : `linear-gradient(${(v === 'angle' ? +$('gang').value : +v) + 90}deg,${l})`;
  return `<div style="width:100%;aspect-ratio:1;border-radius:5px;background:${css}"></div>`; });
function syncGal() {
  const col = S.stops[0] || '#000';
  Object.entries(gal).forEach(([id, g]) => {
    const sig = [id, col, id === 'frame' ? $('ball').value : id === 'ball' ? $('frame').value : id === 'gmode' ? S.stops.join() + $('gang').value : ''].join('|');
    if (sig !== g.sig) { g.sig = sig; g.d.innerHTML = '';
      [...$(id).options].forEach(o => { const b = document.createElement('button'); b.title = o.text; b.dataset.v = o.value; b.innerHTML = g.thumb(o.value, col);
        b.onclick = () => { $(id).value = o.value; $(id).dispatchEvent(new Event('input', {bubbles: true})); }; g.d.appendChild(b); }); }
    [...g.d.children].forEach(b => b.classList.toggle('sel', b.dataset.v === $(id).value));
  });
}

// ================= themes =================
const D = {shape: 'square', frame: 'square', ball: 'square', gmode: 'solid', gang: 45, stops: ['#000000'], emode: 'body', fc: ['#000000', '#000000', '#000000'], bc: ['#000000', '#000000', '#000000'], bgc: '#ffffff'};
const THEMES = {
  Classic: {},
  Ocean: {shape: 'rounded', frame: 'rounded', ball: 'circle', gmode: '45', stops: ['#0b3d91', '#00a6a6'], emode: 'one', fc: ['#0b3d91'], bc: ['#00a6a6']},
  Sunset: {shape: 'liquid', frame: 'circle', ball: 'circle', gmode: '45', stops: ['#b00020', '#e85d04']},
  Forest: {shape: 'leaf', frame: 'leaf', ball: 'leaf', gmode: '90', stops: ['#0b4d2a', '#2d8f4e']},
  Berry: {shape: 'dots', frame: 'rounded', ball: 'circle', gmode: '45', stops: ['#5b0f6b', '#c2185b']},
  Midnight: {shape: 'liquid-in', frame: 'rounded', ball: 'rounded', stops: ['#0d1b4a'], emode: 'one', fc: ['#0d1b4a'], bc: ['#e63946']},
  Candy: {shape: 'dots', frame: 'circle', ball: 'circle', gmode: '0', stops: ['#d81b60', '#8e24aa', '#3949ab']},
  Gold: {shape: 'edge-cut', frame: 'cut', ball: 'cut', gmode: '90', stops: ['#6b4e00', '#b8860b']},
  Zebra: {shape: 'zebra-h', frame: 'square', ball: 'square', stops: ['#111111']},
  'Zebra V': {shape: 'zebra-v', frame: 'rounded', ball: 'rounded', stops: ['#1b1b1b']},
  Stars: {shape: 'star', frame: 'circle', ball: 'circle', stops: ['#1a237e']},
  Mosaic: {shape: 'mosaic', frame: 'square', ball: 'square', gmode: 'radial', stops: ['#004d40', '#00897b']},
  Rainbow: {shape: 'small', frame: 'rounded', ball: 'rounded', gmode: '0', stops: ['#c62828', '#ef6c00', '#2e7d32', '#1565c0', '#6a1b9a'], emode: 'each', fc: ['#c62828', '#2e7d32', '#1565c0'], bc: ['#ef6c00', '#1565c0', '#6a1b9a']},
  Retro: {shape: 'diamond', frame: 'square', ball: 'diamond', gmode: '45', stops: ['#7f1d1d', '#7c2d12'], bgc: '#fdf0d5'},
  Mint: {shape: 'liquid-soft', frame: 'soft', ball: 'rounded', stops: ['#134e4a'], bgc: '#ecfdf5'},
  Coffee: {shape: 'rounded', frame: 'leaf', ball: 'leaf2', gmode: '90', stops: ['#3e2723', '#795548'], bgc: '#f5ebe0'},
  Blueprint: {shape: 'bars-v', frame: 'square', ball: 'square', stops: ['#0d47a1'], bgc: '#e3f2fd'},
  Plus: {shape: 'plus', frame: 'soft', ball: 'rounded', stops: ['#212121']},
  Cyber: {shape: 'octagon', frame: 'cut', ball: 'cut', gmode: '135', stops: ['#0f172a', '#7c3aed']},
  Drops: {shape: 'circle', frame: 'drop', ball: 'drop', gmode: 'radial', stops: ['#0369a1', '#0c4a6e']},
  Zen: {shape: 'edge-cut-in', frame: 'leaf-soft', ball: 'leaf', stops: ['#292524'], bgc: '#fafaf9'},
};
function themeCfg(t) {
  const c = {...D, ...t, fc: [...(t.fc || D.fc)], bc: [...(t.bc || D.bc)]};
  while (c.fc.length < 3) c.fc.push(c.fc[0]); while (c.bc.length < 3) c.bc.push(c.bc[0]);
  return c;
}
function setVal(id, v) { const e = $(id); e.type === 'checkbox' ? e.checked = v : e.value = v; }
function applyTheme(t) {
  const c = themeCfg(t);
  ['shape', 'frame', 'ball', 'gmode', 'gang', 'emode', 'bgc'].forEach(k => setVal(k, c[k]));
  c.fc.forEach((v, i) => setVal('fc' + i, v)); c.bc.forEach((v, i) => setVal('bc' + i, v));
  $('bgt').checked = false; $('msize').value = 100;
  S.stops = [...c.stops]; drawStops(); render();
}
function drawThemes() {
  Object.entries(THEMES).forEach(([name, t]) => {
    const c = themeCfg(t);
    const r = build({p: 'XioideQR', ecc: 'M', shape: c.shape, m: 1, frame: c.frame, ball: c.ball, q: 1, stops: c.stops, gm: c.gmode, ang: 45, em: c.emode, fc: c.fc, bc: c.bc, bg: c.bgc, bgt: false, logo: null, ls: .2, lm: 1, lr: false, lclear: 'block', lfit: false});
    const b = document.createElement('button'); b.title = name; b.innerHTML = r.svg; b.onclick = () => applyTheme(t); $('themes').appendChild(b);
  });
}

// ================= export / project =================
const flatBlob = async (px, type, q) => { const c = await toCanvas(cur.svg, px, type !== 'image/png'); return new Promise(res => c.toBlob(res, type, q)); };
function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const px = () => +$('osize').value;
$('dsvg').onclick = () => cur.svg && save(new Blob([cur.svg], {type: 'image/svg+xml'}), 'xioideqr.svg');
$('dpng').onclick = async () => cur.svg && save(await flatBlob(px(), 'image/png'), 'xioideqr.png');
$('djpg').onclick = async () => cur.svg && save(await flatBlob(px(), 'image/jpeg', .95), 'xioideqr.jpg');
$('dcopy').onclick = async () => { if (!cur.svg) return; try { await navigator.clipboard.write([new ClipboardItem({'image/png': await flatBlob(px(), 'image/png')})]); $('dcopy').textContent = 'Copied ✓'; } catch (e) { $('dcopy').textContent = 'Copy blocked'; } setTimeout(() => $('dcopy').textContent = 'Copy', 1500); };
function pdf(jpg, w) { // single-page PDF around one JPEG
  const enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const add = b => { if (typeof b === 'string') b = enc.encode(b); parts.push(b); len += b.length; };
  const obj = (n, body, stream) => { off[n] = len; add(`${n} 0 obj\n${body}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
  const s = 288, c = `q ${s} 0 0 ${s} 0 0 cm /Im0 Do Q`;
  add('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${s} ${s}]/Contents 4 0 R/Resources<</XObject<</Im0 5 0 R>>>>>>`); obj(4, `<</Length ${c.length}>>`, c);
  obj(5, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${w}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
  const x = len; add('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(n => String(off[n]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, {type: 'application/pdf'});
}
$('dpdf').onclick = async () => { if (!cur.svg) return; const w = Math.min(px(), 2048); save(pdf(new Uint8Array(await (await flatBlob(w, 'image/jpeg', .95)).arrayBuffer()), w), 'xioideqr.pdf'); };

const fieldIds = () => [...document.querySelectorAll('#panel [id]')].filter(e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && e.type !== 'file').map(e => e.id);
$('dsave').onclick = () => {
  const vals = {}; fieldIds().forEach(id => vals[id] = $(id).type === 'checkbox' ? $(id).checked : $(id).value);
  save(new Blob([JSON.stringify({vals, stops: S.stops, logo: S.logoSrc, ov: [...S.ov]})], {type: 'application/json'}), 'xioideqr-design.json');
};
$('dload').onclick = () => $('floadf').click();
$('floadf').onchange = async e => {
  const fl = e.target.files[0]; if (!fl) return;
  try {
    const j = JSON.parse(await fl.text()); Object.entries(j.vals).forEach(([id, v]) => $(id) && setVal(id, v));
    Object.keys(TYPES).forEach(k => $('ff_' + k).hidden = k !== $('ctype').value);
    S.stops = j.stops; S.ov = new Map(j.ov); drawStops(); S.logoSrc = j.logo; j.logo ? await processLogo() : (S.logo = S.mask = null, render());
  } catch (err) { $('warn').textContent = 'Could not load that design file.'; }
  e.target.value = '';
};

drawThemes(); drawStops(); render();
