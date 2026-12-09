import { paperShell } from './paperPreview';

/**
 * The printed book on screen, page by page or in spreads, scrolled or turned like a book.
 *
 * The pages are copies of the measured A4 sheets in the print frame, shown in a shadow tree and
 * only scaled, so the screen shows exactly what prints. Page 1 (the cover) is a right-hand page;
 * even pages are left-hand pages. In "flip" the view fits the box and pages turn over the spine.
 */
export type BookView = { spread: boolean; flip: boolean };
export type BookState = { first: number; last: number; total: number; canPrev: boolean; canNext: boolean };

const TURN_MS = 620;
const CSS = `
:host{all:initial;display:block;min-width:0;-webkit-text-size-adjust:none;text-size-adjust:none}
*,*::before,*::after{box-sizing:border-box;-webkit-text-size-adjust:none!important;text-size-adjust:none!important}
.paper-root,.paper-body{display:block;min-width:0}
.pb-page{position:relative;flex:none;overflow:hidden;background:#fff}
.pb-page>.book-sheet{position:absolute;top:0;left:0;margin:0!important;box-shadow:none!important;transform-origin:top left}
.pb-blank{flex:none}
.pb-scroll{display:flex;flex-direction:column;align-items:center;gap:12px}
.pb-scroll .pb-page{box-shadow:0 1px 3px rgb(0 0 0 / .08)}
.pb-row{display:flex;justify-content:center;box-shadow:0 1px 3px rgb(0 0 0 / .08)}
.pb-row .pb-page{box-shadow:none}
.pb-spread .pb-page.verso::after,.pb-spread .pb-page.recto::after{content:'';position:absolute;top:0;bottom:0;width:7%;pointer-events:none}
.pb-spread .pb-page.verso::after{right:0;background:linear-gradient(to left,rgb(0 0 0 / .11),rgb(0 0 0 / .03) 35%,transparent)}
.pb-spread .pb-page.recto::after{left:0;background:linear-gradient(to right,rgb(0 0 0 / .11),rgb(0 0 0 / .03) 35%,transparent)}
.pb-flip{height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;cursor:default}
.pb-flip img{-webkit-user-drag:none}
.pb-stage{position:relative;flex:none;perspective:2600px}
.pb-stage>.pb-slot{position:absolute;top:0;height:100%}
.pb-stage>.pb-slot>.pb-page{box-shadow:0 2px 10px rgb(0 0 0 / .1)}
.pb-leaf{position:absolute;top:0;height:100%;transform-style:preserve-3d;z-index:2;will-change:transform}
.pb-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:#fff;overflow:hidden}
.pb-face.back{transform:rotateY(180deg)}
.pb-face>.pb-page{position:absolute;inset:0}
.pb-shade{position:absolute;inset:0;pointer-events:none;opacity:0;z-index:3}
.pb-under{position:absolute;top:0;height:100%;pointer-events:none;opacity:0;z-index:1}
a[href^="#"]{cursor:pointer}
`;

export class PaperBook {
  private root: ShadowRoot;
  private body: HTMLElement;
  private pages: HTMLElement[] = [];
  private ids = new Map<string, number>();
  private w = 794;
  private h = 1123;
  private scale = 1;
  private width = 0;
  private height = 0;
  /** The page the reader is on (0 = cover), kept across view changes. */
  private at = 0;
  private turning = false;
  private reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private stage?: HTMLElement;
  private startX = 0;
  private startY = 0;
  private mode = '';
  /** Counts jumps, so a page turn still running when the reader jumps does not land afterwards. */
  private jumps = 0;

  constructor(private host: HTMLElement, source: Document, private view: BookView, private onState?: (state: BookState) => void) {
    this.root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const sheets = Array.from(source.querySelectorAll<HTMLElement>('.book-sheet'));
    const first = sheets[0]?.getBoundingClientRect();
    if (first?.width) { this.w = first.width; this.h = first.height; }
    const shell = paperShell(source);
    const rules = document.createElement('style');
    rules.textContent = CSS;
    sheets.forEach((sheet, i) => {
      const page = document.createElement('div');
      // Page numbers count from the cover, which is page 1, a right-hand page.
      page.className = `pb-page ${i % 2 ? 'verso' : 'recto'}`;
      page.dataset.index = String(i);
      const clone = sheet.cloneNode(true) as HTMLElement;
      clone.style.width = `${this.w}px`;
      clone.style.height = `${this.h}px`;
      // Pictures are not dragged away when a page is swiped with a mouse.
      for (const img of Array.from(clone.querySelectorAll('img'))) img.draggable = false;
      page.append(clone);
      for (const el of Array.from(clone.querySelectorAll<HTMLElement>('[id]'))) if (!this.ids.has(el.id)) this.ids.set(el.id, i);
      this.pages.push(page);
    });
    this.body = shell.body;
    this.root.replaceChildren(...shell.styles, rules, shell.root);
    this.root.addEventListener('click', this.onClick);
    host.dataset.paperPages = String(this.pages.length);
  }

