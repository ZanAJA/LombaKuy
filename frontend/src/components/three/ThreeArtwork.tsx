import { useEffect, useRef } from "react";

import { ACESFilmicToneMapping, AmbientLight, DirectionalLight, HemisphereLight, Material, Mesh, MeshBasicMaterial, OrthographicCamera, PCFShadowMap, PlaneGeometry, PMREMGenerator, Scene, SRGBColorSpace, Texture, WebGLRenderer } from "three";

import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { createArtwork } from "./models";

import type { ArtworkKind, ArtworkMetrics } from "./types";



export default function ThreeArtwork({ kind, paused, onReady, onFailure }: {

  kind: ArtworkKind;

  paused: boolean;

  onReady: (metrics: ArtworkMetrics) => void;

  onFailure: () => void;

}) {

  const mountRef = useRef<HTMLDivElement>(null);

  const playbackRef = useRef<(paused: boolean) => void>(() => {});

  const pausedRef = useRef(paused);



  useEffect(() => {

    pausedRef.current = paused;

    playbackRef.current(paused);

  }, [paused]);



  useEffect(() => {

    const mount = mountRef.current;

    const host = mount?.parentElement;

    if (!mount || !host) return;

    const canvas = document.createElement("canvas");

    canvas.className = "three-artwork-canvas";

    canvas.setAttribute("aria-hidden", "true");

    mount.append(canvas);

    let renderer: WebGLRenderer;

    try {

      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });

    } catch { canvas.remove(); onFailure(); return; }



    const scene = new Scene();

    const camera = new OrthographicCamera(-3, 3, 3, -3, .1, 40);

    camera.position.set(0, kind === "hero" ? 2.3 : 1.8, 12);

    camera.lookAt(0, .05, 0);

    const artworkPixelRatio = kind === "hero"

      ? Math.min(window.devicePixelRatio || 1, 1.5)

      : Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);

    renderer.setPixelRatio(artworkPixelRatio);

    renderer.localClippingEnabled = true;

    renderer.outputColorSpace = SRGBColorSpace;

    renderer.toneMapping = ACESFilmicToneMapping;

    renderer.toneMappingExposure = .95;

    renderer.shadowMap.enabled = kind !== "discovery";

    renderer.shadowMap.type = PCFShadowMap;

    renderer.setClearColor(0xf7f5ef, 0);



    const environment = new RoomEnvironment();

    // Broad studio cards produce continuous highlights across the curved pages.

    const softbox = new Mesh(new PlaneGeometry(4, 7), new MeshBasicMaterial({ color: 0xffffff }));

    softbox.material.color.multiplyScalar(3);

    softbox.position.set(-4, 3, 4);

    softbox.lookAt(0, 0, 0);

    const reflectionFlag = new Mesh(new PlaneGeometry(3, 6), new MeshBasicMaterial({ color: 0x1d2440 }));

    reflectionFlag.position.set(4, 1, 3);

    reflectionFlag.lookAt(0, 0, 0);

    environment.add(softbox, reflectionFlag);

    const generator = new PMREMGenerator(renderer);

    const environmentTarget = generator.fromScene(environment, .04);

    scene.environment = environmentTarget.texture;

    scene.environmentIntensity = kind === "hero" ? .65 : .6;

    environment.dispose();

    generator.dispose();

    scene.add(new AmbientLight(0xffffff, kind === "hero" ? .18 : .12));

    scene.add(new HemisphereLight(kind === "hero" ? 0xf0f0ed : 0xe5f3f0, kind === "hero" ? 0x66676b : 0x56516f, kind === "hero" ? .25 : .8));

    const keyLight = new DirectionalLight(0xf7f5ef, kind === "hero" ? 2.1 : 2.5);

    keyLight.position.set(-4, 6, 7);

    keyLight.castShadow = kind !== "discovery";

    keyLight.shadow.mapSize.set(kind === "hero" ? 2048 : 1024, kind === "hero" ? 2048 : 1024);

    keyLight.shadow.camera.left = -4;

    keyLight.shadow.camera.right = 4;

    keyLight.shadow.camera.top = 4;

    keyLight.shadow.camera.bottom = -4;

    keyLight.shadow.camera.near = 1;

    keyLight.shadow.camera.far = 20;

    keyLight.shadow.bias = -.0003;

    keyLight.shadow.normalBias = .008;

    keyLight.shadow.radius = 4;

    const rimLight = new DirectionalLight(kind === "hero" ? 0xe5e8ec : 0x9bbec9, kind === "hero" ? 1.4 : 3.5);

    rimLight.position.set(4, 2, -3);

    const fillLight = new DirectionalLight(kind === "hero" ? 0xe3e5e8 : 0x9bbec9, kind === "hero" ? .3 : .3);

    fillLight.position.set(3, -1, 6);

    scene.add(keyLight, rimLight, fillLight);

    const artwork = createArtwork(kind);

    if (kind === "hero") {

      artwork.sculpture.rotation.y = -.24;

    }

    artwork.root.traverse(object => {

      if (!(object instanceof Mesh)) return;

      const finish = Array.isArray(object.material) ? object.material[0] : object.material;

      object.castShadow = !finish.transparent && !("transmission" in finish && Number(finish.transmission) > 0);

      object.receiveShadow = !finish.transparent;

    });

    scene.add(artwork.root);

    let disposed = false;

    let compiled = false;

    let notified = false;

    let lastFrame = 0;

    let frameCount = 0;

    let sampleStartedAt = performance.now();

    let sampleStartedFrame = 0;

    let slowWindows = 0;

    let qualityCeiling = artworkPixelRatio;

    let dragHorizontal = 0;

    let dragVertical = 0;

    let hoverHorizontal = 0;

    let hoverVertical = 0;

    let rotationHorizontal = 0;

    let rotationVertical = 0;

    let activePointer: number | null = null;

    let pointerStartX = 0;

    let pointerStartY = 0;

    let dragStartHorizontal = 0;

    let dragStartVertical = 0;

    let motionTime = kind === "hero" ? 8000 : 0;

    let previousTime = performance.now();

    const baseRotation = artwork.sculpture.rotation.clone();

    const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));



    function draw(time: number) {

      if (disposed || !compiled || document.hidden) return;

      const interval = 1000 / 30;

      if (!pausedRef.current && time - lastFrame < interval) return;

      lastFrame = time - (time - lastFrame) % interval;

      if (!pausedRef.current) motionTime += Math.min(time - previousTime, 80);

      previousTime = time;



      const horizontal = dragHorizontal + hoverHorizontal * .065;

      const vertical = dragVertical + hoverVertical * .04;

      rotationHorizontal += (horizontal - rotationHorizontal) * (pausedRef.current ? 1 : .18);

      rotationVertical += (vertical - rotationVertical) * (pausedRef.current ? 1 : .18);

      artwork.sculpture.rotation.y = baseRotation.y + rotationHorizontal;

      artwork.sculpture.rotation.x = baseRotation.x + rotationVertical;

      if (!pausedRef.current) {

        artwork.sculpture.position.y = (kind === "emblem" ? .35 : 0) + Math.sin(motionTime * .0006) * .035;

        artwork.satellites.forEach((orb, index) => { orb.position.y = Number(orb.userData.baseY) + Math.sin(motionTime * .00065 + index * 2) * .08; });

      }

      artwork.animate(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? (kind === "discovery" ? 8.5 : 13.8) : motionTime / 1000);

      canvas.dataset.motionTime = (motionTime / 1000).toFixed(3);

      renderer.render(scene, camera);

      canvas.dataset.frameCount = String(++frameCount);

      if (time - sampleStartedAt >= 1000) {

        const fps = (frameCount - sampleStartedFrame) * 1000 / (time - sampleStartedAt);

        canvas.dataset.fps = String(Math.round(fps));

        if (!pausedRef.current && frameCount > 60) {

          slowWindows = fps < 25 ? slowWindows + 1 : 0;

          if (slowWindows >= 3 && renderer.getPixelRatio() > .85) {

            qualityCeiling = Math.max(.85, renderer.getPixelRatio() - .25);

            renderer.setPixelRatio(qualityCeiling);

            renderer.setSize(host!.clientWidth, host!.clientHeight, false);

            canvas.dataset.pixelRatio = qualityCeiling.toFixed(2);

            slowWindows = 0;

          }

        }

        sampleStartedAt = time;

        sampleStartedFrame = frameCount;

      }

      if (!notified) {

        notified = true;

        onReady({ triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls, width: canvas!.width, height: canvas!.height });

      }

      canvas!.dataset.rotationY = artwork.sculpture.rotation.y.toFixed(4);



    }



    function syncPlayback() {

      if (disposed || !compiled) return;

      previousTime = performance.now();

      sampleStartedAt = previousTime; sampleStartedFrame = frameCount; slowWindows = 0;

      const running = !document.hidden && !pausedRef.current;

      canvas!.dataset.animating = String(running);

      renderer.setAnimationLoop(running ? draw : null);

      if (!document.hidden) draw(performance.now());

    }

    playbackRef.current = syncPlayback;



    function resize() {

      const width = host!.clientWidth;

      const height = host!.clientHeight;

      if (!width || !height || disposed) return;

      const overlap = kind === "hero" ? parseFloat(getComputedStyle(host!).getPropertyValue("--hero-overlap")) || 0 : 0;

      const framingHeight = Math.max(1, height - overlap);

      const aspect = width / framingHeight;

      const viewHeight = kind === "hero" ? Math.max(7.1, 7.8 / aspect) : kind === "discovery" ? Math.max(4.1, 6.8 / aspect) : kind === "podium" ? Math.max(5.3, 6.2 / aspect) : 4.3;

      // Margin covers articulated reach and the full allowed drag rotation.

      if (kind === "hero") artwork.sculpture.userData.exitDistance = Math.max(viewHeight * aspect, viewHeight) * 2 + 12;

      camera.left = -viewHeight * aspect / 2;

      camera.right = viewHeight * aspect / 2;

      camera.top = viewHeight / 2 + overlap / framingHeight * viewHeight;

      if (kind === "hero") artwork.sculpture.userData.descentDistance = viewHeight + 8;

      camera.bottom = -viewHeight / 2;

      camera.updateProjectionMatrix();

      // Bound total pixels as well as DPR; large retina canvases otherwise multiply GPU cost.

      const ratio = Math.min(qualityCeiling, Math.sqrt(2_000_000 / (width * height)));

      renderer.setPixelRatio(ratio);

      renderer.setSize(width, height, false);

      canvas.dataset.pixelRatio = ratio.toFixed(2);

      draw(performance.now());

    }

    const observer = new ResizeObserver(resize);

    observer.observe(host);

    const onPointerDown = (event: PointerEvent) => {

      if (kind !== "hero" || activePointer !== null) return;

      activePointer = event.pointerId;

      pointerStartX = event.clientX;

      pointerStartY = event.clientY;

      dragStartHorizontal = dragHorizontal;

      dragStartVertical = dragVertical;

      hoverHorizontal = 0;

      hoverVertical = 0;

      mount.setPointerCapture(event.pointerId);

      mount.dataset.dragging = "true";

    };

    const onPointerMove = (event: PointerEvent) => {

      if (kind !== "hero") return;

      if (activePointer === event.pointerId) {

        dragHorizontal = clamp(dragStartHorizontal + (event.clientX - pointerStartX) / mount.clientWidth * 2.4, 1.1);

        dragVertical = clamp(dragStartVertical + (event.clientY - pointerStartY) / mount.clientHeight * 1.2, .48);

      } else if (activePointer === null && event.pointerType !== "touch") {

        const rectangle = mount.getBoundingClientRect();

        hoverHorizontal = clamp((event.clientX - rectangle.left) / rectangle.width * 2 - 1, 1);

        hoverVertical = clamp((event.clientY - rectangle.top) / rectangle.height * 2 - 1, 1);

      }

      if (pausedRef.current) draw(performance.now());

    };

    const onPointerEnd = (event: PointerEvent) => {

      if (activePointer !== event.pointerId) return;

      if (event.type === "pointerup") {

        dragHorizontal = clamp(dragStartHorizontal + (event.clientX - pointerStartX) / mount.clientWidth * 2.4, 1.1);

        dragVertical = clamp(dragStartVertical + (event.clientY - pointerStartY) / mount.clientHeight * 1.2, .48);

      }

      activePointer = null;

      delete mount.dataset.dragging;

      if (mount.hasPointerCapture(event.pointerId)) mount.releasePointerCapture(event.pointerId);

      if (pausedRef.current) draw(performance.now());

    };

    const onPointerLeave = () => {

      if (activePointer !== null) return;

      hoverHorizontal = 0;

      hoverVertical = 0;

      if (pausedRef.current) draw(performance.now());

    };

    const onReset = () => {

      dragHorizontal = 0;

      dragVertical = 0;

      hoverHorizontal = 0;

      hoverVertical = 0;

      if (pausedRef.current) draw(performance.now());

    };

    const onKeyDown = (event: KeyboardEvent) => {

      if (kind !== "hero") return;

      if (event.key === "Home") onReset();

      else if (event.key === "ArrowLeft") dragHorizontal = clamp(dragHorizontal - .15, 1.1);

      else if (event.key === "ArrowRight") dragHorizontal = clamp(dragHorizontal + .15, 1.1);

      else if (event.key === "ArrowUp") dragVertical = clamp(dragVertical - .12, .48);

      else if (event.key === "ArrowDown") dragVertical = clamp(dragVertical + .12, .48);

      else return;

      event.preventDefault();

      if (pausedRef.current) draw(performance.now());

    };

    const onContextLost = (event: Event) => { event.preventDefault(); onFailure(); };

    canvas.addEventListener("webglcontextlost", onContextLost);

    if (kind === "hero") {

      mount.addEventListener("pointerdown", onPointerDown);

      mount.addEventListener("pointermove", onPointerMove);

      mount.addEventListener("pointerup", onPointerEnd);

      mount.addEventListener("pointercancel", onPointerEnd);

      mount.addEventListener("pointerleave", onPointerLeave);

      mount.addEventListener("dblclick", onReset);

      mount.addEventListener("keydown", onKeyDown);

    }

    document.addEventListener("visibilitychange", syncPlayback);

    resize();

    // Compile before the first visible frame; supporting GPUs compile in parallel.

    void renderer.compileAsync(scene, camera).then(() => {

      if (disposed) return;

      compiled = true;

      canvas.dataset.prepared = "true";

      resize();

      syncPlayback();

    }).catch(() => { if (!disposed) onFailure(); });



    return () => {

      disposed = true;

      playbackRef.current = () => {};

      renderer.setAnimationLoop(null);

      observer.disconnect();

      canvas.removeEventListener("webglcontextlost", onContextLost);

      mount.removeEventListener("pointerdown", onPointerDown);

      mount.removeEventListener("pointermove", onPointerMove);

      mount.removeEventListener("pointerup", onPointerEnd);

      mount.removeEventListener("pointercancel", onPointerEnd);

      mount.removeEventListener("pointerleave", onPointerLeave);

      mount.removeEventListener("dblclick", onReset);

      mount.removeEventListener("keydown", onKeyDown);

      document.removeEventListener("visibilitychange", syncPlayback);

      const geometries = new Set<Mesh["geometry"]>();

      const materials = new Set<Material>(artwork.materials);

      const textures = new Set<Texture>();

      scene.traverse(object => {

        if (!(object instanceof Mesh)) return;

        geometries.add(object.geometry);

        const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];

        meshMaterials.forEach(material => {

          materials.add(material);

          Object.values(material).forEach(value => { if (value instanceof Texture) textures.add(value); });

        });

      });

      geometries.forEach(geometry => geometry.dispose());

      materials.forEach(material => material.dispose());

      textures.forEach(texture => texture.dispose());

      environmentTarget.dispose();

      keyLight.shadow.map?.dispose();

      scene.environment = null;

      renderer.dispose();

      renderer.forceContextLoss();

      canvas.remove();

      scene.clear();

    };

  }, [kind, onReady, onFailure]);



  return <div ref={mountRef} className="three-artwork-mount" role={kind === "hero" ? "group" : undefined} aria-label={kind === "hero" ? "Model tiga dimensi. Geser untuk memutar, gunakan tombol panah, atau tekan Home untuk mengatur ulang." : undefined} tabIndex={kind === "hero" ? 0 : undefined} aria-hidden={kind === "hero" ? undefined : true} />;

}















