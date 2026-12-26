import type { Point } from '@/lib/distance';

/**
 * The map document, as a string.
 *
 * Kept apart from the component because it is a pure function of its inputs and the
 * component is not: `osm-map.tsx` imports react-native-webview, whose native module
 * cannot load under jest, so anything in that file is untestable. This is where the
 * Web Mercator maths and the tile loading actually live, and `osm-map.test.ts` is
 * about this file.
 */
export function mapPage(o: {
  van: Point;
  /** Metres the van's fix might be out by, drawn as a circle. Null when unknown. */
  vanAccuracyM: number | null;
  me: Point | null;
  vanLabel: string;
  meLabel: string;
  surface: string;
  text: string;
  primary: string;
  danger: string;
  border: string;
  offlineMessage: string;
}) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
  html, body { margin:0; padding:0; height:100%; overflow:hidden;
               background:${o.surface}; -webkit-user-select:none; user-select:none; }
  #map { position:absolute; inset:0; touch-action:none; }
  #layer { position:absolute; left:0; top:0; will-change:transform; }
  #layer img { position:absolute; width:256px; height:256px; border:0; display:block; }
  /* Drawn under the pin, so the dot stays readable on top of it. */
  /* Dashed, and heavier than a hairline, so it reads as "somewhere in here" rather
     than as a boundary drawn on the map. A 1px 40%-alpha ring was invisible over
     village tiles, which meant a 300 m fix looked exactly as certain as a 10 m one. */
  #halo { position:absolute; border-radius:50%; background:${o.danger}1f;
          border:2px dashed ${o.danger}cc; pointer-events:none; }
  .pin { position:absolute; width:22px; height:22px; margin:-11px 0 0 -11px; border-radius:11px;
         border:3px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,.4); }
  #van { background:${o.danger}; }
  #me  { background:${o.primary}; width:16px; height:16px; margin:-8px 0 0 -8px; }
  #zoom { position:absolute; right:10px; bottom:46px; display:flex; flex-direction:column; gap:8px; }
  /* 44px is the floor everywhere else in this app (spec 08.6) and a map is no excuse. */
  #zoom button, #recentre { width:44px; height:44px; border-radius:10px; border:1px solid ${o.border};
         background:${o.surface}; color:${o.text}; font-size:22px; line-height:1; font-weight:600; }
  #recentre { position:absolute; right:10px; bottom:144px; font-size:16px; }
  #credit { position:absolute; left:0; right:0; bottom:0; padding:3px 6px; font:11px/1.4 sans-serif;
            background:rgba(255,255,255,.82); color:#222; }
  #warn { position:absolute; left:12px; right:12px; top:12px; padding:10px; border-radius:10px;
          background:${o.surface}; color:${o.text}; border:1px solid ${o.border};
          font:14px/1.4 sans-serif; display:none; }
</style>
</head>
<body>
<div id="map">
  <div id="layer"></div>
  <div id="halo" style="display:none"></div>
  <div class="pin" id="van" title="${esc(o.vanLabel)}"></div>
  <div class="pin" id="me" title="${esc(o.meLabel)}" style="display:none"></div>
