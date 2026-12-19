var MPMask3D = (function () {
  "use strict";
  return {
    mount: function (e) {
      var mini=e.hasAttribute("data-checkout-model"), reduce=mini&&matchMedia("(prefers-reduced-motion: reduce)");
      var t = !1,
        a = 0,
        r = null,
        n = null,
        loop = null, envTarget = null, io = null, inView = true;
      function sheetOpen() { return !inView || document.hidden || (!mini && document.documentElement.classList.contains("mp-pay-open")); }
      var painted = false, still = e.querySelector("[data-mask-still]");
      function noteReady() {
        if (painted) return;
        painted = true;
        n.domElement.style.visibility = "";
        if(mini){e.setAttribute("data-checkout-model-ready","");e.dispatchEvent(new Event("mp-checkout-model-ready"));}else if(still)still.remove();
        try { window.dispatchEvent(new Event("mp-3d-ready")); } catch (_) {}
      }
      function kickLoop() {
        if (!t && !a && loop && !sheetOpen()) a = requestAnimationFrame(loop);
      }
      if(window.IntersectionObserver){
        io=new IntersectionObserver(function(entries){inView=entries[0].isIntersecting;if(inView)kickLoop();});
        io.observe(e);
      }
      if(reduce)reduce.addEventListener?.("change",kickLoop);
      window.addEventListener("mp-pay-open", kickLoop);
      document.addEventListener("visibilitychange", kickLoop);
      function o() {
        if(mini){if(t)return;loop=null;if(a)cancelAnimationFrame(a);a=0;e.removeAttribute("data-checkout-model-ready");e.setAttribute("data-checkout-model-failed","");n?.domElement.remove();return;}
        if(t)return;
        // Keep the already loaded, theme-matched poster when WebGL fails.
        n?.domElement.remove();
        if(!still){
          var theme=document.documentElement.getAttribute("data-theme")==="light"?"light":"dark";
          e.innerHTML = '<img data-mask-still src="/img/mask-stage-overhead-'+theme+'.webp" alt="V_V Mask">';
        }
      }
      return (
        Promise.all([
          import("/vendor/three-0.160.0/build/three.module.min.js"),
          import("/vendor/three-0.160.0/examples/jsm/environments/RoomEnvironment.js?v=2"),
          import("/js/product-overhead-page.js?v=1"),
          import("/vendor/three-0.160.0/examples/jsm/utils/BufferGeometryUtils.js?v=2"),
        ])
          .then(function (i) {
            if (!t)
              try {
                !(function (i, s, studio, c) {
                  var u = "light" === document.documentElement.getAttribute("data-theme");
                  try {
                    n = new i.WebGLRenderer({ antialias: !0, alpha: !0 });
                  } catch (e) {
                    return void o();
                  }
                  (n.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)),
                    (n.toneMapping = i.ACESFilmicToneMapping),
                    (n.toneMappingExposure = u ? 1.06 : 1),
                    (n.outputColorSpace = i.SRGBColorSpace),
                    (n.shadowMap.enabled = !0),
                    (n.shadowMap.type = i.PCFShadowMap),
                    (n.domElement.style.visibility = "hidden"),
                    e.appendChild(n.domElement));
                  var p = new i.Scene(),
                    l = new i.PMREMGenerator(n);
                  var room=studio.overheadRoom(new s());
                  envTarget=l.fromScene(room,.04);p.environment=envTarget.texture;room.dispose();l.dispose();
                  var radius = 0, d = new i.PerspectiveCamera(38, 1, 0.1, 100);
                  function h() {
                    var t = e.clientWidth || 300,
                      a = e.clientHeight || 375;
                    (n.setSize(t, a, !1), (d.aspect = t / a));
                    var r = Math.tan(i.MathUtils.degToRad(19)),
                      o = 1.3 * Math.max(1.35 / r, 2.28 / (r * d.aspect));
                    // Fit the full rotation sphere plus the vertical idle motion.
                    if (radius) o = (radius + .035) * 1.035 / Math.sin(Math.atan(r * Math.min(1, d.aspect)));
                    (d.position.set(0, 0, o), d.updateProjectionMatrix());
                    if(mini)kickLoop();
                  }
                  (h(), window.ResizeObserver && (r = new ResizeObserver(h)).observe(e));
                  var f = new i.DirectionalLight(0xfff0e4, u ? 2.3 : 2.15);
                  (f.position.set(0, 8.3, 3.5),
                    (f.castShadow = !0),
                    f.shadow.mapSize.set(1024, 1024),
                    (f.shadow.radius = 6),
                    (f.shadow.camera.left = -3.4),
                    (f.shadow.camera.right = 3.4),
                    (f.shadow.camera.top = 4.4),
                    (f.shadow.camera.bottom = -3.2),
                    (f.shadow.camera.near = 1),
                    (f.shadow.camera.far = 24),
                    (f.shadow.bias = -2e-4),
                    p.add(f));
                  var m = new i.DirectionalLight(0xc5dcff,u?.62:.71),
                    fill=new i.DirectionalLight(0xdce8ff,u?.46:.54);
                  m.position.set(0,5.5,-4.8);fill.position.set(0,4.4,5.0);
                  p.add(m,fill);
                  var g = [
                      [0, -0.51241],
                      [0.15537, -0.55241],
                      [0.27515, -0.63073],
                      [0.39307, -0.70935],
                      [0.51376, -0.78638],
                      [0.64074, -0.85341],
                      [0.77008, -0.91523],
                      [0.90765, -0.95485],
                      [1.05042, -0.96156],
                      [1.19318, -0.9541],
                      [1.33204, -0.91755],
                      [1.46184, -0.86002],
                      [1.58006, -0.77935],
                      [1.68458, -0.6809],
                      [1.76524, -0.56337],
                      [1.80846, -0.42875],
                      [1.82424, -0.28603],
                      [1.83084, -0.1426],
                      [1.82875, 83e-5],
                      [1.81915, 0.14403],
                      [1.8028, 0.28668],
                      [1.74184, 0.41355],
                      [1.6539, 0.52658],
                      [1.55078, 0.62651],
                      [1.43938, 0.71593],
                      [1.31569, 0.78852],
                      [1.18315, 0.8428],
                      [1.04698, 0.88837],
                      [0.90572, 0.91318],
                      [0.76357, 0.93243],
                      [0.62021, 0.94049],
                      [0.47684, 0.94854],
                      [0.33348, 0.95659],
                      [0.19012, 0.96465],
                      [0, 0.9727],
                      [-0.19012, 0.96465],
                      [-0.33348, 0.95659],
                      [-0.47684, 0.94854],
                      [-0.62021, 0.94049],
                      [-0.76357, 0.93243],
                      [-0.90572, 0.91318],
                      [-1.04698, 0.88837],
                      [-1.18315, 0.8428],
                      [-1.31569, 0.78852],
                      [-1.43938, 0.71593],
                      [-1.55078, 0.62651],
                      [-1.6539, 0.52658],
                      [-1.74184, 0.41355],
                      [-1.8028, 0.28668],
                      [-1.81915, 0.14403],
                      [-1.82875, 83e-5],
                      [-1.83084, -0.1426],
                      [-1.82424, -0.28603],
                      [-1.80846, -0.42875],
                      [-1.76524, -0.56337],
                      [-1.68458, -0.6809],
                      [-1.58006, -0.77935],
                      [-1.46184, -0.86002],
                      [-1.33204, -0.91755],
                      [-1.19318, -0.9541],
                      [-1.05042, -0.96156],
                      [-0.90765, -0.95485],
                      [-0.77008, -0.91523],
                      [-0.64074, -0.85341],
                      [-0.51376, -0.78638],
                      [-0.39307, -0.70935],
                      [-0.27515, -0.63073],
                      [-0.15537, -0.55241],
                    ],
                    y = new i.SplineCurve(
                      g.map(function (e) {
                        return new i.Vector2(e[0], e[1]);
                      }),
                    ).getPoints(300),
                    b = new i.Shape();
                  b.moveTo(y[0].x, y[0].y);
                  for (var M = 1; M < y.length; M++) b.lineTo(y[M].x, y[M].y);
                  function x(e, t) {
                    var a = e / 1.8,
                      r = t / 0.97;
                    return -0.34 * a * a - 0.13 * r * r;
                  }
                  function S(e) {
                    for (var t = e.attributes.position, a = 0; a < t.count; a++)
                      t.setZ(a, t.getZ(a) + x(t.getX(a), t.getY(a)));
                    t.needsUpdate = !0;
                  }
                  function A(e, t, a) {
                    for (
                      var r = e.attributes.position.array,
                        n = e.attributes.uv.array,
                        o = e.getIndex().array,
                        s = 0;
                      s < t;
                      s++
                    ) {
                      for (
                        var c = new Map(),
                          u = Array.from(r),
                          p = Array.from(n),
                          l = function (e, t) {
                            var o = e < t ? e + "_" + t : t + "_" + e;
                            if (c.has(o)) return c.get(o);
                            var i = 3 * e,
                              s = 3 * t,
                              l = 2 * e,
                              d = 2 * t,
                              h = (r[i] + r[s]) / 2,
                              f = (r[i + 1] + r[s + 1]) / 2;
                            (u.push(h, f, a + x(h, f)),
                              p.push((n[l] + n[d]) / 2, (n[l + 1] + n[d + 1]) / 2));
                            var m = u.length / 3 - 1;
                            return (c.set(o, m), m);
                          },
                          d = [],
                          h = 0;
                        h < o.length;
                        h += 3
                      ) {
                        var f = o[h],
                          m = o[h + 1],
                          v = o[h + 2],
                          w = l(f, m),
                          g = l(m, v),
                          y = l(v, f);
                        d.push(f, w, y, w, m, g, y, g, v, w, g, y);
                      }
                      ((r = new Float32Array(u)),
                        (n = new Float32Array(p)),
                        (o = new (r.length / 3 > 65535 ? Uint32Array : Uint16Array)(d)));
                    }
                    (e.setAttribute("position", new i.BufferAttribute(r, 3)),
                      e.setAttribute("uv", new i.BufferAttribute(n, 2)),
                      e.setIndex(new i.BufferAttribute(o, 1)));
                  }
                  function z(e, t) {
                    for (
                      var a = e.attributes.position,
                        r = new Float32Array(3 * a.count),
                        n = new i.Vector3(),
                        o = 0;
                      o < a.count;
                      o++
                    ) {
                      var s = a.getX(o),
                        c = a.getY(o);
                      (t
                        ? n.set(-0.20988 * s, -0.27633 * c, -1)
                        : n.set(0.20988 * s, 0.27633 * c, 1),
                        n.normalize(),
                        (r[3 * o] = n.x),
                        (r[3 * o + 1] = n.y),
                        (r[3 * o + 2] = n.z));
                    }
                    e.setAttribute("normal", new i.BufferAttribute(r, 3));
                  }
                  b.closePath();
                  var V = 0.18,
                    B = 0.08,
                    P = V / 2 + B,
                    R = new i.Group(),
                    F = new i.ExtrudeGeometry(b, {
                      depth: V,
                      bevelEnabled: !0,
                      bevelThickness: B,
                      bevelSize: 0.06,
                      bevelSegments: 8,
                      steps: 1,
                    });
                  F.translate(0, 0, -V / 2);
                  var C = (F.groups || []).find(function (e) {
                    return 1 === e.materialIndex;
                  });
                  if (C) {
                    var E = F.attributes.position,
                      G = F.attributes.normal,
                      j = F.attributes.uv,
                      k = C.start,
                      T = C.count,
                      X = new i.BufferGeometry();
                    (X.setAttribute(
                      "position",
                      new i.BufferAttribute(E.array.slice(3 * k, 3 * (k + T)), 3),
                    ),
                      X.setAttribute(
                        "normal",
                        new i.BufferAttribute(G.array.slice(3 * k, 3 * (k + T)), 3),
                      ),
                      j &&
                        X.setAttribute(
                          "uv",
                          new i.BufferAttribute(j.array.slice(2 * k, 2 * (k + T)), 2),
                        ),
                      (F = X));
                  }
                  var Y = F,
                    I = 3.7,
                    L = 2,
                    textures = new i.LoadingManager(), failedTextures = false,
                    O = new i.TextureLoader(textures);
                  textures.onError=function(){failedTextures=true;};
                  function Z(e, t) {
                    var a = O.load(e);
                    return (
                      t && (a.colorSpace = i.SRGBColorSpace),
                      (a.anisotropy = n.capabilities.getMaxAnisotropy()),
                      a.repeat.set(1 / I, 1 / L),
                      a.offset.set(0.5, 0.5),
                      a
                    );
                  }
                  var U = Z("/img/mask-3d-front.jpg", !0),
                    D = Z("/img/mask-3d-front-bump.jpg", !1),
                    H = Z("/img/mask-3d-back.jpg", !0),
                    W = Z("/img/mask-3d-back-bump.jpg", !1),
                    _ = O.load("/img/mask-3d-strap.jpg");
                  ((_.wrapS = _.wrapT = i.MirroredRepeatWrapping),
                    (_.colorSpace = i.SRGBColorSpace),
                    (_.anisotropy = 4));
                  var N = {
                    roughness: 0.57,
                    metalness: 0,
                    sheen: 0.59,
                    sheenRoughness: 0.5,
                    sheenColor: 15134197,
                    clearcoat: 0.05,
                    clearcoatRoughness: 0.6,
                    envMapIntensity: 0.58,
                  };
                  function q(e) {
                    for (var t = (e = c(e, 1e-4)).attributes.position, a = 0; a < t.count; a++) {
                      var r = t.getX(a),
                        n = t.getY(a),
                        o = Math.atan2(n, r),
                        i =
                          0.4 * Math.sin(7 * o + 1.3) +
                          0.35 * Math.sin(13 * o + 4.1) +
                          0.25 * Math.sin(23 * o + 2),
                        s = Math.hypot(r, n) || 1,
                        u = 0.008 * i;
                      (t.setX(a, r + (r / s) * u), t.setY(a, n + (n / s) * u));
                    }
                    return (S(e), e.computeVertexNormals(), e);
                  }
                  var J = Y.attributes.position,
                    K = Y.attributes.normal,
                    Q = -0.04,
                    $ = function (e) {
                      return {
                        x: J.getX(e),
                        y: J.getY(e),
                        z: J.getZ(e),
                        nx: K.getX(e),
                        ny: K.getY(e),
                        nz: K.getZ(e),
                      };
                    },
                    ee = function (e) {
                      for (
                        var t = function (t) {
                            return e ? t >= Q : t < Q;
                          },
                          a = [],
                          r = 0;
                        r < J.count;
                        r += 3
                      ) {
                        for (var n = [$(r), $(r + 1), $(r + 2)], o = [], i = 0; i < 3; i++) {
                          var s = n[i],
                            c = n[(i + 1) % 3],
                            u = t(s.z),
                            p = t(c.z);
                          if ((u && o.push(s), u !== p)) {
                            var l = (Q - s.z) / (c.z - s.z);
                            o.push({
                              x: s.x + (c.x - s.x) * l,
                              y: s.y + (c.y - s.y) * l,
                              z: Q,
                              nx: s.nx + (c.nx - s.nx) * l,
                              ny: s.ny + (c.ny - s.ny) * l,
                              nz: s.nz + (c.nz - s.nz) * l,
                            });
                          }
                        }
                        for (var d = 1; d + 1 < o.length; d++) a.push(o[0], o[d], o[d + 1]);
                      }
                      return a;
                    },
                    te = function (e) {
                      for (var t = new Map(), a = 0; a < J.count; a++)
                        if (!(Math.abs(J.getZ(a) - e * P) > 1e-4)) {
                          var r = J.getX(a),
                            n = J.getY(a),
                            o = r.toFixed(4) + "|" + n.toFixed(4);
                          t.has(o) || t.set(o, { x: r, y: n });
                        }
                      for (
                        var i = Array.from(t.values()).sort(function (e, t) {
                            return Math.atan2(e.y, e.x) - Math.atan2(t.y, t.x);
                          }),
                          s = e * (P - 0.004),
                          c = i.map(function (e) {
                            var t = Math.hypot(e.x, e.y) || 1;
                            return { x: e.x - (e.x / t) * 0.035, y: e.y - (e.y / t) * 0.035 };
                          }),
                          u = function (t) {
                            return { x: t.x, y: t.y, z: s, nx: 0, ny: 0, nz: e };
                          },
                          p = [],
                          l = 0;
                        l < i.length;
                        l++
                      ) {
                        var d = i[l],
                          h = i[(l + 1) % i.length],
                          f = c[l],
                          m = c[(l + 1) % i.length];
                        e > 0
                          ? p.push(u(d), u(h), u(m), u(d), u(m), u(f))
                          : p.push(u(d), u(m), u(h), u(d), u(f), u(m));
                      }
                      return p;
                    },
                    ae = function (e, t, a) {
                      for (var r = [], n = [], o = [], s = 0; s < e.length; s++) {
                        var c = e[s];
                        (r.push(c.x, c.y, c.z), n.push(c.nx, c.ny, c.nz));
                        var u = Math.hypot(c.x, c.y) || 1,
                          p = 0.1 * Math.cos((Math.min(1, Math.abs(c.z) / P) * Math.PI) / 2);
                        o.push(c.x - (c.x / u) * p, c.y - (c.y / u) * p);
                      }
                      var l = new i.BufferGeometry();
                      (l.setAttribute("position", new i.Float32BufferAttribute(r, 3)),
                        l.setAttribute("normal", new i.Float32BufferAttribute(n, 3)),
                        l.setAttribute("uv", new i.Float32BufferAttribute(o, 2)));
                      var d = new i.MeshPhysicalMaterial(
                          Object.assign({}, N, {
                            map: t,
                            bumpMap: a,
                            bumpScale: 0.1,
                            color: 14606046,
                            envMapIntensity: 0.35,
                            sheen: 0.5,
                            side: i.DoubleSide,
                          }),
                        ),
                        h = new i.Mesh(q(l), d);
                      ((h.castShadow = !0), (h.receiveShadow = !1), R.add(h));
                    };
                  (ae(ee(!0).concat(te(1)), U, D), ae(ee(!1).concat(te(-1)), H, W));
                  var re = new i.ShapeGeometry(b, 4);
                  re.scale(0.995, 0.993, 1);
                  for (var ne = re.attributes.position, oe = 0; oe < ne.count; oe++)
                    ne.setZ(oe, P + 0.002 + x(ne.getX(oe), ne.getY(oe)));
                  (A(re, 3, P + 0.002), z(re, !1));
                  var ie = new i.MeshPhysicalMaterial(
                      Object.assign({}, N, {
                        map: U,
                        bumpMap: D,
                        bumpScale: 1.1,
                        polygonOffset: !0,
                        polygonOffsetFactor: -2,
                      }),
                    ),
                    se = new i.Mesh(re, ie);
                  ((se.castShadow = !0), (se.receiveShadow = !0), R.add(se));
                  var ce = new i.ShapeGeometry(b, 4);
                  ce.scale(0.995, 0.993, 1);
                  for (var ue = ce.attributes.position, pe = 0; pe < ue.count; pe++)
                    ue.setZ(pe, -P - 0.002 + x(ue.getX(pe), ue.getY(pe)));
                  for (var le = ce.getIndex().array, de = 0; de < le.length; de += 3) {
                    var he = le[de + 1];
                    ((le[de + 1] = le[de + 2]), (le[de + 2] = he));
                  }
                  ((ce.getIndex().needsUpdate = !0), A(ce, 3, -P - 0.002), z(ce, !0));
                  var fe = new i.MeshPhysicalMaterial(
                      Object.assign({}, N, {
                        map: H,
                        bumpMap: W,
                        bumpScale: 0.5,
                        polygonOffset: !0,
                        polygonOffsetFactor: -2,
                      }),
                    ),
                    me = new i.Mesh(ce, fe);
                  ((me.castShadow = !0), (me.receiveShadow = !0), R.add(me));
                  for (
                    var ve = new i.CatmullRomCurve3([
                        new i.Vector3(-1.55, -0.02, -0.36),
                        new i.Vector3(-2.1, -0.02, -0.6),
                        new i.Vector3(-2.06, -0.02, -1.05),
                        new i.Vector3(-1.5, -0.02, -1.5),
                        new i.Vector3(0, -0.02, -1.66),
                        new i.Vector3(1.5, -0.02, -1.5),
                        new i.Vector3(2.06, -0.02, -1.05),
                        new i.Vector3(2.1, -0.02, -0.6),
                        new i.Vector3(1.55, -0.02, -0.36),
                      ]),
                      we = 140,
                      ge = 0.32,
                      ye = 0.018,
                      be = [],
                      Me = 0,
                      xe = 0;
                    xe <= we;
                    xe++
                  ) {
                    var Se = xe / we,
                      Ae = ve.getPoint(Se),
                      ze = ve.getTangent(Se),
                      Ve = new i.Vector3(0, 1, 0),
                      Be = new i.Vector3().crossVectors(ze, Ve).normalize();
                    (xe > 0 && (Me += Ae.distanceTo(be[xe - 1].p)),
                      be.push({ p: Ae, side: Ve, bin: Be, len: Me }));
                  }
                  for (
                    var Pe = function (e) {
                        var t = Math.min(e, Me - e) / (0.16 * Me),
                          a = Math.max(0, Math.min(1, t));
                        return ge * (0.66 + a * a * (3 - 2 * a) * 0.34);
                      },
                      Re = [],
                      Fe = [],
                      Ce = [],
                      Ee = 0;
                    Ee <= we;
                    Ee++
                  ) {
                    for (
                      var Ge = be[Ee],
                        je = Pe(Ge.len),
                        ke = [
                          Ge.p.clone().addScaledVector(Ge.side, je).addScaledVector(Ge.bin, ye),
                          Ge.p.clone().addScaledVector(Ge.side, je).addScaledVector(Ge.bin, -ye),
                          Ge.p.clone().addScaledVector(Ge.side, -je).addScaledVector(Ge.bin, -ye),
                          Ge.p.clone().addScaledVector(Ge.side, -je).addScaledVector(Ge.bin, ye),
                        ],
                        Te = 0;
                      Te < 4;
                      Te++
                    )
                      Re.push(ke[Te].x, ke[Te].y, ke[Te].z);
                    var Xe = 0.8 * Ge.len;
                    Fe.push(Xe, 1, Xe, 1, Xe, 0, Xe, 0);
                  }
                  for (var Ye = 0; Ye < we; Ye++)
                    for (var Ie = 4 * Ye, Le = 4 * (Ye + 1), Oe = 0; Oe < 4; Oe++) {
                      var Ze = (Oe + 1) % 4;
                      Ce.push(Ie + Oe, Le + Oe, Ie + Ze, Le + Oe, Le + Ze, Ie + Ze);
                    }
                  var Ue = new i.BufferGeometry();
                  (Ue.setAttribute("position", new i.Float32BufferAttribute(Re, 3)),
                    Ue.setAttribute("uv", new i.Float32BufferAttribute(Fe, 2)),
                    Ue.setIndex(Ce),
                    Ue.computeVertexNormals());
                  var De = new i.MeshPhysicalMaterial({
                      map: _,
                      bumpMap: _,
                      bumpScale: 0.15,
                      roughness: 0.58,
                      metalness: 0,
                      sheen: 0.6,
                      sheenRoughness: 0.45,
                      sheenColor: 14542318,
                      envMapIntensity: 0.45,
                    }),
                    He = new i.Mesh(Ue, De);
                  ((He.castShadow = !0), (He.receiveShadow = !0), R.add(He), p.add(R));
                  var We = 0.1,
                    _e = We,
                    Ne = -0.35,
                    qe = 0,
                    Je = 0,
                    Ke = !1,
                    Qe = 0,
                    $e = 0,
                    et = 0,
                    tt = performance.now(),
                    at = n.domElement;
                  function rt() {
                    Ke && ((Ke = !1), (tt = performance.now()));
                  }
                  (at.addEventListener("pointerdown", function (e) {
                    ((Ke = !0),
                      (Qe = e.clientX),
                      ($e = e.clientY),
                      (et = performance.now()),
                      (qe = 0),
                      (Je = 0));
                    try {
                      at.setPointerCapture(e.pointerId);
                    } catch (e) {}
                    tt = performance.now();
                  }),
                    at.addEventListener("pointermove", function (e) {
                      if (Ke) {
                        var t = performance.now(),
                          a = Math.max(1, t - et),
                          r = e.clientX - Qe,
                          n = e.clientY - $e;
                        ((Ne += 0.0085 * r),
                          (_e += 0.006 * n),
                          (_e = Math.max(-1.15, Math.min(1.15, _e))),
                          (Je = ((0.0085 * r) / a) * 16.7),
                          (qe = ((0.006 * n) / a) * 16.7),
                          (Qe = e.clientX),
                          ($e = e.clientY),
                          (et = t),
                          (tt = t));
                        if(mini)kickLoop();
                      }
                    }),
                    at.addEventListener("pointerup", rt),
                    at.addEventListener("pointercancel", rt));
                  var nt = new i.Clock(), lastMini=0, nextMini=0;
                  function ot() {
                    loop = ot;
                    a=0;
                    if (t) return;
                    if (sheetOpen()) { a = 0; return; }
                    if(!mini || !reduce.matches)a = requestAnimationFrame(ot);
                    var now=performance.now();
                    // The poster and first WebGL frame share a pose. Time
                    // spent loading textures must not advance the idle spin.
                    if(!mini&&!painted)tt=now;
                    if(mini&&!reduce.matches&&now+2<nextMini)return;
                    var step=mini&&lastMini?Math.min(3,(now-lastMini)/16.7):1;
                    if(mini){lastMini=now;nextMini=now+1000/24;}
                    if(mini&&!reduce.matches)Ne+=.005*step;
                    if (1) {
                      var e = nt.getElapsedTime();
                      if (!Ke&&!mini)
                        ((Ne += Je),
                          (Je *= 0.955),
                          (_e += qe = 0.9 * (qe + 0.045 * (We - _e))),
                          performance.now() - tt > 2600 && Math.abs(Je) < 0.002 && (Ne += 0.0035));
                      (R.rotation.set(_e, Ne, 0),
                        (R.position.y = mini?0:0.035 * Math.sin(1.15 * e)),
                        (R.rotation.z = mini?0:0.008 * Math.sin(0.7 * e)),
                        n.render(p, d),
                        noteReady());
                    }
                  }
                  R.updateMatrixWorld(true);
                  const inverse = R.matrixWorld.clone().invert(), point = new i.Vector3();
                  R.traverse(mesh => {
                    const vertices = mesh.geometry?.attributes.position;
                    if (!vertices || !mesh.visible) return;
                    const local = inverse.clone().multiply(mesh.matrixWorld);
                    for (let j = 0; j < vertices.count; j++)
                      radius = Math.max(radius, point.fromBufferAttribute(vertices, j).applyMatrix4(local).length());
                  });
                  h();
                  textures.onLoad=function(){if(t)return;if(failedTextures){o();return;}loop=ot;kickLoop();};
                  if(mini)at.addEventListener("webglcontextlost",function(){if(!t)o();},{once:true});
                })(i[0], i[1].RoomEnvironment, i[2], i[3].mergeVertices);
              } catch (e) {
                o();
              }
          })
          .catch(o),
        function () {
          t = !0;
          if(reduce)reduce.removeEventListener?.("change",kickLoop);
          window.removeEventListener("mp-pay-open", kickLoop);
          document.removeEventListener("visibilitychange", kickLoop);
          if (a) cancelAnimationFrame(a);
          if(io)io.disconnect();
          if(envTarget)envTarget.dispose();
          if (r && r.disconnect(), n)
            try {
              n.dispose();
              if (mini)n.forceContextLoss();
            } catch (e) {}
          e.innerHTML = "";
        }
      );
    },
  };
})();
