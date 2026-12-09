/** Keep paper geometry independent of the phone viewport. Only the outer frame is scaled. */
export function paperPreviewHeight(doc: Document) {
  const main = doc.querySelector('main');
  if (!main) return 0;
  const bounds = main.getBoundingClientRect();
  return Math.ceil(bounds.bottom + (doc.defaultView?.scrollY || 0) + 32);
}

export function lockPaperViewport(doc: Document, width = 794) {
  let viewport = doc.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!viewport) { viewport = doc.createElement('meta'); viewport.name = 'viewport'; doc.head.append(viewport); }
  viewport.content = `width=${width}, initial-scale=1`;
  let style = doc.getElementById('paper-preview-viewport');
  if (!style) { style = doc.createElement('style'); style.id = 'paper-preview-viewport'; doc.head.append(style); }
  style.textContent = `html,body{width:${width}px!important;min-width:${width}px!important}html,body,body *{-webkit-text-size-adjust:none!important;text-size-adjust:none!important}`;
}

function adaptSheetCSS(css: string) {
  return css
    .replace(/@media\s+screen\s+and\s+\(max-width:\s*700px\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '')
    .replace(/:root\b/g, '.paper-root');
}

/** The sheets' styles and a root that stands in for their document, for a shadow tree in this page.
 * Font faces go to this document, as browsers do not register faces inside a shadow tree. */
export function paperShell(source: Document) {
  const styles: Node[] = [];
  for (const node of Array.from(source.querySelectorAll('style,link[rel="stylesheet"]'))) {
    if (node.tagName === 'STYLE') {
      if ((node as HTMLElement).id === 'fit') continue;
      const copy = document.createElement('style');
      copy.textContent = adaptSheetCSS(node.textContent || '');
      styles.push(copy);
    } else styles.push(node.cloneNode(true));
  }
  let fonts = document.querySelector<HTMLStyleElement>('style[data-paper-faces]');
  if (!fonts) { fonts = document.createElement('style'); fonts.dataset.paperFaces = ''; document.head.append(fonts); }
  const faces = Array.from(source.styleSheets).flatMap(sheet => {
    try { return Array.from(sheet.cssRules).filter(rule => rule.type === CSSRule.FONT_FACE_RULE).map(rule => rule.cssText); }
    catch { return []; }
  });
  for (const face of faces) if (!fonts.textContent?.includes(face)) fonts.textContent += face + '\n';
  const root = document.createElement('div');
  root.className = 'paper-root';
  for (const attr of Array.from(source.documentElement.attributes)) if (attr.name.startsWith('data-')) root.setAttribute(attr.name, attr.value);
  const body = document.createElement('div');
  body.className = 'paper-body';
  const computed = source.defaultView?.getComputedStyle(source.body);
  if (computed) {
    body.style.fontFamily = computed.fontFamily;
    body.style.fontSize = computed.fontSize;
    body.style.lineHeight = computed.lineHeight;
    body.style.color = computed.color;
    body.style.letterSpacing = computed.letterSpacing;
  }
  root.append(body);
  return { styles, root, body };
}

/** Display measured sheets in the outer scroll view. A transformed, book-height iframe
 * leaves WebKit with two different scroll extents and can stop painting midway. */
export function showPaperPages(host: HTMLElement, source: Document, scale: number) {
  const sheets = Array.from(source.querySelectorAll<HTMLElement>('.book-sheet, .page'));
  if (!sheets.length || !Number.isFinite(scale) || scale <= 0) return;
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const output = document.createDocumentFragment();
  for (const node of Array.from(source.querySelectorAll('style,link[rel="stylesheet"]'))) {
    if (node.tagName === 'STYLE') {
      if ((node as HTMLElement).id === 'fit') continue;
      const copy = document.createElement('style');
      copy.textContent = adaptSheetCSS(node.textContent || '');
      output.append(copy);
    } else {
      output.append(node.cloneNode(true));
    }
  }
  // Font faces need document scope in browsers which do not register faces in a shadow tree.
  let fonts = document.querySelector<HTMLStyleElement>('style[data-paper-faces]');
  if (!fonts) { fonts = document.createElement('style'); fonts.dataset.paperFaces = ''; document.head.append(fonts); }
  const faces = Array.from(source.styleSheets).flatMap(sheet => {
    try { return Array.from(sheet.cssRules).filter(rule => rule.type === CSSRule.FONT_FACE_RULE).map(rule => rule.cssText); }
    catch { return []; }
  });
  for (const face of faces) if (!fonts.textContent?.includes(face)) fonts.textContent += face + '\n';

  const computed = source.defaultView?.getComputedStyle(source.body);
  const rules = document.createElement('style');
  rules.textContent = `:host{all:initial;display:block;min-width:0;-webkit-text-size-adjust:none;text-size-adjust:none}
  .paper-root,.paper-body{display:block;min-width:0}
  *,*::before,*::after{box-sizing:border-box;-webkit-text-size-adjust:none!important;text-size-adjust:none!important}
  .paper-page{position:relative;overflow:hidden;margin:0 auto 12px;background:#fff;box-shadow:0 1px 3px rgb(0 0 0 / .08)}
  .paper-page:last-child{margin-bottom:0}
  .paper-page>.book-sheet,.paper-page>.page{position:absolute;top:0;left:50%;margin:0!important;box-shadow:none!important;transform-origin:top center}
  @media(prefers-reduced-motion:no-preference){.paper-page{animation:none}}`;
  output.append(rules);

  const paperRoot = document.createElement('div');
  paperRoot.className = 'paper-root';
  for (const attr of Array.from(source.documentElement.attributes)) {
    if (attr.name.startsWith('data-')) paperRoot.setAttribute(attr.name, attr.value);
  }
  const paperBody = document.createElement('div');
  paperBody.className = 'paper-body';
  if (computed) {
    paperBody.style.fontFamily = computed.fontFamily;
    paperBody.style.fontSize = computed.fontSize;
    paperBody.style.lineHeight = computed.lineHeight;
    paperBody.style.color = computed.color;
    paperBody.style.letterSpacing = computed.letterSpacing;
  }

  for (const sheet of sheets) {
    const bounds = sheet.getBoundingClientRect();
    const w = bounds.width || 794;
    const h = bounds.height || 1123;
    const page = document.createElement('div');
    page.className = 'paper-page';
    page.style.width = `${Math.ceil(w * scale)}px`;
    page.style.height = `${Math.ceil(h * scale)}px`;
    const clone = sheet.cloneNode(true) as HTMLElement;
    clone.style.width = `${w}px`;
    clone.style.height = `${h}px`;
    clone.style.setProperty('margin-left', `${-w / 2}px`, 'important');
    clone.style.transform = `scale(${scale})`;
    page.append(clone);
    paperBody.append(page);
  }
  paperRoot.append(paperBody);
  output.append(paperRoot);
  root.replaceChildren(output);
  host.dataset.paperPages = String(sheets.length);
}