  destroy() {
    this.root.removeEventListener('click', this.onClick);
    window.removeEventListener('keydown', this.onKey);
    this.root.replaceChildren();
  }

  get total() { return this.pages.length; }

  setView(view: BookView) {
    if (!this.view.flip && this.mode) this.at = this.scrolledTo();
    this.view = view;
    this.render();
  }

  /** The box the book is shown in. In "flip" both sides count; scrolled, only the width. */
  setSize(width: number, height: number) {
    const scrolled = this.mode === this.key() && !this.view.flip;
    // A scrolled book only follows the width: phones resize the height as their toolbars come and go.
    if (width === this.width && (scrolled || height === this.height)) return;
    if (scrolled) this.at = this.scrolledTo();
    this.width = width;
    this.height = height;
    this.render();
  }

  next() { this.turn(1); }
  prev() { this.turn(-1); }

  goTo(index: number) {
    this.jumps++;
    this.at = Math.max(0, Math.min(this.total - 1, index));
    if (this.view.flip) this.render();
    else this.pages[this.at]?.scrollIntoView({ block: 'start', behavior: this.reduced ? 'auto' : 'smooth' });
  }

  private key() { return `${this.view.spread}:${this.view.flip}`; }

  /** The first page showing at the top of the scrolled book. */
  private scrolledTo() {
    let box: HTMLElement | null = this.host.parentElement, top = 0;
    while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (box) top = box.getBoundingClientRect().top;
    const index = this.pages.findIndex(page => page.isConnected && page.getBoundingClientRect().bottom > top + 48);
    return index < 0 ? this.at : index;
  }

  /** Left and right page of the spread holding page i; -1 where the spread has no page. */
  private spreadOf(i: number): [number, number] {
    const left = i % 2 ? i : i - 1;
    return [left, left + 1 < this.total ? left + 1 : -1];
  }

  private visible(): number[] {
    if (!this.view.spread) return [this.at];
    return this.spreadOf(this.at);
  }

  private emit() {
    const shown = this.visible().filter(i => i >= 0);
    const first = Math.min(...shown), last = Math.max(...shown);
    this.onState?.({ first: first + 1, last: last + 1, total: this.total, canPrev: first > 0, canNext: last < this.total - 1 });
  }

  private sized(index: number) {
    const page = this.pages[index];
    page.style.width = `${this.w * this.scale}px`;
    page.style.height = `${this.h * this.scale}px`;
    (page.firstElementChild as HTMLElement).style.transform = `scale(${this.scale})`;
    return page;
  }

  private blank() {
    const el = document.createElement('div');
    el.className = 'pb-blank';
    el.style.width = `${this.w * this.scale}px`;
    el.style.height = `${this.h * this.scale}px`;
    return el;
  }

  private render() {
    if (!this.width) return;
    this.mode = this.key();
    const across = this.view.spread ? 2 : 1;
    window.removeEventListener('keydown', this.onKey);
    this.stage = undefined;
    if (this.view.flip) {
      this.scale = Math.min(1.25, this.width / (this.w * across), (this.height || this.h) / this.h);
      const box = document.createElement('div');
      box.className = 'pb-flip';
      box.style.height = `${this.height}px`;
      const stage = document.createElement('div');
      stage.className = 'pb-stage';
      stage.style.width = `${this.w * this.scale * across}px`;
      stage.style.height = `${this.h * this.scale}px`;
      box.append(stage);
      this.stage = stage;
      this.lay(this.visible());
      box.addEventListener('pointerdown', this.onDown);
      box.addEventListener('pointerup', this.onUp);
      box.addEventListener('dragstart', event => event.preventDefault());
      window.addEventListener('keydown', this.onKey);
      this.body.replaceChildren(box);
    } else {
      this.scale = Math.min(1, this.width / (this.w * across));
      const list = document.createElement('div');
      list.className = `pb-scroll${this.view.spread ? ' pb-spread' : ''}`;
      if (this.view.spread) {
        for (let left = -1; left < this.total; left += 2) {
          const row = document.createElement('div');
          row.className = 'pb-row';
          row.append(left >= 0 ? this.sized(left) : this.blank(), left + 1 < this.total ? this.sized(left + 1) : this.blank());
          list.append(row);
        }
      } else for (let i = 0; i < this.total; i++) list.append(this.sized(i));
      this.body.replaceChildren(list);
      const page = this.pages[this.at];
      if (this.at && page) requestAnimationFrame(() => page.scrollIntoView({ block: 'start' }));
    }
    this.body.classList.toggle('pb-spread', this.view.spread);
    this.emit();
  }

