/* Abidora Shop · scroll scenes, wardrobe, spotlight, runway, bag */
(function(){
  'use strict';
  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function(v, a, b){ return Math.max(a, Math.min(b, v)); };
  var lerp = function(a, b, t){ return a + (b - a) * t; };
  var range = function(p, a, b){ return clamp((p - a) / (b - a), 0, 1); };
  var easeIO = function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeO = function(t){ return 1 - Math.pow(1 - t, 3); };
  var tk = function(n){ return '৳' + Number(n || 0).toLocaleString('en-IN'); };
  var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
  var isPhone = function(){ return innerWidth <= 760; };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var CAT = null, P = {}, ORDER = [];
  var vw = innerWidth, vh = innerHeight;

  /* ---------- section progress ---------- */
  function prog(sec){
    var r = sec.getBoundingClientRect();
    var len = sec.offsetHeight - vh;
    return len > 0 ? clamp(-r.top / len, 0, 1) : 0;
  }
  function inView(sec){ var r = sec.getBoundingClientRect(); return r.bottom > -50 && r.top < vh + 50; }

  /* =========================================================
     1. ATELIER HERO (canvas: still photo -> video frames -> doorway)
     ========================================================= */
  var hero = $('#atelier'), canvas = $('#heroCanvas'), ctx = canvas.getContext('2d');
  var still = new Image(), stillPhone = new Image(), frames = [], NF = 69, framesLoaded = 0;
  var heroCopy = $('#heroCopy'), heroLine = $('#heroLine2'), cue = $('#scrollCue'), heroFade = $('#heroFade');
  var dpr = 1;

  function sizeCanvas(){
    dpr = Math.min(window.devicePixelRatio || 1, isPhone() ? 2 : 1.5);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
  }
  function drawCover(img, zoom, cx, cy, alpha){
    if (!img || !img.complete || !img.naturalWidth) return false;
    var cw = canvas.width, ch = canvas.height, iw = img.naturalWidth, ih = img.naturalHeight;
    var s = Math.max(cw / iw, ch / ih), W = iw * s, H = ih * s, ox = (cw - W) / 2, oy = (ch - H) / 2;
    var px = ox + cx * W, py = oy + cy * H;
    ctx.globalAlpha = alpha;
    ctx.setTransform(zoom, 0, 0, zoom, px * (1 - zoom), py * (1 - zoom));
    ctx.drawImage(img, ox, oy, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    return true;
  }
  function frameAt(i){
    i = clamp(Math.round(i), 0, NF - 1);
    for (var k = i; k >= 0; k--) if (frames[k] && frames[k]._ok) return frames[k];
    for (k = i; k < NF; k++) if (frames[k] && frames[k]._ok) return frames[k];
    return null;
  }
  function renderHero(){
    var p = prog(hero), ph = isPhone();
    var st = ph ? stillPhone : still;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    var A = .30, B = .40, C = .84;
    // still photo, slow push toward the door
    var stillZ = lerp(1, ph ? 1.38 : 1.24, easeIO(range(p, 0, B)));
    var sc = ph ? [.49, .68] : [.5, .6];
    var xf = range(p, A, B);
    if (xf < 1) drawCover(st, stillZ, sc[0], sc[1], 1);
    if (xf > 0){
      var fi = p < C ? lerp(0, NF - 1, range(p, B - .04, C)) : NF - 1;
      var f = frameAt(fi);
      // step through the door into darkness: the shop's own rails blur away, our wardrobe comes next
      var e = range(p, C, 1);
      var z = 1 + Math.pow(e, 1.4) * .35;
      if (e > 0 && 'filter' in ctx) ctx.filter = 'blur(' + (e * 18 * dpr).toFixed(1) + 'px) brightness(' + (1 - e * .75).toFixed(3) + ')';
      if (f) drawCover(f, z, .5, .63, xf);
      if ('filter' in ctx) ctx.filter = 'none';
    }
    // overlays
    var c1 = range(p, 0, .12);
    heroCopy.style.opacity = 1 - c1;
    heroCopy.style.transform = 'translateY(' + (-40 * c1) + 'px)';
    cue.style.opacity = p > .015 ? 0 : 1;
    var l2 = range(p, .46, .54) * (1 - range(p, .7, .78));
    heroLine.style.opacity = l2;
    heroLine.style.transform = 'translateY(' + (12 * (1 - l2)) + 'px)';
    heroFade.style.opacity = range(p, .86, .96);
  }
  function loadFrames(){
    var i = 0, active = 0, MAX = 6;
    function next(){
      while (active < MAX && i < NF){
        (function(k){
          var im = new Image(); active++;
          im.onload = function(){ im._ok = true; active--; framesLoaded++; next(); if (k % 8 === 0) req(); };
          im.onerror = function(){ active--; next(); };
          im.src = 'assets/frames/f' + ('00' + (k + 1)).slice(-3) + '.jpg';
          frames[k] = im;
        })(i++);
      }
    }
    next();
  }

  /* =========================================================
     2. WARDROBE (doors open, camera moves in, garments hang)
     ========================================================= */
  var ward = $('#wardrobe'), wCanvas = $('#wardCanvas'), wDark = $('#wardDark'), wOpenFull = $('#wardOpenFull');
  var doorL = $('.door-l'), doorR = $('.door-r'), wCopy = $('#wardCopy'), wHint = $('#wardHint');
  var rail = $('#rail'), rod = $('.rail-rod'), track = $('#railTrack'), railInner = null, hangs = [];
  var IMG_AR = 2400 / 1350, IN = { u0:.367, u1:.633, rod:.296, floor:.83 };
  var wGeo = null, railBuilt = false, dropped = false, lastWardP = -1;

  function wardGeometry(){
    var W, H;
    if (vw / vh > IMG_AR){ W = vw; H = vw / IMG_AR; } else { H = vh; W = vh * IMG_AR; }
    var L0 = (vw - W) / 2, T0 = (vh - H) / 2;
    var inW = (IN.u1 - IN.u0) * W;
    var targetW = isPhone() ? vw * 1.22 : Math.min(vw * .68, 1040);
    var S = Math.max(1, targetW / inW);
    // make sure the garments fit under the rod on short screens
    var rodY = isPhone() ? vh * .17 : vh * .15;
    var tx = vw / 2 - L0 - ((IN.u0 + IN.u1) / 2) * W * S;
    var ty = rodY - T0 - IN.rod * H * S;
    return { W:W, H:H, L0:L0, T0:T0, S:S, tx:tx, ty:ty };
  }
  function placeWardCanvas(){
    wGeo = wardGeometry();
    wCanvas.style.width = wGeo.W + 'px'; wCanvas.style.height = wGeo.H + 'px';
    wCanvas.style.left = wGeo.L0 + 'px'; wCanvas.style.top = wGeo.T0 + 'px';
    wCanvas.style.transformOrigin = '0 0';
  }
  function buildRail(){
    track.innerHTML = '';
    railInner = document.createElement('div'); railInner.className = 'rail-inner';
    track.appendChild(railInner);
    hangs = ORDER.map(function(id, i){
      var p = P[id], el = document.createElement('div');
      el.className = 'hang'; el.tabIndex = 0; el.setAttribute('role', 'button');
      el.setAttribute('aria-label', p.name + ', ' + tk(p.price));
      el.dataset.id = id;
      el.style.setProperty('--sw', (5 + (i % 3)) + 's'); el.style.setProperty('--sd', (-i * .7) + 's');
      el.innerHTML = '<div class="sway"><img src="assets/garments/' + id + '-front.webp" alt="' + esc(p.name) + '" draggable="false"></div>' +
        '<div class="tag"><b>' + esc(p.name) + '</b>' + tk(p.price) + '</div>';
      el.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openSpot(id, el.querySelector('img')); } });
      el.addEventListener('focus', function(){ spread(i); });
      el.addEventListener('blur', function(){ spread(-1); });
      railInner.appendChild(el);
      return el;
    });
    railBuilt = true;
    layoutRail();
  }
  var railLay = null;
  function layoutRail(){
    if (!railBuilt || !wGeo) return;
    var g = wGeo, railW = (IN.u1 - IN.u0) * g.W * g.S - 8;
    if (isPhone()) railW = Math.min(railW, vw - 16);
    var avail = vh - (isPhone() ? vh * .17 : vh * .15) - (isPhone() ? 70 : 84);
    var n = hangs.length, gw, step, scroll = false;
    // big garments that fill the wardrobe from the rod down; the row slides past as you scroll
    var ghWant = (avail + (isPhone() ? 40 : 60)) * 1.02;
    gw = Math.min(ghWant * .75, railW * (isPhone() ? .84 : .58));
    step = gw * (isPhone() ? .78 : .62);
    if (step * (n - 1) + gw > railW){ scroll = true; } else { step = (railW - gw) / (n - 1); }
    var gh = gw * 4 / 3, innerW = scroll ? step * (n - 1) + gw + 24 : railW;
    railInner.style.width = innerW + 'px';
    track.style.overflowX = scroll ? 'auto' : 'visible';
    track.style.overflowY = scroll ? 'hidden' : 'visible';
    hangs.forEach(function(el, i){
      var p = P[el.dataset.id];
      el.style.width = gw + 'px';
      el.style.left = ((scroll ? 12 : 0) + i * step) + 'px';
      el.style.top = (-(p.hook || .1) * gh + 2) + 'px';
      el.style.zIndex = scroll ? (i + 1) : (10 + (i < n / 2 ? i : n - i));
    });
    railLay = { gw:gw, gh:gh, step:step, scroll:scroll, railW:railW };
    rail.style.width = railW + 'px';
    rail.style.height = (gh + 30) + 'px';
    track.style.top = '-' + (gh * .14) + 'px';
    track.style.height = (gh * 1.02 + 20) + 'px';
    track.style.paddingTop = (gh * .14) + 'px';
  }
  function spread(i){
    if (!railLay || railLay.scroll && isPhone()) return;
    // the chosen piece comes forward, the others slide apart so every piece stays reachable
    var push = railLay.gw * .1, n = hangs.length;
    hangs.forEach(function(el, j){
      var t = '';
      if (i >= 0){
        if (j < i) t = 'translateX(' + (-push) + 'px)';
        else if (j > i) t = 'translateX(' + push + 'px)';
        else t = 'translateY(-8px) scale(1.06)';
      }
      el.style.transform = t;
      el.style.zIndex = j === i ? 50 : (railLay.scroll ? (j + 1) : (10 + (j < n / 2 ? j : n - j)));
    });
  }
  /* pick the garment by its real shape (transparent corners of a photo never steal the mouse) */
  var masks = {};
  function loadMask(id){
    if (masks[id]) return;
    var im = new Image();
    im.onload = function(){
      var c = document.createElement('canvas'); c.width = 60; c.height = 80;
      var x = c.getContext('2d'); x.drawImage(im, 0, 0, 60, 80);
      try{ masks[id] = x.getImageData(0, 0, 60, 80).data; }catch(e){ masks[id] = null; }
    };
    im.src = 'assets/garments/' + id + '-front.webp';
  }
  function hitHang(cx, cy){
    // every piece owns the strip of rail around its own hanger: move along the rod and they come one by one
    if (!railLay || !hangs.length) return null;
    var rr = rail.getBoundingClientRect(), k = rr.width / (railLay.railW || rr.width);
    var sl = railLay.scroll ? track.scrollLeft : 0;
    if (cy < rr.top - 10 * k || cy > rr.top + railLay.gh * .95 * k) return null;
    var best = null, bd = 1e9;
    hangs.forEach(function(el, i){
      var c = rr.left + (parseFloat(el.style.left) - sl + railLay.gw / 2) * k, d = Math.abs(cx - c);
      if (d < bd){ bd = d; best = i; }
    });
    return bd <= railLay.gw * .5 * k ? best : null;
  }
  var hovI = -1;
  function setHover(i){
    if (i === hovI) return;
    hovI = i == null ? -1 : i;
    hangs.forEach(function(el, j){ el.classList.toggle('hov', j === hovI); });
    rail.style.cursor = hovI >= 0 ? 'pointer' : '';
    spread(hovI);
  }
  rail.addEventListener('pointermove', function(e){ if (e.pointerType === 'mouse') setHover(hitHang(e.clientX, e.clientY)); });
  rail.addEventListener('pointerleave', function(){ setHover(-1); });
  rail.addEventListener('click', function(e){
    if (railDragMoved) return;
    var i = hitHang(e.clientX, e.clientY);
    if (i == null) return;
    setHover(-1);
    openSpot(hangs[i].dataset.id, hangs[i].querySelector('img'));
  });

  // drag-to-scroll on desktop when rail scrolls
  var railDragMoved = false;
  (function(){
    var down = false, sx = 0, sl = 0;
    track.addEventListener('pointerdown', function(e){ if (e.pointerType !== 'mouse') return; down = true; railDragMoved = false; sx = e.clientX; sl = track.scrollLeft; });
    addEventListener('pointermove', function(e){ if (!down) return; var dx = e.clientX - sx; if (Math.abs(dx) > 5) railDragMoved = true; track.scrollLeft = sl - dx; });
    addEventListener('pointerup', function(){ down = false; setTimeout(function(){ railDragMoved = false; }, 30); });
  })();

  function renderWard(){
    if (!wGeo) placeWardCanvas();
    var p = prog(ward), g = wGeo;
    wDark.style.opacity = 1 - range(p, 0, .07);
    // doors
    var o = easeIO(range(p, .1, .46));
    var ang = o * 108;
    doorL.style.transform = 'rotateY(' + (-ang) + 'deg)';
    doorR.style.transform = 'rotateY(' + ang + 'deg)';
    doorL.style.setProperty('--shade', (o * .55).toFixed(3));
    doorR.style.setProperty('--shade', (o * .55).toFixed(3));
    var of = range(p, .36, .48);
    wOpenFull.style.opacity = of;
    doorL.style.opacity = doorR.style.opacity = 1 - of;
    // camera move in
    var z = easeIO(range(p, .44, .7));
    var s = lerp(1, g.S, z), tx = lerp(0, g.tx, z), ty = lerp(0, g.ty, z);
    wCanvas.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + s.toFixed(4) + ')';
    // copy
    var cOp = range(p, .02, .08) * (1 - range(p, .16, .24));
    wCopy.style.opacity = cOp;
    wCopy.style.transform = (isPhone() ? '' : 'translateY(-50%) ') + 'translateY(' + (-20 * range(p, .16, .24)) + 'px)';
    // rail follows the rod
    var rx = g.L0 + tx + IN.u0 * g.W * s + 4, ry = g.T0 + ty + IN.rod * g.H * s;
    if (isPhone()) rx = Math.max(rx, lerp(rx, 8, z));
    rail.style.left = rx + 'px'; rail.style.top = ry + 'px';
    rail.style.transform = 'scale(' + (s / g.S).toFixed(4) + ')';
    rail.style.transformOrigin = '0 0';
    // jackets are already hanging inside: they show as soon as the doors start to open
    var ra = range(p, .2, .36);
    rail.style.opacity = ra.toFixed(3);
    rod.style.opacity = 0; // the wardrobe photo already has its silver rod
    if (ra > 0 && !dropped){
      dropped = true;
      hangs.forEach(function(el, i){ el.style.animationDelay = (i * .07) + 's'; el.classList.add('fallin'); });
    }
    if (ra === 0 && dropped && p < .15){
      dropped = false; hangs.forEach(function(el){ el.classList.remove('fallin'); });
    }
    rail.classList.toggle('live', ra > .9);
    // slide the row along the rod with the page scroll (people can still swipe / drag it)
    if (railLay && railLay.scroll && p !== lastWardP){
      var maxS = track.scrollWidth - track.clientWidth;
      if (maxS > 0) track.scrollLeft = easeIO(range(p, .6, .96)) * maxS;
    }
    lastWardP = p;
    wHint.classList.toggle('on', p > .5 && p < .995);
  }

  /* =========================================================
     3. RUNWAY
     ========================================================= */
  var run = $('#runway'), runStage = $('#runStage'), runCopy = $('#runCopy'), lookCap = $('#lookCap'), hot = $('#hotspot'), dotsBox = $('#runDots');
  var lookImgs = [], baseRun = null, curLook = -1;
  var RUN_INTRO = .08, SEG = (1 - RUN_INTRO) / 3;
  function buildRunway(){
    baseRun = runStage.querySelector('.run-img');
    CAT.looks.forEach(function(L, i){
      var im = document.createElement('img');
      im.className = 'run-img'; im.alt = L.title; im.loading = 'lazy'; im.decoding = 'async';
      im.src = L.img; runStage.appendChild(im); lookImgs.push(im);
      var d = document.createElement('button');
      d.setAttribute('aria-label', L.title); d.textContent = '0' + (i + 1);
      d.addEventListener('click', function(){ scrollToP(run, RUN_INTRO + SEG * (i + .45)); });
      dotsBox.appendChild(d);
    });
    hot.addEventListener('click', function(){ if (curLook >= 0) openLook(curLook); });
  }
  function coverMap(u, v, iw, ih, z, ox, oy){
    var s = Math.max(vw / iw, vh / ih), W = iw * s, H = ih * s, L = (vw - W) / 2, T = (vh - H) / 2;
    var x = L + u * W, y = T + v * H;
    return [ox + (x - ox) * z, oy + (y - oy) * z];
  }
  function renderRun(){
    var p = prog(run);
    var introZ = 1 + .06 * range(p, 0, RUN_INTRO + .05);
    baseRun.style.transform = 'scale(' + introZ + ')';
    runCopy.style.opacity = range(p, 0, .02) * (1 - range(p, .06, .1));
    var active = -1, activeT = 0;
    lookImgs.forEach(function(im, i){
      var a = RUN_INTRO + SEG * i, t = range(p, a, a + SEG);
      var vis = range(p, a - .02, a + SEG * .14);
      im.style.opacity = vis;
      var z = 1 + .32 * easeO(t) + (isPhone() ? .08 : 0);
      im.style.transform = 'scale(' + z.toFixed(4) + ')';
      im._z = z;
      if (p >= a - .005 && (i === lookImgs.length - 1 || p < a + SEG)) { active = i; activeT = t; }
    });
    // caption + hotspot
    var show = active >= 0 && activeT > .12 && activeT < .96;
    if (active !== curLook){
      curLook = active;
      if (active >= 0){
        var L = CAT.looks[active], pm = P[L.main];
        lookCap.innerHTML = '<div class="lc-num">0' + (active + 1) + '</div><div class="lc-body"><p class="eyebrow">Look 0' + (active + 1) + ' of 03</p><h3>' + esc(L.title.replace(/^Look \d+ · /, '')) + '</h3>' +
          (pm ? '<div class="lc-piece"><img src="assets/garments/' + pm.id + '-front.webp" alt=""><div><b>' + esc(pm.name) + '</b><span>' + tk(pm.price) + '</span></div></div>' : '') +
          '<button class="lc-btn" type="button">Shop the look <i>→</i></button></div>';
        var lb = lookCap.querySelector('.lc-btn'); if (lb) lb.onclick = (function(k){ return function(){ openLook(k); }; })(active);
        if (pm) hot.querySelector('span').innerHTML = esc(pm.name) + '<em>' + tk(pm.price) + '</em>';
      }
      $$('button', dotsBox).forEach(function(d, i){ d.classList.toggle('on', i === active); });
    }
    lookCap.classList.toggle('on', show);
    if (active >= 0){
      var L2 = CAT.looks[active], im2 = lookImgs[active];
      var iw = im2.naturalWidth || 2048, ih = im2.naturalHeight || 1152;
      var pt = coverMap(L2.spot[0], L2.spot[1], iw, ih, im2._z || 1, vw * .5, vh * .7);
      hot.style.left = pt[0] + 'px'; hot.style.top = pt[1] + 'px';
    }
    hot.classList.toggle('on', show && activeT > .2);
  }

  /* =========================================================
     helpers: scroll to a point inside a pinned section
     ========================================================= */
  function scrollToP(sec, p){
    var top = sec.getBoundingClientRect().top + scrollY;
    var y = top + (sec.offsetHeight - vh) * p;
    scrollTo({ top:y, behavior: reduce ? 'auto' : 'smooth' });
  }

  /* =========================================================
     4. SPOTLIGHT: the garment comes forward and turns
     ========================================================= */
  var spot = $('#spot'), spotBox = $('#spotBox'), vid = $('#spotVid'), flip = $('#flip'), flipIn = $('#flipIn'),
      flipF = $('#flipF'), flipB = $('#flipB'), fly = $('#fly'), lens = $('#lens'), ctrl = $('#spotCtrl'), dragHint = $('#dragHint');
  var cur = null, srcEl = null, selSize = null, qty = 1, flipAngle = 0, viewMode = 'front', flipAnim = null, vidTimer = null;

  function setView(m){
    viewMode = m;
    $$('button', ctrl).forEach(function(b){ b.classList.toggle('on', b.dataset.v === m); });
    lens.classList.remove('on');
  }
  function showFlip(angle, animate){
    vid.pause(); vid.classList.remove('on'); flip.classList.add('on');
    rotateFlip(angle, animate);
  }
  function rotateFlip(angle, animate){
    if (flipAnim) { flipAnim.cancel(); flipAnim = null; }
    var from = flipAngle; flipAngle = angle;
    if (animate && !reduce){
      flipAnim = flipIn.animate([{ transform:'rotateY(' + from + 'deg)' }, { transform:'rotateY(' + angle + 'deg)' }], { duration: Math.max(500, Math.abs(angle - from) * 7), easing:'cubic-bezier(.45,.05,.25,1)', fill:'forwards' });
    }
    flipIn.style.transform = 'rotateY(' + angle + 'deg)';
  }
  function playSpin(fromStart){
    flip.classList.remove('on'); vid.classList.add('on');
    if (fromStart) try{ vid.currentTime = 0; }catch(e){}
    var pr = vid.play(); if (pr && pr.catch) pr.catch(function(){});
    setView('spin');
  }
  function autoTurnFlip(){
    // gentle full turn so the customer sees the back without doing anything
    if (reduce) return;
    flipAngle = 0; flipIn.style.transform = 'rotateY(0deg)';
    if (flipAnim) flipAnim.cancel();
    flipAnim = flipIn.animate([
      { transform:'rotateY(0deg)', offset:0 },
      { transform:'rotateY(-180deg)', offset:.42 },
      { transform:'rotateY(-180deg)', offset:.62 },
      { transform:'rotateY(-360deg)', offset:1 }
    ], { duration:4200, easing:'cubic-bezier(.45,.05,.3,1)', delay:350 });
    flipAnim.onfinish = function(){ flipAngle = 0; flipIn.style.transform = 'rotateY(0deg)'; flipAnim = null; };
  }
  var blobs = {};
  function getBlob(url){
    if (!blobs[url]) blobs[url] = fetch(url).then(function(r){ if (!r.ok) throw 0; return r.blob(); }).then(function(b){ return URL.createObjectURL(b); }, function(){ return url; });
    return blobs[url];
  }
  function fillInfo(p){
    var idx = ORDER.indexOf(p.id);
    $('#siNo').textContent = 'Piece ' + ('0' + (idx + 1)).slice(-2) + ' / ' + ('0' + ORDER.length).slice(-2);
    $('#siName').textContent = p.name;
    $('#siBn').textContent = p.fabric;
    $('#siPrice').textContent = tk(p.price);
    $('#siDesc').textContent = p.desc;
    $('#siFab').textContent = 'Sizes ' + p.sizes.join(' · ') + ' · Delivery in 2 to 5 days';
    var sb = $('#siSizes'); sb.innerHTML = '';
    selSize = null; qty = 1; $('#qVal').textContent = '1';
    var stock = p.stock || {};
    p.sizes.forEach(function(s){
      var b = document.createElement('button'); b.textContent = s; b.type = 'button';
      var out = stock[s] !== undefined && stock[s] !== '' && Number(stock[s]) <= 0;
      if (out){ b.disabled = true; b.title = 'Sold out'; }
      b.addEventListener('click', function(){ selSize = s; $$('button', sb).forEach(function(x){ x.classList.toggle('on', x === b); }); });
      sb.appendChild(b);
    });
    var soldOut = p.hidden || p.soldOut || p.sizes.every(function(s){ return stock[s] !== undefined && stock[s] !== '' && Number(stock[s]) <= 0; });
    var add = $('#siAdd'); add.disabled = !!soldOut; add.textContent = soldOut ? 'Sold out' : 'Add to bag';
  }
  function loadMedia(p){
    flipF.src = 'assets/garments/' + p.id + '-front.webp';
    flipB.src = p.back ? p.back : 'assets/garments/' + p.id + '-front.webp';
    flipB.style.display = p.back ? '' : 'none';
    $$('[data-v="back"]', ctrl)[0].style.display = (p.back || p.spin) ? '' : 'none';
    $$('[data-v="spin"]', ctrl)[0].style.display = p.spin ? '' : 'none';
    if (p.spin){
      // load the turn video fully into memory so dragging/seeking is instant on any host
      var want = p.spin;
      vid.dataset.want = want;
      getBlob(want).then(function(u){
        if (vid.dataset.want !== want) return;
        if (vid.getAttribute('src') !== u){ vid.src = u; vid.load(); }
      });
    } else { vid.dataset.want = ''; vid.removeAttribute('src'); vid.load(); }
    flipAngle = 0; flipIn.style.transform = 'rotateY(0deg)';
    dragHint.style.opacity = 1;
  }
  function startView(p){
    if (p.spin){
      flip.classList.add('on'); vid.classList.remove('on'); setView('spin');
      var go = function(){ playSpin(true); };
      clearTimeout(vidTimer);
      getBlob(p.spin).then(function(u){
        if (cur !== p) return;
        if (vid.getAttribute('src') === u && vid.readyState >= 3) vidTimer = setTimeout(go, 200);
        else vid.addEventListener('canplay', function h(){ vid.removeEventListener('canplay', h); if (cur === p) vidTimer = setTimeout(go, 150); });
      });
    } else {
      showFlip(0, false); setView('front'); autoTurnFlip();
    }
  }
  function openSpot(id, fromImg){
    var p = P[id]; if (!p) return;
    cur = p; srcEl = fromImg || null;
    closeLook(true);
    fillInfo(p); loadMedia(p);
    document.body.classList.add('lock');
    spot.classList.add('open'); spot.setAttribute('aria-hidden', 'false');
    spotBox.classList.remove('on');
    var target = spotBox.getBoundingClientRect();
    if (srcEl && !reduce){
      var r = srcEl.getBoundingClientRect();
      fly.src = 'assets/garments/' + id + '-front.webp';
      fly.style.width = target.width + 'px'; fly.style.height = target.height + 'px';
      var sx = r.width / target.width, sy = r.height / target.height;
      fly.style.opacity = 1;
      srcEl.style.visibility = 'hidden';
      var a = fly.animate([
        { transform:'translate(' + r.left + 'px,' + r.top + 'px) scale(' + sx + ',' + sy + ')', opacity:1 },
        { transform:'translate(' + lerp(r.left, target.left, .55) + 'px,' + (lerp(r.top, target.top, .55) - 30) + 'px) scale(' + lerp(sx, 1, .7) + ',' + lerp(sy, 1, .7) + ') rotate(-1.5deg)', opacity:1, offset:.6 },
        { transform:'translate(' + target.left + 'px,' + target.top + 'px) scale(1,1)', opacity:1 }
      ], { duration:950, easing:'cubic-bezier(.6,.02,.2,1)', fill:'forwards' });
      a.onfinish = function(){
        spotBox.classList.add('on');
        startView(p);
        setTimeout(function(){ fly.style.opacity = 0; a.cancel(); }, 60);
      };
    } else {
      spotBox.classList.add('on'); startView(p);
    }
    setTimeout(function(){ $('#spotClose').focus({ preventScroll:true }); }, 50);
  }
  function closeSpot(){
    if (!cur) return;
    var p = cur; cur = null;
    clearTimeout(vidTimer); vid.pause();
    if (flipAnim){ flipAnim.cancel(); flipAnim = null; }
    var target = spotBox.getBoundingClientRect();
    var back = srcEl && srcEl.isConnected ? srcEl.getBoundingClientRect() : null;
    var visible = back && back.bottom > 0 && back.top < vh && back.width > 0;
    var finish = function(){
      spot.classList.remove('open'); spot.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('lock');
      if (srcEl) srcEl.style.visibility = '';
      fly.style.opacity = 0; lens.classList.remove('on');
    };
    if (visible && !reduce){
      fly.src = 'assets/garments/' + p.id + '-front.webp';
      fly.style.width = target.width + 'px'; fly.style.height = target.height + 'px'; fly.style.opacity = 1;
      spotBox.classList.remove('on');
      $('#spotBg').style.opacity = '';
      spot.classList.add('closing');
      var a = fly.animate([
        { transform:'translate(' + target.left + 'px,' + target.top + 'px) scale(1,1)' },
        { transform:'translate(' + back.left + 'px,' + back.top + 'px) scale(' + (back.width / target.width) + ',' + (back.height / target.height) + ')' }
      ], { duration:700, easing:'cubic-bezier(.6,.02,.2,1)', fill:'forwards' });
      spot.classList.remove('open');
      spot.style.visibility = 'visible';
      a.onfinish = function(){ spot.style.visibility = ''; spot.classList.remove('closing'); finish(); a.cancel(); };
    } else {
      spotBox.classList.remove('on'); finish();
    }
  }
  function stepSpot(d){
    if (!cur) return;
    var i = (ORDER.indexOf(cur.id) + d + ORDER.length) % ORDER.length, p = P[ORDER[i]];
    if (srcEl) srcEl.style.visibility = '';
    var h = hangs[i]; srcEl = h ? h.querySelector('img') : null;
    var gridCard = $('.card[data-id="' + p.id + '"] img.f');
    if (!inView(ward) && gridCard) srcEl = gridCard;
    if (srcEl) srcEl.style.visibility = 'hidden';
    spotBox.classList.remove('on');
    cur = p;
    setTimeout(function(){ fillInfo(p); loadMedia(p); spotBox.classList.add('on'); startView(p); }, 260);
  }
  // drag to turn
  (function(){
    var down = false, sx = 0, st = 0, sa = 0, moved = false;
    function start(e){
      if (!cur || viewMode === 'zoom') return;
      down = true; moved = false; sx = e.clientX;
      if (cur.spin && vid.classList.contains('on')){ vid.pause(); st = vid.currentTime; }
      else { if (flipAnim){ flipAnim.cancel(); flipAnim = null; } sa = flipAngle; }
      dragHint.style.opacity = 0;
    }
    function move(e){
      if (!down) return;
      var dx = e.clientX - sx, w = spotBox.clientWidth || 300;
      if (Math.abs(dx) > 3) moved = true;
      if (cur.spin && vid.classList.contains('on')){
        var d = vid.duration || 6, span = cur.id === 'g2' || cur.id === 'g3' ? d / 2 : d;
        var t = st - dx / w * span * .9;
        t = ((t % d) + d) % d;
        try{ vid.currentTime = t; }catch(err){}
        setView('drag');
      } else {
        flipAngle = sa + dx / w * 200;
        flipIn.style.transform = 'rotateY(' + flipAngle + 'deg)';
      }
    }
    function end(){
      if (!down) return; down = false;
      if (!cur) return;
      if (!(cur.spin && vid.classList.contains('on'))){
        // settle on the nearest side
        var n = Math.round(flipAngle / 180) * 180;
        rotateFlip(n, true);
        setView(Math.abs(n / 180) % 2 === 1 ? 'back' : 'front');
      }
    }
    spotBox.addEventListener('pointerdown', start);
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  })();
  ctrl.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b || !cur) return;
    var v = b.dataset.v;
    if (v === 'spin'){ playSpin(false); return; }
    if (v === 'front' || v === 'back'){
      if (cur.spin){
        vid.pause(); flip.classList.remove('on'); vid.classList.add('on');
        try{ vid.currentTime = v === 'back' ? (cur.backAt || vid.duration / 2) : 0.05; }catch(err){}
      } else {
        var base = Math.round(flipAngle / 360) * 360;
        showFlip(base + (v === 'back' ? -180 : 0), true);
      }
      setView(v); return;
    }
    if (v === 'zoom'){
      setView('zoom');
      var backSide = !cur.spin && Math.abs(Math.round(flipAngle / 180)) % 2 === 1;
      if (cur.spin){ vid.pause(); vid.classList.remove('on'); flip.classList.add('on'); rotateFlip(0, false); }
      lens.dataset.src = backSide ? cur.back : 'assets/zoom/' + cur.id + '.jpg';
      lens.style.backgroundImage = 'url(' + lens.dataset.src + ')';
      lens.style.backgroundColor = '#000';
      var r = spotBox.getBoundingClientRect();
      moveLens(r.left + r.width * .5, r.top + r.height * .42);
      toast('Move over the fabric to look closer');
    }
  });
  function moveLens(x, y){
    var r = spotBox.getBoundingClientRect();
    var lx = clamp(x - r.left, 0, r.width), ly = clamp(y - r.top, 0, r.height);
    var Z = 3.2, bw = r.width * Z, bh = r.height * Z, ls = lens.offsetWidth || 200;
    lens.style.left = lx + 'px'; lens.style.top = ly + 'px';
    lens.style.backgroundSize = bw + 'px ' + bh + 'px';
    lens.style.backgroundPosition = (-(lx * Z - ls / 2)) + 'px ' + (-(ly * Z - ls / 2)) + 'px';
    lens.classList.add('on');
  }
  spotBox.addEventListener('pointermove', function(e){ if (viewMode === 'zoom') moveLens(e.clientX, e.clientY); });
  spotBox.addEventListener('pointerdown', function(e){ if (viewMode === 'zoom') moveLens(e.clientX, e.clientY); });
  spotBox.addEventListener('pointerleave', function(e){ if (viewMode === 'zoom' && e.pointerType === 'mouse') lens.classList.remove('on'); });
  spotBox.addEventListener('touchmove', function(e){ if (viewMode === 'zoom'){ e.preventDefault(); var t = e.touches[0]; moveLens(t.clientX, t.clientY); } }, { passive:false });

  $('#spotClose').addEventListener('click', closeSpot);
  $('#spotBg').addEventListener('click', closeSpot);
  $('#siPrev').addEventListener('click', function(){ stepSpot(-1); });
  $('#siNext').addEventListener('click', function(){ stepSpot(1); });
  $('#qMinus').addEventListener('click', function(){ qty = Math.max(1, qty - 1); $('#qVal').textContent = qty; });
  $('#qPlus').addEventListener('click', function(){ qty = Math.min(10, qty + 1); $('#qVal').textContent = qty; });
  $('#siAdd').addEventListener('click', function(){
    if (!cur) return;
    if (!selSize){ var sb = $('#siSizes'); sb.classList.remove('shake'); void sb.offsetWidth; sb.classList.add('shake'); toast('Please choose a size'); return; }
    addToBag(cur.id, selSize, qty);
    toast(cur.name + ' (' + selSize + ') added to your bag');
  });

  /* =========================================================
     5. LOOK PANEL
     ========================================================= */
  var lookPanel = $('#lookPanel');
  function openLook(i){
    var L = CAT.looks[i], p = P[L.main]; if (!p) return;
    $('#lpNo').textContent = 'Look 0' + (i + 1) + ' / 03';
    $('#lpTitle').textContent = L.title.replace(/^Look \d+ · /, '');
    $('#lpMain').innerHTML = '<img src="assets/garments/' + p.id + '-front.webp" alt="' + esc(p.name) + '"><div><h4>' + esc(p.name) + '</h4><div class="pr">' + tk(p.price) + '</div><button class="btn-main" type="button">View &amp; choose size</button></div>';
    $('#lpMain').onclick = function(){ var im = $('#lpMain img'); openSpot(p.id, im); };
    $('#lpWith').innerHTML = L.with.map(function(w, k){ return '<li>' + esc(w) + '<span>Styling</span></li>'; }).join('');
    lookPanel.classList.add('open'); lookPanel.setAttribute('aria-hidden', 'false');
  }
  function closeLook(keep){ lookPanel.classList.remove('open'); lookPanel.setAttribute('aria-hidden', 'true'); }
  $('#lpClose').addEventListener('click', function(){ closeLook(); });
  $('#lpBg').addEventListener('click', function(){ closeLook(); });

  /* =========================================================
     6. COLLECTION GRID + NEXT DROP
     ========================================================= */
  function buildGrid(){
    var g = $('#grid');
    g.innerHTML = ORDER.map(function(id){
      var p = P[id];
      var badge = p.spin ? '360° view' : (p.back ? 'Front &amp; back' : '');
      return '<article class="card" data-id="' + id + '" tabindex="0" role="button" aria-label="' + esc(p.name) + '">' +
        '<div class="ph">' + (badge ? '<span class="badge">' + badge + '</span>' : '') +
        '<img class="f' + (p.back ? ' has-b' : '') + '" src="assets/garments/' + id + '-front.webp" alt="' + esc(p.name) + '" loading="lazy">' +
        (p.back ? '<img class="b" src="' + p.back + '" alt="" loading="lazy">' : '') + '</div>' +
        '<div class="meta"><h4>' + esc(p.name) + '</h4><div class="bn">' + esc(p.fabric) + '</div><div class="pr"><span>' + tk(p.price) + '</span><span style="color:var(--mute);font-size:12px">View ›</span></div></div></article>';
    }).join('');
    $$('.card', g).forEach(function(c){
      var go = function(){ openSpot(c.dataset.id, c.querySelector('img.f')); };
      c.addEventListener('click', go);
      c.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); go(); } });
    });
  }
  function buildDrop(){
    var s = CAT.settings;
    $('#dropTitle').textContent = s.dropTitle || 'The Next Drop';
    $('#dropTitleBn').textContent = s.dropSub || 'New colours and new pieces, arriving soon.';
    var lockSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    $('#locked').innerHTML = ['g3', 'g5', 'g2', 'g7'].map(function(id){
      return '<div class="lk"><img src="assets/garments/' + id + '-front.webp" alt="" loading="lazy"><span>' + lockSvg + 'Coming in a new colour</span></div>';
    }).join('');
    var target = Date.parse(s.dropDate) || Date.parse('2027-01-01T00:00:00+06:00');
    var p2 = function(n){ return (n < 10 ? '0' : '') + n; };
    function tick(){
      var d = Math.max(0, target - Date.now()) / 1000;
      $('#cdD').textContent = p2(Math.floor(d / 86400)); $('#cdH').textContent = p2(Math.floor(d % 86400 / 3600));
      $('#cdM').textContent = p2(Math.floor(d % 3600 / 60)); $('#cdS').textContent = p2(Math.floor(d % 60));
    }
    tick(); setInterval(tick, 1000);
  }
  function normPhone(v){ v = String(v || '').replace(/[^\d]/g, ''); if (v.indexOf('880') === 0) v = v.slice(2); return v; }
  var phoneOk = function(v){ return /^01[3-9]\d{8}$/.test(v); };
  $('#notifyForm').addEventListener('submit', function(e){
    e.preventDefault();
    var f = e.target, name = f.name.value.trim(), ph = normPhone(f.phone.value), msg = $('#nfMsg');
    if (!name){ msg.textContent = 'Please enter your name.'; return; }
    if (!phoneOk(ph)){ msg.textContent = 'Please enter a valid mobile number (01XXXXXXXXX).'; return; }
    Store.addLead({ name:name, phone:ph }).then(function(){ msg.textContent = 'Thank you! We will let you know when it lands.'; f.reset(); }, function(){ msg.textContent = 'Could not send right now. Please try again shortly.'; });
  });

  /* =========================================================
     7. BAG + CHECKOUT
     ========================================================= */
  var bag = Store.LS.get('bag', []);
  function saveBag(){ Store.LS.set('bag', bag); renderBag(); }
  function addToBag(id, size, q){
    var it = bag.filter(function(x){ return x.id === id && x.size === size; })[0];
    if (it) it.qty = Math.min(10, it.qty + q); else bag.push({ id:id, size:size, qty:q });
    saveBag();
    var b = $('#bagBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }
  function subtotal(){ return bag.reduce(function(s, x){ var p = P[x.id]; return s + (p ? p.price * x.qty : 0); }, 0); }
  function renderBag(){
    bag = bag.filter(function(x){ return P[x.id]; });
    var n = bag.reduce(function(s, x){ return s + x.qty; }, 0), c = $('#bagCount');
    c.textContent = n; c.classList.toggle('on', n > 0);
    var list = $('#bagList');
    if (!bag.length){ list.innerHTML = '<div class="dr-empty">Your bag is empty.<br>Pick a piece from the wardrobe.</div>'; $('#bagFoot').style.display = 'none'; return; }
    $('#bagFoot').style.display = '';
    list.innerHTML = bag.map(function(x, i){
      var p = P[x.id];
      return '<div class="bi"><img src="assets/garments/' + x.id + '-front.webp" alt=""><div class="t"><h4>' + esc(p.name) + '</h4><div class="s">Size ' + esc(x.size) + ' · ' + tk(p.price) + '</div>' +
        '<div class="r"><div class="qty"><button data-a="m" data-i="' + i + '" aria-label="Less">−</button><span>' + x.qty + '</span><button data-a="p" data-i="' + i + '" aria-label="More">+</button></div><b>' + tk(p.price * x.qty) + '</b></div>' +
        '<button class="rm" data-a="r" data-i="' + i + '">Remove</button></div></div>';
    }).join('');
    $('#bagSub').textContent = tk(subtotal());
  }
  $('#bagList').addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    var i = +b.dataset.i, a = b.dataset.a;
    if (a === 'm') bag[i].qty = Math.max(1, bag[i].qty - 1);
    if (a === 'p') bag[i].qty = Math.min(10, bag[i].qty + 1);
    if (a === 'r') bag.splice(i, 1);
    saveBag();
  });
  var drawer = $('#bag');
  function openBag(){ renderBag(); drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); document.body.classList.add('lock'); }
  function closeBag(){ drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); if (!cur) document.body.classList.remove('lock'); }
  $('#bagBtn').addEventListener('click', function(){ if (cur) closeSpot(); openBag(); });
  $('#bagClose').addEventListener('click', closeBag);
  $('#bagBg').addEventListener('click', closeBag);

  var co = $('#checkout'), coForm = $('#coForm');
  function delivery(){ var s = CAT.settings, z = coForm.zone.value; return Number(z === 'outside' ? s.deliveryOutside : s.deliveryInside) || 0; }
  function renderSum(){
    var sub = subtotal(), d = delivery();
    $('#coSum').innerHTML = bag.map(function(x){ var p = P[x.id]; return '<div><span>' + esc(p.name) + ' (' + esc(x.size) + ') × ' + x.qty + '</span><span>' + tk(p.price * x.qty) + '</span></div>'; }).join('') +
      '<div><span>Delivery</span><span>' + tk(d) + '</span></div><div class="g"><span>Total</span><span>' + tk(sub + d) + '</span></div>';
  }
  $('#toCheckout').addEventListener('click', function(){
    if (!bag.length) return;
    closeBag();
    $('#dIn').textContent = tk(CAT.settings.deliveryInside); $('#dOut').textContent = tk(CAT.settings.deliveryOutside);
    coForm.hidden = false; $('#coDone').hidden = true;
    renderSum(); co.classList.add('open'); co.setAttribute('aria-hidden', 'false'); document.body.classList.add('lock');
  });
  coForm.addEventListener('change', renderSum);
  function closeCo(){ co.classList.remove('open'); co.setAttribute('aria-hidden', 'true'); document.body.classList.remove('lock'); }
  $('#coClose').addEventListener('click', closeCo); $('#coBg').addEventListener('click', closeCo); $('#doneOk').addEventListener('click', closeCo);
  coForm.addEventListener('submit', function(e){
    e.preventDefault();
    var name = coForm.name.value.trim(), ph = normPhone(coForm.phone.value), addr = coForm.address.value.trim();
    if (!phoneOk(ph)){ toast('Please enter a valid mobile number (01XXXXXXXXX)'); coForm.phone.focus(); return; }
    if (addr.length < 8){ toast('Please enter your full address'); coForm.address.focus(); return; }
    var btn = $('#coSubmit'); btn.disabled = true; btn.textContent = 'Sending…';
    var sub = subtotal(), d = delivery();
    var order = {
      name:name, phone:ph, address:addr, zone:coForm.zone.value, note:coForm.note.value.trim(),
      items: bag.map(function(x){ var p = P[x.id]; return { id:x.id, name:p.name, size:x.size, qty:x.qty, price:p.price }; }),
      subtotal:sub, delivery:d, total:sub + d
    };
    Store.placeOrder(order).then(function(id){
      bag = []; saveBag(); coForm.reset();
      $('#doneId').textContent = id; coForm.hidden = true; $('#coDone').hidden = false;
    }, function(err){
      toast((err && err.message === 'rate') ? 'Please try again in a little while' : 'The order could not be sent. Please try again.');
    }).then(function(){ btn.disabled = false; btn.textContent = 'Confirm order'; });
  });

  /* ---------- toast ---------- */
  var tt = null;
  function toast(m){ var t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(function(){ t.classList.remove('on'); }, 2600); }

  /* =========================================================
     8. HEADER, NAV, KEYS
     ========================================================= */
  var top = $('#top');
  $('#menuBtn').addEventListener('click', function(){ document.body.classList.toggle('menu-open'); });
  $$('a[href^="#"]').forEach(function(a){
    a.addEventListener('click', function(e){
      var id = a.getAttribute('href').slice(1), sec = document.getElementById(id); if (!sec) return;
      e.preventDefault(); document.body.classList.remove('menu-open');
      if (id === 'wardrobe') return scrollToP(ward, .75);
      if (id === 'runway') return scrollToP(run, RUN_INTRO + SEG * .45);
      if (id === 'atelier') return scrollTo({ top:0, behavior: reduce ? 'auto' : 'smooth' });
      scrollTo({ top: sec.getBoundingClientRect().top + scrollY - 10, behavior: reduce ? 'auto' : 'smooth' });
    });
  });
  addEventListener('keydown', function(e){
    if (e.key === 'Escape'){ if (cur) closeSpot(); else if (lookPanel.classList.contains('open')) closeLook(); else if (drawer.classList.contains('open')) closeBag(); else if (co.classList.contains('open')) closeCo(); }
    if (cur && e.key === 'ArrowRight') stepSpot(1);
    if (cur && e.key === 'ArrowLeft') stepSpot(-1);
  });

  /* =========================================================
     main loop
     ========================================================= */
  var queued = false;
  function req(){ if (!queued){ queued = true; requestAnimationFrame(update); } }
  function update(){
    queued = false;
    if (inView(hero)) renderHero();
    if (inView(ward)) renderWard();
    if (baseRun && inView(run)) renderRun();
    top.classList.toggle('solid', scrollY > vh * .5);
    var navMap = [['wardrobe', ward], ['runway', run], ['collection', $('#collection')], ['drop', $('#drop')]];
    $$('#nav a').forEach(function(a, i){ var r = navMap[i][1].getBoundingClientRect(); a.classList.toggle('on', r.top < vh * .5 && r.bottom > vh * .5); });
  }
  addEventListener('scroll', req, { passive:true });
  var rt = null;
  addEventListener('resize', function(){
    clearTimeout(rt);
    rt = setTimeout(function(){
      var nw = innerWidth, nh = innerHeight;
      // ignore the phone address-bar height jitter
      if (nw === vw && Math.abs(nh - vh) < 120 && isPhone()) return;
      vw = nw; vh = nh; sizeCanvas(); placeWardCanvas(); layoutRail(); req();
    }, 120);
  });

  /* ---------- background music (CC0 tracks from freepd.com, one after another): starts on the first scroll/tap (browsers block sound before that) ---------- */
  (function(){
    var a = $('#bgm'), btn = $('#musicBtn'), lbl = $('#musicLbl'), LIST = ['infinite-wonder','be-chillin','parhelion','screen-saver'].map(function(n){ return 'assets/audio/' + n + '.mp3'; }), cur = Math.floor(Math.random() * 4), SRC = LIST[cur];
    var off = Store.LS.get('musicOff', false), started = false, target = .55;
    fetch(SRC, { method:'HEAD' }).then(function(r){ if (!r.ok) return; btn.hidden = false; a.src = SRC; arm(); });
    a.addEventListener('ended', function(){ cur = (cur + 1) % LIST.length; a.src = LIST[cur]; if (!off) a.play().catch(function(){}); });
    function fade(to, done){
      var from = a.volume, t0 = performance.now();
      (function step(t){ var k = Math.min(1, (t - t0) / 1200); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k < 1) requestAnimationFrame(step); else if (done) done(); })(t0);
    }
    function play(){ a.volume = 0; var pr = a.play(); if (pr && pr.then) pr.then(function(){ started = true; ui(true); fade(target); }, function(){ ui(false); }); }
    function ui(on){ btn.classList.toggle('on', on); lbl.textContent = on ? 'Sound on' : 'Sound off'; }
    function arm(){
      ui(false);
      if (off) return;
      var go = function(){ ['pointerdown','keydown','wheel','touchstart'].forEach(function(ev){ removeEventListener(ev, go, true); }); if (!off && !started) play(); };
      ['pointerdown','keydown','wheel','touchstart'].forEach(function(ev){ addEventListener(ev, go, { capture:true, passive:true }); });
    }
    btn.addEventListener('click', function(e){
      e.stopPropagation();
      if (!a.paused && started){ off = true; Store.LS.set('musicOff', true); fade(0, function(){ a.pause(); }); ui(false); }
      else { off = false; Store.LS.set('musicOff', false); play(); }
    });
    document.addEventListener('visibilitychange', function(){ if (document.hidden) a.pause(); else if (started && !off) a.play().catch(function(){}); });
  })();

  /* ---------- boot ---------- */
  sizeCanvas(); placeWardCanvas();
  var fill = $('#ldFill');
  var firstImg = isPhone() ? stillPhone : still;
  var gotFirst = new Promise(function(res){ firstImg.onload = res; firstImg.onerror = res; setTimeout(res, 6000); });
  still.src = 'assets/img/atelier.jpg'; stillPhone.src = 'assets/img/atelier-phone.jpg';
  fill.style.width = '35%';
  var gotCat = Store.catalog().then(function(c){
    CAT = c;
    c.products.forEach(function(p){ P[p.id] = p; });
    ORDER = c.products.filter(function(p){ return !p.hidden; }).map(function(p){ return p.id; });
    fill.style.width = '70%';
  });
  Promise.all([gotFirst, gotCat]).then(function(){
    fill.style.width = '100%';
    buildRail(); buildRunway(); buildGrid(); buildDrop(); renderBag();
    var s = CAT.settings, fc = $('#footContact'), out = [];
    if (s.phone) out.push('<a href="tel:' + esc(s.phone) + '">Call · ' + esc(s.phone) + '</a>');
    if (s.whatsapp) out.push('<a href="https://wa.me/' + esc(normPhone(s.whatsapp).replace(/^0/, '880')) + '" target="_blank" rel="noopener">WhatsApp</a>');
    if (!out.length) out.push('<span>Order online, any time</span>');
    fc.innerHTML = out.join('');
    $('#yr').textContent = new Date().getFullYear();
    if (Store.mode() === 'demo') $('#demoFlag').hidden = false;
    req();
    setTimeout(function(){ $('#loader').classList.add('gone'); }, 250);
    loadFrames();
    setTimeout(function(){ ORDER.forEach(function(id){ if (P[id].spin) getBlob(P[id].spin); }); }, 5000);
  }).catch(function(err){
    console.error(err);
    $('#loader').classList.add('gone');
  });
})();
