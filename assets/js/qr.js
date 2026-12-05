/* QR code encoder, written for jpmishra.com. No dependencies, no network, no storage.
 *
 * Implements ISO/IEC 18004 "Model 2" QR codes: byte mode (UTF-8), versions 1 to 40, error correction
 * levels L, M, Q and H, Reed-Solomon over GF(256), all eight masks with the standard penalty scoring.
 * The data tables (error-correction codewords and block counts per version) come from the public standard.
 *
 *   var qr = JPQR.encode("https://example.com", { ecl: "M" });   // qr.size, qr.get(x, y) -> true when dark
 *   JPQR.draw(canvas, qr, { px: 1000, logo: canvasOrImage });     // crisp canvas, whole-pixel modules
 *   JPQR.svg(qr, { px: 1000, logo: canvas });                     // string
 *
 * "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
 */
(function (root) {
  "use strict";

  var ECL = { L: { ord: 0, fmt: 1 }, M: { ord: 1, fmt: 0 }, Q: { ord: 2, fmt: 3 }, H: { ord: 3, fmt: 2 } };

  // Index = version (0 is unused). Rows: L, M, Q, H.
  var ECC_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  ];
  var NUM_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  ];

  function utf8(str) {
    if (typeof TextEncoder !== "undefined") return Array.prototype.slice.call(new TextEncoder().encode(str));
    var s = unescape(encodeURIComponent(str)), out = [], i;
    for (i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function rawModules(ver) {
    var r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var a = Math.floor(ver / 7) + 2;
      r -= (25 * a - 10) * a - 55;
      if (ver >= 7) r -= 36;
    }
    return r;
  }
  function dataCodewords(ver, ecl) {
    return Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ecl.ord][ver] * NUM_BLOCKS[ecl.ord][ver];
  }

  /* ---- Reed-Solomon over GF(2^8), polynomial 0x11D ---- */
  function gfMul(x, y) {
    var z = 0, i;
    for (i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  function rsDivisor(degree) {
    var res = [], i, j, root = 1;
    for (i = 0; i < degree; i++) res.push(0);
    res[degree - 1] = 1;
    for (i = 0; i < degree; i++) {
      for (j = 0; j < degree; j++) {
        res[j] = gfMul(res[j], root);
        if (j + 1 < degree) res[j] ^= res[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return res;
  }
  function rsRemainder(data, divisor) {
    var res = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      var factor = b ^ res.shift();
      res.push(0);
      divisor.forEach(function (coef, i) { res[i] ^= gfMul(coef, factor); });
    });
    return res;
  }

  function addEcc(data, ver, ecl) {
    var nBlocks = NUM_BLOCKS[ecl.ord][ver], eccLen = ECC_PER_BLOCK[ecl.ord][ver];
    var raw = Math.floor(rawModules(ver) / 8);
    var nShort = nBlocks - raw % nBlocks, shortLen = Math.floor(raw / nBlocks);
    var blocks = [], div = rsDivisor(eccLen), i, k = 0;
    for (i = 0; i < nBlocks; i++) {
      var dat = data.slice(k, k + shortLen - eccLen + (i < nShort ? 0 : 1));
      k += dat.length;
      var ecc = rsRemainder(dat, div);
      if (i < nShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var out = [], j;
    for (i = 0; i < blocks[0].length; i++) {
      for (j = 0; j < blocks.length; j++) {
        if (i !== shortLen - eccLen || j >= nShort) out.push(blocks[j][i]);
      }
    }
    return out;
  }

  /* ---- matrix ---- */
  function Matrix(ver, ecl) {
    this.version = ver; this.ecl = ecl; this.size = ver * 4 + 17;
    var n = this.size, y;
    this.m = []; this.f = [];
    for (y = 0; y < n; y++) {
      this.m.push(new Array(n).fill(false));
      this.f.push(new Array(n).fill(false));
    }
  }
  Matrix.prototype.setFn = function (x, y, dark) { this.m[y][x] = dark; this.f[y][x] = true; };

  Matrix.prototype.drawFunctionPatterns = function () {
    var n = this.size, i, j, self = this;
    for (i = 0; i < n; i++) { this.setFn(6, i, i % 2 === 0); this.setFn(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < n && y >= 0 && y < n) self.setFn(x, y, d !== 2 && d !== 4);
      }
    }
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    var pos = alignPositions(this.version), na = pos.length;
    for (i = 0; i < na; i++) for (j = 0; j < na; j++) {
      if (!((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0))) {
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
          this.setFn(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
    this.drawFormat(0);
    this.drawVersion();
  };

  function alignPositions(ver) {
    if (ver === 1) return [];
    var na = Math.floor(ver / 7) + 2, size = ver * 4 + 17;
    var step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2;
    var res = [6], p;
    for (p = size - 7; res.length < na; p -= step) res.splice(1, 0, p);
    return res;
  }

  function bit(x, i) { return ((x >>> i) & 1) !== 0; }

  Matrix.prototype.drawFormat = function (mask) {
    var data = (this.ecl.fmt << 3) | mask, rem = data, i, n = this.size;
    for (i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;
    for (i = 0; i <= 5; i++) this.setFn(8, i, bit(bits, i));
    this.setFn(8, 7, bit(bits, 6)); this.setFn(8, 8, bit(bits, 7)); this.setFn(7, 8, bit(bits, 8));
    for (i = 9; i < 15; i++) this.setFn(14 - i, 8, bit(bits, i));
    for (i = 0; i < 8; i++) this.setFn(n - 1 - i, 8, bit(bits, i));
    for (i = 8; i < 15; i++) this.setFn(8, n - 15 + i, bit(bits, i));
    this.setFn(8, n - 8, true);
  };

  Matrix.prototype.drawVersion = function () {
    if (this.version < 7) return;
    var rem = this.version, i, n = this.size;
    for (i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    var bits = (this.version << 12) | rem;
    for (i = 0; i < 18; i++) {
      var c = bit(bits, i), a = n - 11 + i % 3, b = Math.floor(i / 3);
      this.setFn(a, b, c); this.setFn(b, a, c);
    }
  };

  Matrix.prototype.drawCodewords = function (data) {
    var n = this.size, i = 0, right, vert, j;
    for (right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (vert = 0; vert < n; vert++) {
        for (j = 0; j < 2; j++) {
          var x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - vert : vert;
          if (!this.f[y][x] && i < data.length * 8) { this.m[y][x] = bit(data[i >>> 3], 7 - (i & 7)); i++; }
        }
      }
    }
  };

  Matrix.prototype.applyMask = function (mask) {
    var n = this.size, x, y;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var inv;
      switch (mask) {
        case 0: inv = (x + y) % 2 === 0; break;
        case 1: inv = y % 2 === 0; break;
        case 2: inv = x % 3 === 0; break;
        case 3: inv = (x + y) % 3 === 0; break;
        case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
        case 5: inv = x * y % 2 + x * y % 3 === 0; break;
        case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break;
        default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0;
      }
      if (!this.f[y][x] && inv) this.m[y][x] = !this.m[y][x];
    }
  };

  Matrix.prototype.penalty = function () {
    var n = this.size, m = this.m, x, y, k, p = 0, dark = 0;
    // rule 1: runs of 5 or more; rule 3: finder-like 1:1:3:1:1 with a light border
    var P1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], P2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    function line(get) {
      var run = 1, i, s = 0;
      for (i = 1; i < n; i++) {
        if (get(i) === get(i - 1)) { run++; } else { if (run >= 5) s += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) s += 3 + (run - 5);
      for (i = 0; i + 11 <= n; i++) {
        var a = true, b = true, t;
        for (t = 0; t < 11; t++) {
          var v = get(i + t) ? 1 : 0;
          if (v !== P1[t]) a = false;
          if (v !== P2[t]) b = false;
          if (!a && !b) break;
        }
        if (a) s += 40;
        if (b) s += 40;
      }
      return s;
    }
    for (y = 0; y < n; y++) p += line(function (i) { return m[y][i]; });
    for (x = 0; x < n; x++) p += line(function (i) { return m[i][x]; });
    // rule 2: 2x2 blocks
    for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) {
      var c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3;
    }
    // rule 4: dark/light balance
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (m[y][x]) dark++;
    var total = n * n;
    k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    return p + Math.max(0, k) * 10;
  };

  /**
   * @param {string} text
   * @param {{ecl?: "L"|"M"|"Q"|"H", boost?: boolean}} [opts]  boost (default true) raises the level when it costs no extra size
   */
  function encode(text, opts) {
    opts = opts || {};
    var ecl = ECL[opts.ecl || "M"];
    if (!ecl) throw new Error("Unknown error correction level");
    var bytes = utf8(String(text)), ver, cap;
    for (ver = 1; ver <= 40; ver++) {
      var need = 4 + (ver <= 9 ? 8 : 16) + 8 * bytes.length;
      if (need <= dataCodewords(ver, ecl) * 8) break;
    }
    if (ver > 40) throw new Error("Too much data for a QR code. Please shorten it.");
    if (opts.boost !== false) {
      ["M", "Q", "H"].forEach(function (name) {
        var e = ECL[name];
        if (e.ord > ecl.ord && 4 + (ver <= 9 ? 8 : 16) + 8 * bytes.length <= dataCodewords(ver, e) * 8) ecl = e;
      });
    }
    cap = dataCodewords(ver, ecl) * 8;

    var bits = [];
    function put(v, len) { for (var i = len - 1; i >= 0; i--) bits.push((v >>> i) & 1); }
    put(4, 4);                                   // byte mode
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, cap - bits.length));      // terminator
    while (bits.length % 8) bits.push(0);
    var data = [], i;
    for (i = 0; i < bits.length; i += 8) {
      var v = 0, t;
      for (t = 0; t < 8; t++) v = (v << 1) | bits[i + t];
      data.push(v);
    }
    for (var pad = 0xEC; data.length < cap / 8; pad ^= 0xEC ^ 0x11) data.push(pad);

    var all = addEcc(data, ver, ecl);
    var mx = new Matrix(ver, ecl);
    mx.drawFunctionPatterns();
    mx.drawCodewords(all);

    var best = 0, bestP = Infinity, mask;
    for (mask = 0; mask < 8; mask++) {
      mx.applyMask(mask); mx.drawFormat(mask);
      var p = mx.penalty();
      if (p < bestP) { bestP = p; best = mask; }
      mx.applyMask(mask);                        // undo
    }
    mx.applyMask(best); mx.drawFormat(best);

    var grid = mx.m;
    return {
      version: ver, size: mx.size, ecl: Object.keys(ECL).filter(function (k) { return ECL[k] === ecl; })[0], mask: best,
      get: function (x, y) { return x >= 0 && y >= 0 && x < mx.size && y < mx.size && grid[y][x]; }
    };
  }

  /* ---- drawing ---- */
  var QUIET = 4;           // modules of white around the code (the standard asks for 4)
  var LOGO_FRACTION = 0.05; // logo edge = 5% of the image edge: 50 px on a 1000 px image

  function layout(qr, px) {
    var total = qr.size + QUIET * 2;
    var mod = Math.max(1, Math.floor(px / total));
    var off = Math.floor((px - qr.size * mod) / 2);
    return { mod: mod, off: off };
  }

  function drawLogo(ctx, px, logo) {
    var L = Math.round(px * LOGO_FRACTION), pad = Math.max(2, Math.round(L * 0.14));
    var c = Math.round(px / 2), x = c - Math.round(L / 2), y = x;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - pad, y - pad, L + pad * 2, L + pad * 2);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logo, x, y, L, L);
  }

  function draw(canvas, qr, o) {
    o = o || {};
    var px = o.px || 1000, lay = layout(qr, px), ctx = canvas.getContext("2d"), x, y;
    canvas.width = px; canvas.height = px;
    ctx.fillStyle = o.bg || "#ffffff"; ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = o.fg || "#000000";
    for (y = 0; y < qr.size; y++) {
      for (x = 0; x < qr.size; x++) {
        if (qr.get(x, y)) ctx.fillRect(lay.off + x * lay.mod, lay.off + y * lay.mod, lay.mod, lay.mod);
      }
    }
    if (o.logo) drawLogo(ctx, px, o.logo);
    return canvas;
  }

  function svg(qr, o) {
    o = o || {};
    var px = o.px || 1000, total = qr.size + QUIET * 2, x, y, d = "";
    for (y = 0; y < qr.size; y++) {
      x = 0;
      while (x < qr.size) {
        if (qr.get(x, y)) {
          var s = x;
          while (x < qr.size && qr.get(x, y)) x++;
          d += "M" + (s + QUIET) + " " + (y + QUIET) + "h" + (x - s) + "v1h-" + (x - s) + "z";
        } else x++;
      }
    }
    var out = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + px + '" height="' + px + '" viewBox="0 0 ' + total + " " + total + '" shape-rendering="crispEdges">'
      + '<rect width="' + total + '" height="' + total + '" fill="' + (o.bg || "#ffffff") + '"/>'
      + '<path fill="' + (o.fg || "#000000") + '" d="' + d + '"/>';
    if (o.logo) {
      var L = total * LOGO_FRACTION, pad = Math.max(0.3, L * 0.14), c = total / 2;
      out += '<rect x="' + (c - L / 2 - pad).toFixed(3) + '" y="' + (c - L / 2 - pad).toFixed(3) + '" width="' + (L + pad * 2).toFixed(3) + '" height="' + (L + pad * 2).toFixed(3) + '" fill="#ffffff"/>'
        + '<image x="' + (c - L / 2).toFixed(3) + '" y="' + (c - L / 2).toFixed(3) + '" width="' + L.toFixed(3) + '" height="' + L.toFixed(3) + '" preserveAspectRatio="xMidYMid meet" xlink:href="' + o.logo.toDataURL("image/png") + '"/>';
    }
    return out + "</svg>";
  }

  /** Turns any picture into a pure black and white square of the given size (transparent areas become white). */
  function logoToBW(img, size) {
    var c = document.createElement("canvas"), ctx;
    c.width = c.height = size; ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size);
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = Math.min(size / w, size / h);
    var dw = w * s, dh = h * s;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
    var id = ctx.getImageData(0, 0, size, size), d = id.data, i;
    for (i = 0; i < d.length; i += 4) {
      var a = d[i + 3] / 255;
      var lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * a + 255 * (1 - a);
      var v = lum < 140 ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
    return c;
  }

  var api = { encode: encode, draw: draw, svg: svg, logoToBW: logoToBW, LOGO_FRACTION: LOGO_FRACTION };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.JPQR = api;
})(typeof window !== "undefined" ? window : this);
