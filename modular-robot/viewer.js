import * as T from "./three.module.min.js";
class RobotViewer extends HTMLElement {
  connectedCallback() {
    this.disposed = false;
    this.start().catch(() => {
      this.setAttribute("data-failed", "");
      this.dispatchEvent(new CustomEvent("viewer-error", { bubbles: true }));
    });
  }
  async start() {
    const data = await fetch("/modular-robot/scene.json").then((r) => {
      if (!r.ok) throw Error("scene");
      return r.json();
    });
    if (this.disposed) return;
    this.data = data;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#f5f6f8");
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "low-power",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.camera = new T.PerspectiveCamera(35, 1, 0.02, 100);
    this.camera.up.set(0, 0, 1);
    this.scene.add(new T.HemisphereLight(0xffffff, 0x69716b, 3));
    const key = new T.DirectionalLight(0xffffff, 4);
    key.position.set(3, -4, 7);
    this.scene.add(key);
    const fill = new T.DirectionalLight(0xffffff, 2);
    fill.position.set(-3, 3, 5);
    this.scene.add(fill);
    this.meshes = data.geoms.map((g) => {
      let geo;
      if (g.type === 6) geo = new T.BoxGeometry(...g.size.map((v) => v * 2));
      else if (g.type === 5) {
        geo = new T.CylinderGeometry(g.size[0], g.size[0], g.size[1] * 2, 24);
        geo.rotateX(Math.PI / 2);
      } else {
        geo = new T.CapsuleGeometry(g.size[0], g.size[1] * 2, 6, 12);
        geo.rotateX(Math.PI / 2);
      }
      let color = new T.Color().setRGB(
        ...g.color.slice(0, 3),
        T.SRGBColorSpace,
      );
      if (g.group === "payload") color = new T.Color("#beb7a6");
      else if (/tire/.test(g.name)) color = new T.Color("#222729");
      else if (/cover/.test(g.name)) color = new T.Color("#3a4548");
      else if (
        Math.max(...g.color.slice(0, 3)) - Math.min(...g.color.slice(0, 3)) >
        0.3
      )
        color = new T.Color("#b86448");
      const mesh = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.65,
          metalness: /rail|mast|baseplate/.test(g.name) ? 0.45 : 0,
        }),
      );
      mesh.userData = { group: g.group, color: color.clone() };
      this.scene.add(mesh);
      return mesh;
    });
    const grid = new T.GridHelper(8, 32, 0xc2c6be, 0xd7dad3);
    grid.rotation.x = Math.PI / 2;
    grid.position.z = -0.012;
    this.scene.add(grid);
    this.az = -0.92;
    this.el = 0.56;
    this.dist = 5.5;
    this.pose = 5;
    this.currentPose = 5;
    this.target = new T.Vector3(0, 0.65, 0.85);
    this.drawPose(5);
    this.onPointerDown = (e) => {
      this.drag = { x: e.clientX, y: e.clientY };
      this.renderer.domElement.setPointerCapture(e.pointerId);
    };
    this.onPointerMove = (e) => {
      if (!this.drag) return;
      this.az -= (e.clientX - this.drag.x) * 0.008;
      this.el = Math.max(
        0.12,
        Math.min(1.4, this.el + (e.clientY - this.drag.y) * 0.005),
      );
      this.drag = { x: e.clientX, y: e.clientY };
      this.render();
    };
    this.onPointerUp = () => {
      this.drag = null;
    };
    this.onWheel = (e) => {
      if (!e.ctrlKey && !this.matches(":focus-within")) return;
      e.preventDefault();
      this.dist = Math.max(3, Math.min(9, this.dist + e.deltaY * 0.003));
      this.render();
    };
    this.addEventListener("pointerdown", this.onPointerDown);
    this.addEventListener("pointermove", this.onPointerMove);
    this.addEventListener("pointerup", this.onPointerUp);
    this.addEventListener("pointercancel", this.onPointerUp);
    this.addEventListener("wheel", this.onWheel, { passive: false });
    this.setAttribute("tabindex", "0");
    this.setAttribute("role", "img");
    this.updateLabel();
    this.onKey = (e) => {
      if (e.key === "ArrowLeft") this.az -= 0.15;
      else if (e.key === "ArrowRight") this.az += 0.15;
      else return;
      e.preventDefault();
      this.render();
    };
    this.addEventListener("keydown", this.onKey);
    this.resize = new ResizeObserver(() => {
      const w = this.clientWidth,
        h = this.clientHeight;
      if (w && h) {
        this.renderer.setSize(w, h);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.render();
      }
    });
    this.resize.observe(this);
    this.observe = new MutationObserver(() => this.update());
    this.observe.observe(this, {
      attributes: true,
      attributeFilter: ["data-pose", "data-module", "data-zoom", "lang"],
    });
    this.update();
    this.setAttribute("data-ready", "");
    this.dispatchEvent(new CustomEvent("viewer-ready", { bubbles: true }));
  }
  drawPose(v) {
    const a = Math.floor(v),
      b = Math.min(a + 1, 5),
      f = v - a;
    const pa = this.data.poses[a],
      pb = this.data.poses[b];
    this.meshes.forEach((m, i) => {
      const x = pa.transforms[i],
        y = pb.transforms[i];
      m.position.fromArray(x.p).lerp(new T.Vector3(...y.p), f);
      const q = (t) =>
        new T.Quaternion().setFromRotationMatrix(
          new T.Matrix4().set(
            ...t.r[0],
            0,
            ...t.r[1],
            0,
            ...t.r[2],
            0,
            0,
            0,
            0,
            1,
          ),
        );
      m.quaternion.copy(q(x)).slerp(q(y), f);
    });
  }
  updateLabel() {
    this.setAttribute(
      "aria-label",
      this.getAttribute("lang") === "en"
        ? "Recorded robot model. Drag or use arrow keys to orbit. Use the controls below to change pose and zoom."
        : "로봇 기록 모델. 드래그 또는 방향키로 회전. 하단 버튼으로 자세와 확대 조절.",
    );
  }
  update() {
    if (!this.meshes) return;
    this.updateLabel();
    this.pose = Math.max(
      0,
      Math.min(5, Number(this.getAttribute("data-pose") ?? 5)),
    );
    const group = this.getAttribute("data-module");
    this.meshes.forEach((m) => {
      const dim = group && group !== "all" && m.userData.group !== group;
      m.material.transparent = !!dim;
      m.material.opacity = dim ? 0.15 : 1;
      m.material.depthWrite = !dim;
    });
    this.dist = 5.5 - Number(this.getAttribute("data-zoom") ?? 0) * 0.7;
    cancelAnimationFrame(this.frame);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      if (this.disposed) return;
      const diff = this.pose - this.currentPose;
      this.currentPose = reduced ? this.pose : this.currentPose + diff * 0.1;
      this.drawPose(this.currentPose);
      this.render();
      if (Math.abs(diff) > 0.003) this.frame = requestAnimationFrame(tick);
    };
    tick();
  }
  render() {
    if (!this.camera) return;
    this.camera.position.set(
      this.target.x + this.dist * Math.cos(this.az) * Math.cos(this.el),
      this.target.y + this.dist * Math.sin(this.az) * Math.cos(this.el),
      this.target.z + this.dist * Math.sin(this.el),
    );
    this.camera.lookAt(this.target);
    this.renderer.render(this.scene, this.camera);
  }
  disconnectedCallback() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resize?.disconnect();
    this.observe?.disconnect();
    for (const [n, f] of [
      ["pointerdown", this.onPointerDown],
      ["pointermove", this.onPointerMove],
      ["pointerup", this.onPointerUp],
      ["pointercancel", this.onPointerUp],
      ["wheel", this.onWheel],
      ["keydown", this.onKey],
    ])
      if (f) this.removeEventListener(n, f);
    this.scene?.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) o.material.dispose();
    });
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.replaceChildren();
  }
}
if (!customElements.get("robot-viewer"))
  customElements.define("robot-viewer", RobotViewer);