</div>
<button id="recentre" aria-label="${esc(o.vanLabel)}">◎</button>
<div id="zoom"><button id="in" aria-label="+">+</button><button id="out" aria-label="−">−</button></div>
<div id="credit">© OpenStreetMap contributors</div>
<div id="warn">${esc(o.offlineMessage)}</div>
<script>
(function () {
  var TILE = 256, MINZ = 9, MAXZ = 18;
  var z = 15;
  var van = ${JSON.stringify(o.van)};
  var vanAccuracy = ${JSON.stringify(o.vanAccuracyM)};
  var me = ${JSON.stringify(o.me)};
  var centre = null;              // world pixels at the current zoom
  var tiles = {};                 // key -> img, kept between draws so panning does not flicker
  var failures = 0, loaded = 0;

  var layer = document.getElementById('layer');
  var vanPin = document.getElementById('van');
  var halo = document.getElementById('halo');
  var mePin = document.getElementById('me');
  var warn = document.getElementById('warn');

  // Web Mercator. x is a straight scaling of longitude; y is the Gudermannian, which is
  // why a tile at the top of the world covers far less ground than one at the equator.
  function lonX(lon, zz) { return (lon + 180) / 360 * Math.pow(2, zz) * TILE; }
  function latY(lat, zz) {
    var r = lat * Math.PI / 180;
    return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, zz) * TILE;
  }
  function worldOf(p, zz) { return { x: lonX(p.lon, zz), y: latY(p.lat, zz) }; }

  function draw() {
    var W = window.innerWidth, H = window.innerHeight;
    var left = centre.x - W / 2, top = centre.y - H / 2;
    var n = Math.pow(2, z);
    var wanted = {};

    for (var tx = Math.floor(left / TILE); tx <= Math.floor((left + W) / TILE); tx++) {
      for (var ty = Math.floor(top / TILE); ty <= Math.floor((top + H) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;             // past the poles there is nothing
        var wx = ((tx % n) + n) % n;                 // the world wraps east to west
        var key = z + '/' + wx + '/' + ty + '@' + tx;
        wanted[key] = true;
        if (!tiles[key]) {
          var img = document.createElement('img');
          img.src = 'https://tile.openstreetmap.org/' + z + '/' + wx + '/' + ty + '.png';
          img.style.left = (tx * TILE) + 'px';
          img.style.top = (ty * TILE) + 'px';
          img.onload = function () { loaded++; warn.style.display = 'none'; };
          img.onerror = function () {
            // One failed tile is a gap; none of them loading is no network, and that is
            // the only case worth a message — a grey screen with no explanation reads as
            // a broken app rather than a missing connection.
            failures++;
            if (loaded === 0 && failures > 2) warn.style.display = 'block';
          };
          layer.appendChild(img);
          tiles[key] = img;
        }
      }
    }
    for (var k in tiles) {
      if (!wanted[k]) { layer.removeChild(tiles[k]); delete tiles[k]; }
    }

    layer.style.transform = 'translate(' + (-left) + 'px,' + (-top) + 'px)';
    place(vanPin, van, left, top);
    drawHalo(left, top);
    if (me) { mePin.style.display = 'block'; place(mePin, me, left, top); }
    else { mePin.style.display = 'none'; }
  }

  /**
   * The circle the van is somewhere inside.
   *
   * Metres become pixels through the Mercator scale at this latitude — one pixel is
   * 156543.03 / 2^z metres at the equator and less as cos(lat) going north, so at
   * Kargil's 34.5° the same circle is a fifth smaller than the naive figure. Drawing
   * it with the equator's scale would tell the reader the fix is better than it is.
   */
  function drawHalo(left, top) {
    if (!vanAccuracy) { halo.style.display = 'none'; return; }
    var metresPerPixel = 156543.03392 * Math.cos(van.lat * Math.PI / 180) / Math.pow(2, z);
    var r = vanAccuracy / metresPerPixel;
    // Below a few pixels the circle is smaller than the dot and says nothing; the dot
    // alone is then honest, because the fix really is that good.
    if (r < 10) { halo.style.display = 'none'; return; }
    var w = worldOf(van, z);
    halo.style.display = 'block';
    halo.style.width = (r * 2) + 'px';
    halo.style.height = (r * 2) + 'px';
    halo.style.left = (w.x - left - r) + 'px';
    halo.style.top = (w.y - top - r) + 'px';
  }

  function place(el, p, left, top) {
    var w = worldOf(p, z);
    el.style.left = (w.x - left) + 'px';
    el.style.top = (w.y - top) + 'px';
  }

  function setZoom(nz, anchor) {
    nz = Math.max(MINZ, Math.min(MAXZ, nz));
    if (nz === z) return;
    // Keep the point under the anchor where it is, so zooming does not walk the map away
    // from whatever the reader was looking at.
    var W = window.innerWidth, H = window.innerHeight;
    var ax = anchor ? anchor.x : W / 2, ay = anchor ? anchor.y : H / 2;
    var worldAtAnchor = { x: centre.x - W / 2 + ax, y: centre.y - H / 2 + ay };
    var k = Math.pow(2, nz - z);
    centre = { x: (worldAtAnchor.x * k) - (ax - W / 2), y: (worldAtAnchor.y * k) - (ay - H / 2) };
    z = nz;
    for (var key in tiles) { layer.removeChild(tiles[key]); }
    tiles = {};
    draw();
  }

  function recentre() { centre = worldOf(van, z); draw(); }

  // Drag to pan, two fingers to zoom a whole step at a time.
  var dragging = false, last = null, pinch = null;
  var map = document.getElementById('map');

  map.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) {
      pinch = spread(e.touches); dragging = false;
    } else {
      dragging = true; last = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  }, { passive: true });

  map.addEventListener('touchmove', function (e) {
    if (e.touches.length === 2 && pinch) {
      var now = spread(e.touches);
      // A whole step when the fingers have moved far enough, rather than a continuous
      // scale: raster tiles only exist at whole zooms, and a smoothly scaled tile is a
      // blurred one.
      if (now.d / pinch.d > 1.6) { setZoom(z + 1, now.c); pinch = now; }
      else if (now.d / pinch.d < 0.625) { setZoom(z - 1, now.c); pinch = now; }
      return;
    }
    if (!dragging) return;
    var t = e.touches[0];
    centre.x -= t.clientX - last.x;
    centre.y -= t.clientY - last.y;
    last = { x: t.clientX, y: t.clientY };
    draw();
  }, { passive: true });

  map.addEventListener('touchend', function (e) {
    if (e.touches.length === 0) { dragging = false; pinch = null; }
  }, { passive: true });

  function spread(t) {
    var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
    return { d: Math.sqrt(dx * dx + dy * dy),
             c: { x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 } };
  }

  // The buttons zoom about the van, not the middle of the screen. Anchoring on the
  // centre is what a general-purpose map does, and it is wrong here: this screen exists
  // to watch one vehicle, so each tap doubled the van's distance from the centre and
  // two taps carried it off a 360px phone entirely. Pinch still anchors between the
  // fingers, which is the gesture's own meaning.
  function vanAnchor() {
    var W = window.innerWidth, H = window.innerHeight;
    var w = worldOf(van, z);
    return { x: w.x - (centre.x - W / 2), y: w.y - (centre.y - H / 2) };
  }
  document.getElementById('in').onclick = function () { setZoom(z + 1, vanAnchor()); };
  document.getElementById('out').onclick = function () { setZoom(z - 1, vanAnchor()); };
  document.getElementById('recentre').onclick = recentre;
  window.addEventListener('resize', function () { draw(); });

  // Called from React Native whenever the board brings a newer fix. It moves the pins
  // and leaves the view alone — following the van around the screen while somebody is
  // reading the map is not help.
  window.setPositions = function (v, m, accuracy) {
    van = v; me = m;
    if (accuracy !== undefined) vanAccuracy = accuracy;
    draw();
  };

  centre = worldOf(van, z);
  draw();
})();
</script>
</body>
</html>`;
}

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