  /** Puts the given pages (left to right) in the stage's slots. */
  private lay(indexes: number[]) {
    const stage = this.stage!;
    const width = this.w * this.scale;
    stage.replaceChildren(...indexes.map((index, k) => {
      const slot = document.createElement('div');
      slot.className = 'pb-slot';
      slot.style.left = `${k * width}px`;
      slot.style.width = `${width}px`;
      if (index >= 0) slot.append(this.sized(index));
      return slot;
    }));
  }

  private face(index: number, back: boolean) {
    const face = document.createElement('div');
    face.className = `pb-face${back ? ' back' : ''}`;
    if (index >= 0) face.append(this.sized(index));
    const shade = document.createElement('div');
    shade.className = 'pb-shade';
    face.append(shade);
    return { face, shade };
  }

  private turn(step: 1 | -1) {
    if (this.turning) return;
    if (!this.view.flip) return;
    const spread = this.view.spread;
    const from = this.visible();
    const target = spread ? (step > 0 ? from[1] + 1 : from[0] - 1) : this.at + step;
    if (target < 0 || target >= this.total || (spread && step > 0 && from[1] < 0)) return;
    const to = spread ? this.spreadOf(target) : [target];
    if (this.reduced || !this.stage) { this.at = target; this.lay(to); this.emit(); return; }
    this.turning = true;
    const jump = this.jumps;
    const width = this.w * this.scale;
    // What lies under the turning leaf, the leaf's two faces, and the hinge it turns on.
    let under: number[], front: number, back: number, left: number, origin: string, end: number, start = 0;
    if (spread) {
      if (step > 0) { under = [from[0], to[1]]; front = from[1]; back = to[0]; left = width; origin = 'left center'; end = -180; }
      else { under = [to[0], from[1]]; front = from[0]; back = to[1]; left = 0; origin = 'right center'; end = 180; }
    } else if (step > 0) { under = [to[0]]; front = from[0]; back = -1; left = 0; origin = 'left center'; end = -92; }
    else { under = [from[0]]; front = to[0]; back = -1; left = 0; origin = 'left center'; start = -92; end = 0; }
    this.lay(under);
    const leaf = document.createElement('div');
    leaf.className = 'pb-leaf';
    leaf.style.left = `${left}px`;
    leaf.style.width = `${width}px`;
    leaf.style.transformOrigin = origin;
    const a = this.face(front, false), b = this.face(back, true);
    leaf.append(a.face, b.face);
    // A soft shadow the leaf casts on the page it uncovers.
    const shadow = document.createElement('div');
    shadow.className = 'pb-under';
    shadow.style.left = `${spread ? (step > 0 ? width : 0) : 0}px`;
    shadow.style.width = `${width}px`;
    shadow.style.background = `linear-gradient(${step > 0 ? 'to right' : 'to left'},rgb(0 0 0 / .18),transparent 60%)`;
    this.stage.append(shadow, leaf);
    const timing: KeyframeAnimationOptions = { duration: TURN_MS, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' };
    const done = leaf.animate([{ transform: `rotateY(${start}deg)` }, { transform: `rotateY(${end}deg)` }], timing);
    const lifting = !spread && step < 0;
    a.shade.style.background = `linear-gradient(${end < 0 ? 'to left' : 'to right'},rgb(0 0 0 / .22),rgb(255 255 255 / .05))`;
    b.shade.style.background = `linear-gradient(${end < 0 ? 'to right' : 'to left'},rgb(0 0 0 / .2),transparent)`;
    a.shade.animate(lifting ? [{ opacity: .9 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: .9 }], timing);
    b.shade.animate([{ opacity: .9 }, { opacity: 0 }], timing);
    shadow.animate(lifting ? [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 0 }], timing);
    const finish = () => {
      this.turning = false;
      if (jump !== this.jumps) return;
      this.at = target;
      if (this.stage) this.lay(to);
      this.emit();
    };
    done.onfinish = finish;
    done.oncancel = finish;
  }

  private onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || target?.closest('input,select,textarea,[contenteditable="true"]')) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); this.next(); }
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); this.prev(); }
  };

  private onDown = (event: PointerEvent) => { this.startX = event.clientX; this.startY = event.clientY; };

  private onUp = (event: PointerEvent) => {
    const dx = event.clientX - this.startX, dy = event.clientY - this.startY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { if (dx < 0) this.next(); else this.prev(); return; }
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8 || (event.target as HTMLElement).closest('a')) return;
    // A tap near either edge of the book turns the page, as in an e-book.
    const box = this.stage?.getBoundingClientRect();
    if (!box) return;
    const x = (event.clientX - box.left) / box.width;
    if (x > .72) this.next();
    else if (x < .28) this.prev();
  };

  /** Links inside the book (the contents) go to their page instead of the site's address. */
  private onClick = (event: Event) => {
    const link = (event.target as HTMLElement).closest?.('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    const index = this.ids.get(decodeURIComponent((link.getAttribute('href') || '').slice(1)));
    if (index !== undefined) this.goTo(index);
  };
}
