/* Clean n Easy — hero 3D: Lamborghini Gallardo (buddy's GLB) on the carbon stage.
   Vendored three.module + GLTFLoader, own code. Fails soft: if WebGL or the
   model fails, the stage hides and the hero stays carbon + headline. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

(function () {
  var stage = document.getElementById('heroStage');
  var canvas = document.getElementById('heroCanvas');
  var loading = document.getElementById('heroLoading');
  var loadingFill = document.getElementById('heroLoadingFill');
  var loadingPct = document.getElementById('heroLoadingPct');
  var hint = document.getElementById('heroHint');
  if (!stage || !canvas) return;
  if (!window.WebGLRenderingContext) { stage.style.display = 'none'; return; }

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (e) { stage.style.display = 'none'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } else if (THREE.sRGBEncoding) {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 1.6, 8.4);
  camera.lookAt(0, 0.6, 0);

  /* Studio lights: white key, red rim (brand #D12424), cool fill.
     Ambient kept low — flat white light is what desaturates the red. */
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  var key = new THREE.DirectionalLight(0xffffff, 0.8);
  key.position.set(5, 8, 6);
  scene.add(key);
  var rim = new THREE.DirectionalLight(0xd12424, 1.6);
  rim.position.set(-6, 4, -6);
  scene.add(rim);
  var fill = new THREE.DirectionalLight(0xbfd4ff, 0.4);
  fill.position.set(-4, 2, 7);
  scene.add(fill);

  /* Fake studio environment so the clearcoat paint has something to reflect.
     EVERYTHING in the room is red or near-black: any reflection the paint
     picks up is red, never white — white reflections were washing the
     hood and bumper to pink as the car rotated. */
  try {
    var pmrem = new THREE.PMREMGenerator(renderer);
    var env = new THREE.Scene();
    var room = new THREE.Mesh(
      new THREE.BoxGeometry(20, 10, 20),
      new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide })
    );
    env.add(room);
    function strip(x, y, z, w, h, color, intensity) {
      var m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: color })
      );
      m.material.color.multiplyScalar(intensity);
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    }
    strip(0, 4.8, 0, 14, 4, 0xd12424, 2.5);     /* red softbox above */
    strip(-9, 2, 0, 4, 3, 0xd12424, 2.5);      /* red strip left */
    strip(9, 2, 0, 4, 3, 0xd12424, 1.5);       /* red strip right */
    strip(0, 2, -9, 10, 3, 0xd12424, 0.8);     /* red back glow */
    scene.environment = pmrem.fromScene(env, 0.06).texture;
    pmrem.dispose();
  } catch (e) { /* reflections optional */ }

  /* Floor shadow blob + thin red stage ring */
  var carGroup = new THREE.Group();
  carGroup.rotation.y = -0.55;
  scene.add(carGroup);

  function radialTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    var t = new THREE.CanvasTexture(c);
    return t;
  }
  var shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 3.4),
    new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  carGroup.add(shadow);
  var ring = new THREE.Mesh(
    new THREE.RingGeometry(3.05, 3.12, 96),
    new THREE.MeshBasicMaterial({ color: 0xd12424, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  carGroup.add(ring);

  var model = null;
  var loaded = false;
  var visible = true;
  var dragging = false;
  var lastX = 0;
  var tilt = 0;
  var userHoldUntil = 0;

  function fit() {
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    /* pull back only on narrow screens; wide screens keep the designed distance */
    camera.position.z = camera.aspect >= 1 ? 8.6 : Math.min(8.6 / camera.aspect, 18);
    camera.lookAt(0, 0.7, 0);
    camera.updateProjectionMatrix();
  }

  new GLTFLoader().load('assets/gallardo.glb', function (gltf) {
    model = gltf.scene;
    /* Buddy: the car itself is red — recolour the body paint materials
       (gallardo_paint / gallardo_paint.001, both clearcoat) and give the
       paint a glossier finish; glass, chrome, tyres and lights untouched.
       Deep red, so the hood and roof stay red under the studio lights
       instead of washing out to pink. */
    var RED = new THREE.Color(0x9e0b16);
    model.traverse(function (o) {
      if (o.isMesh && o.material && /paint/i.test(o.material.name || '')) {
        o.material.color.copy(RED);
        o.material.roughness = 0.35;
        o.material.metalness = 0;
        /* Kill the clearcoat lobe outright. The pale band on the nose
           is the clearcoat's white specular highlight from the key
           light — it sits exactly where the nose faces the camera at
           front views, and no amount of dimming the room lights
           moves it. Without it, the paint's gloss comes from the
           soft red environment reflection instead. */
        if ('clearcoat' in o.material) o.material.clearcoat = 0;
        /* tame the environment reflection on the paint — it was the
           main source of the white-pink washout on hood and bumper */
        if ('envMapIntensity' in o.material) o.material.envMapIntensity = 0.4;
      }
    });
    var box = new THREE.Box3().setFromObject(model);
    var size = new THREE.Vector3();
    box.getSize(size);
    var center = new THREE.Vector3();
    box.getCenter(center);
    var longest = Math.max(size.x, size.y, size.z) || 1;
    var scale = 5.6 / longest;
    model.scale.setScalar(scale);
    /* centre X/Z, lowest point (wheels) at y = 0 */
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    carGroup.add(model);
    camera.position.set(0, 1.5, 8.6);
    camera.lookAt(0, 0.7, 0);
    loaded = true;
    if (loading) loading.style.display = 'none';
    if (hint) hint.style.opacity = '1';
    stage.classList.add('is-ready');
    renderer.render(scene, camera);
    fit();
  }, function (xhr) {
    if (xhr.total && loadingFill && loadingPct) {
      var pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
      loadingFill.style.width = pct + '%';
      loadingPct.textContent = pct + '%';
    }
  }, function () {
    stage.style.display = 'none';
  });

  /* Drag to orbit (Y only, slight tilt); auto-rotate when idle */
  canvas.addEventListener('pointerdown', function (e) {
    dragging = true; lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - lastX;
    lastX = e.clientX;
    carGroup.rotation.y += dx * 0.005;
    tilt = THREE.MathUtils.clamp(tilt + dx * 0.0004, -0.06, 0.06);
  });
  function endDrag() { dragging = false; canvas.style.cursor = 'grab'; userHoldUntil = performance.now() + 2500; }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0] && entries[0].isIntersecting;
    }, { threshold: 0.02 }).observe(stage);
  }
  window.addEventListener('resize', fit);
  fit();

  var last = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    if (!visible || document.hidden) { last = now; return; }
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (loaded && !dragging && now > userHoldUntil) carGroup.rotation.y += dt * 0.22;
    carGroup.rotation.x += (tilt - carGroup.rotation.x) * 0.08;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
})();
