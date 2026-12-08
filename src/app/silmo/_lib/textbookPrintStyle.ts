export const textbookPrintCSS = `
@font-face{font-family:BookSerif;src:url('/silmo/fonts/NanumMyeongjo-Regular.ttf') format('truetype');font-weight:400;font-display:block}
*{box-sizing:border-box;-webkit-text-size-adjust:none!important;text-size-adjust:none!important}html{-webkit-text-size-adjust:100%;text-size-adjust:100%;background:#f4f4f3;color:#27292a;font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}body{margin:0;font-size:10.5pt;line-height:1.8}nav{position:sticky;top:0;z-index:2;padding:16px 24px;background:#fff;border-bottom:1px solid #e5e6e5;display:flex;gap:20px;justify-content:space-between;align-items:center}button{background:#f3f4f3;border:0;border-radius:24px;padding:12px 24px;color:#1c1e1f;cursor:pointer;font:inherit}button:disabled{color:#858a89}main{max-width:min(210mm,100%);margin:32px auto;background:white;padding:20mm 22mm}h1,h2,h3,h4{line-height:1.45;break-after:avoid;page-break-after:avoid}h1{font-size:25pt;font-weight:600;margin:0}h2{font-size:16pt;margin:28px 0 12px;color:#1c1e1f}h3{font-size:12pt;margin:22px 0 10px}h4{font-size:10pt;color:#303334;margin:0 0 8px}p{margin:0 0 12px;orphans:3;widows:3}a{color:inherit;text-decoration:none;overflow-wrap:anywhere}ol,ul{padding-left:22px}li{padding-left:4px;margin:5px 0}.cover{break-after:page;margin:-20mm -22mm 0;height:297mm;display:flex;align-items:center;justify-content:center}.cover img{width:100%;height:100%;object-fit:contain}.contents,.lesson,.colophon{break-before:page}.contents .brand{color:#767b7a;border-top:1px solid #303334;padding-top:16px}.contents h1{margin-top:48px}.edition,.notice,.caption,figcaption,.references{font-size:9pt;color:#6e7271}.notice{margin:24px 0 40px;max-width:430px}.contents h2{border-bottom:1px solid #303334;padding-bottom:12px}.contents ol{list-style:none;padding:0}.contents li{border-bottom:1px solid #e8eae8;padding:10px 0}.contents a{display:flex;gap:22px}.contents b,.contents a span{color:#858a89;font-variant-numeric:tabular-nums}.running{border-top:0;border-bottom:1px solid #dfe2df;display:flex;justify-content:space-between;gap:24px;font-size:9pt;padding:8px 0;margin-bottom:32px;color:#767b7a}.lesson-title{display:flex;gap:24px;align-items:baseline;border-bottom:1px solid #dfe2df;padding-bottom:24px;margin-bottom:28px}.lesson-title>b{color:#303334;font-size:36pt;font-weight:600;line-height:1}.lesson-title p{font-size:11pt;color:#767b7a;margin:8px 0 0}.block{margin:14px 0;min-width:0}.block>h2{border-bottom:1px solid #e2e5e2;padding-bottom:8px}aside{border-left:1px solid #c9cdca;padding:12px 18px;margin:24px 0;background:transparent}aside.objectives{background:white}aside p:last-child{margin-bottom:0}table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9.5pt;line-height:1.65;border-top:1px solid #303334;border-bottom:1px solid #303334;margin:16px 0}th{text-align:left;background:#f8f9f8;font-weight:600}th,td{padding:9px 10px;border-bottom:1px solid #e6e8e6;overflow-wrap:anywhere;vertical-align:top}td p{margin:0}thead{display:table-header-group}tr{break-inside:avoid}figure{margin:24px 0;break-inside:avoid;max-width:100%}figure>svg{display:block;width:100%;height:auto;max-height:220mm}figure>img{display:block;max-width:100%;max-height:220mm;height:auto;margin:auto;object-fit:contain}figcaption{margin-top:10px}.formula{text-align:center;margin:24px 0;overflow-wrap:anywhere}.katex-display{margin:16px 0;white-space:normal}.katex{font-size:1.1em}dl{margin:12px 0}dl>div{margin:10px 0}dt{font-size:9pt;color:#6e7271}dd{margin:3px 0 0 14px}.references{border-top:1px solid #dfe2df;margin-top:32px;padding-top:12px}.references li{overflow-wrap:anywhere}.colophon{padding-top:32px}.block img{max-width:100%}sup,sub{font-size:.72em}
@page{size:A4;margin:20mm 22mm 20mm;@bottom-left{content:none;font-family:sans-serif;font-size:8pt;color:#767b7a;border-top:1px solid #dfe2df;padding-top:3mm}@bottom-right{content:counter(page);font-size:8.5pt;color:#303334;border-top:1px solid #dfe2df;padding-top:3mm}}

@media print{html,body{background:white}nav{display:none}main{padding:0;margin:0;max-width:none}.cover{margin:0}.lesson-title{padding-bottom:18px;margin-bottom:20px}a{color:inherit}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}

/* Printed workbook: restrained running heads, a readable serif body and no UI panels. */
body{font-family:BookSerif,'Batang',serif;font-size:10.5pt;line-height:1.85}
nav{display:none}h1,h2,h3,h4,.running,.brand,.edition,figcaption,.caption,.references{font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}
main{margin:24px auto;padding:18mm 22mm}
h1{font-size:21pt;font-weight:500}h2{font-size:13pt;color:#222;margin:26px 0 12px}h3{font-size:11pt}h4{font-size:9pt;color:#555;font-weight:500}
.contents .brand{font-size:10pt;border-top:1px solid #555;padding-top:10px}.contents h1{margin-top:28px}.edition{font-size:9pt;color:#777}.notice{font-size:8pt;margin:16px 0 28px;line-height:1.7}.contents h2{border-bottom:1px solid #777}.contents li{padding:5px 0;border-color:#ddd}.contents h3{margin-top:24px}.contents b,.contents a span{color:#555}
.running{border-top:1px solid #555;border-bottom:0;padding:8px 0;margin-bottom:22px;color:#666;font-size:8pt}.lesson-title{gap:16px;border-bottom:1px solid #888;padding-bottom:14px;margin-bottom:22px}.lesson-title>b{font-family:BookSerif,serif;color:#333;font-size:22pt;font-weight:400}.lesson-title h1{font-size:18pt;letter-spacing:-.4px}.lesson-title p{font-family:Arial,sans-serif;font-size:9pt;color:#777;margin-top:5px}
aside,aside.objectives{background:transparent;border-left:0;border-top:1px solid #c5c5c5;border-bottom:1px solid #ddd;padding:12px 0;margin:22px 0}aside ol{margin:0}aside p{margin-bottom:6px}.block>h2{border:0;padding:0}.block{margin:12px 0}
table{border-top:1px solid #555;border-bottom:1px solid #888;font-size:9.5pt}th{background:white;font-weight:500;font-family:Arial,'Apple SD Gothic Neo',sans-serif}th,td{border-color:#d5d5d5;padding:7px 9px}.references{border-color:#aaa;font-size:8pt}dl>div{display:grid;grid-template-columns:minmax(44px,auto) 1fr;gap:14px;align-items:baseline;margin:5px 0}dd{margin:0}dt{font-size:9pt}.colophon{font-size:9pt}
@media print{main{margin:0;padding:0}.lesson-title{padding-bottom:14px}body{color:#222}}

/* Main text and a smaller study margin follow the same flow across printed pages. */
.contents-columns{column-count:2;column-gap:10mm}.contents-columns h3{break-after:avoid}.contents-columns li{break-inside:avoid}.contents a{gap:10px}.contents li{font-size:9pt;line-height:1.6}
.lesson-columns{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);column-gap:7mm;align-items:start}.lesson-main,.lesson-margin{min-width:0}.lesson-margin{font-size:8.5pt;line-height:1.75;border-left:1px solid #ddd;padding-left:4mm}.lesson-margin h2{font-size:10pt;margin:24px 0 10px}.lesson-margin h4{font-size:9pt}.lesson-margin aside{margin:0 0 24px;padding:0 0 16px;border-top:0}.lesson-margin ol{padding-left:17px}.lesson-margin li{margin:7px 0}.lesson-margin p{margin-bottom:7px}.lesson-main table{font-size:8.5pt}.lesson-main th,.lesson-main td{padding:6px}.lesson-main .formula{font-size:9pt}.lesson-main .katex-display{overflow-wrap:anywhere}.lesson{margin-top:48px;padding-top:24px;border-top:1px solid #ddd}.lesson-main .block:has(>h2):not(:first-child){break-after:avoid}.lesson-main .block:has(>h1){break-before:page}
.cover{margin:-18mm -22mm 0;height:auto;aspect-ratio:210/297;break-after:page}.cover img{display:block;width:100%;height:100%;object-fit:contain}.cover>svg{display:block;width:100%;height:100%}.lesson-title{break-inside:avoid}
@media print{.cover{margin:0;width:210mm;height:297mm;aspect-ratio:auto}.lesson{break-before:page;margin:0;padding:0;border:0}.lesson-columns{display:grid}.lesson-margin{font-size:8.5pt}.contents-columns{column-count:2}}
@page:first{margin:0;@bottom-left{content:none;border:0}@bottom-right{content:none;border:0}}
/* Keep long drug names, units and inline calculations inside their text column.
   This applies to preview and print without clipping or reducing body type. */
main{overflow-wrap:anywhere}
.contents a>span{flex:0 0 2ch;white-space:nowrap}
.lesson-title>div,.running>span,dl>div>*,.contents a>*{min-width:0}
dl>div{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}

/* Editorial white textbook pages: pure white paper, thin charcoal rules, unboxed numerals,
   restrained warm-ivory highlights, academic horizontal-rule tables, and an airy outer study margin
   that harmonises with the white line-art covers. */
@font-face{font-family:BookSans;src:url('/silmo/fonts/NanumGothic-Regular.ttf') format('truetype');font-weight:400;font-display:block}
@font-face{font-family:BookSans;src:url('/silmo/fonts/NanumGothic-Bold.ttf') format('truetype');font-weight:700;font-display:block}
@font-face{font-family:BookSans;src:url('/silmo/fonts/NanumGothic-ExtraBold.ttf') format('truetype');font-weight:800;font-display:block}
html{background:#f4f4f3;color:#27292a}
body{font-family:BookSans,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:9.7pt;line-height:1.84;color:#27292a;letter-spacing:-.01em}
h1,h2,h3,h4,.running,.brand,.edition,figcaption,.caption,.references,.lesson-title p,th{font-family:BookSans,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}
p{margin:0 0 2.6mm}

.running{display:flex;justify-content:space-between;gap:8mm;border:0;border-bottom:.2mm solid #dfe2df;padding:0 0 2mm;margin:0 0 6.5mm;font-size:7.4pt;color:#767b7a;letter-spacing:.01em}
.running>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.lesson-title{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:5mm;align-items:baseline;position:relative;margin:0 0 8.2mm;padding:4.6mm 0 5mm;border:0;border-top:.32mm solid #303334;border-bottom:.2mm solid #dfe2df;break-inside:avoid}
.lesson-title::after{content:none;display:none}
.lesson-title .no{flex:none;min-width:7mm;padding:0;border:0}
.lesson-title .no b{display:block;font:400 21pt/1 BookSerif,'Nanum Myeongjo',serif;letter-spacing:-.02em;color:#303334;font-variant-numeric:tabular-nums}
.lesson-title .titles{display:flex;flex-direction:column;min-width:0}
.lesson-title .kicker{margin:0 0 1.6mm;font-size:7.5pt;color:#767b7a;letter-spacing:.01em}
.lesson-title h1{margin:0;font:700 16.5pt/1.34 BookSans,'Apple SD Gothic Neo',sans-serif;color:#1c1e1f;letter-spacing:-.03em}
.lesson-title .en{margin:2mm 0 0;font-size:7.8pt;color:#767b7a;line-height:1.55}

.lesson-columns{column-gap:8mm}
.lesson-main h2{display:flex;align-items:baseline;gap:2.4mm;margin:7.2mm 0 3mm;padding:0 0 1.7mm;border:0;border-bottom:.2mm solid #e2e5e2;font-size:11pt;font-weight:700;line-height:1.44;color:#1c1e1f;letter-spacing:-.02em}
.lesson-main .block>h2{border-bottom:.2mm solid #e2e5e2;padding:0 0 1.7mm}
.lesson-main h2 .no{display:inline;flex:none;min-width:0;height:auto;padding:0;border-radius:0;background:none;color:#858a89;font-size:9.2pt;font-weight:400;letter-spacing:0;font-variant-numeric:tabular-nums}
.lesson-main .block h3{display:block;margin:4.8mm 0 2mm;padding:0;border-radius:0;background:none;color:#1c1e1f;font-size:9.8pt;font-weight:700;line-height:1.5}

aside.objectives{position:relative;margin:3mm 0 6mm;padding:3.4mm 0;border:0;border-top:.25mm solid #303334;border-bottom:.2mm solid #dfe2df;border-radius:0;background:transparent}
aside.objectives h4{position:static;margin:0 0 1.8mm;padding:0;border-radius:0;background:none;color:#767b7a;font-size:7.8pt;font-weight:700;line-height:1.4}
aside.objectives ol{margin:0;padding-left:4.6mm}
.lesson-main aside:not(.objectives){margin:4.4mm 0;padding:.3mm 0 .3mm 3.4mm;border:0;border-left:.32mm solid #c9cdca;border-radius:0;background:none}
.lesson-main aside:not(.objectives) h4{display:block;margin:0 0 .8mm;padding:0;border-radius:0;background:none;border:0;color:#767b7a;font-size:7.6pt;font-weight:700}

table{border-collapse:collapse;border-spacing:0;border:0;border-top:.3mm solid #303334;border-bottom:.25mm solid #303334;border-radius:0;overflow:visible;font-size:8.5pt;line-height:1.62;margin:4.4mm 0}
th{background:#f8f9f8;color:#1c1e1f;font-weight:700;text-align:left;vertical-align:middle}
th,td{padding:1.7mm 2.2mm;border:0;border-bottom:.18mm solid #e6e8e6}
tbody tr:last-child td{border-bottom:0}thead th{border-bottom:.22mm solid #767b7a}
th,td,h1,h2,h3,h4,.running,.book-page-number{word-break:keep-all}
.lesson-main table{font-size:8.4pt}.lesson-main th,.lesson-main td{padding:1.6mm 2.1mm}
figure{margin:5.5mm 0}figcaption{font-size:7.8pt;color:#6e7271;text-align:center}
dl>div{gap:4mm}dt{color:#1c1e1f;font-weight:700;font-size:8.6pt}

.lesson-margin{position:relative;align-self:start;border:0;border-radius:0;background:transparent;padding:.4mm 0 0;font-size:8.1pt;line-height:1.72;color:#4a4e4e}
.lesson-margin::before{content:none;display:none}
.lesson-margin aside{margin:0 0 5mm;padding:0;border:0;background:none}
.lesson-margin h2,.lesson-margin h4{display:block;margin:0 0 2.4mm;padding:2mm 0 0;border:0;border-top:.28mm solid #303334;border-radius:0;background:none;color:#1c1e1f;font-size:8pt;font-weight:700;line-height:1.4;letter-spacing:-.01em;text-align:left}
.lesson-margin ol{padding-left:4mm;color:#4a4e4e}.lesson-margin li{margin:1.6mm 0}.lesson-margin li::marker{color:#858a89}

.contents .brand{border-top:.32mm solid #303334;padding-top:3.5mm;color:#767b7a;font-size:8.5pt;font-weight:700;letter-spacing:.02em}
.contents h1{margin-top:9mm;font-size:20pt;font-weight:700;color:#1c1e1f;letter-spacing:-.03em}
.contents .edition{color:#767b7a;font-size:8.5pt}
.contents .notice{color:#5a5e5e;font-size:8pt;margin:4mm 0 8mm}
.contents h2{font-size:9.5pt;font-weight:700;border-bottom:.25mm solid #303334;padding-bottom:2mm;color:#1c1e1f;margin:0 0 3.5mm}
.contents h3{display:flex;align-items:baseline;gap:2mm;margin:5mm 0 1.6mm;font-size:9.2pt;color:#1c1e1f;font-weight:700}
.contents h3 b{display:inline;min-width:0;height:auto;margin:0;padding:0;border-radius:0;background:none;color:#858a89;font-size:8.4pt;font-weight:400;font-variant-numeric:tabular-nums}
.contents li{border-color:#e8eae8;padding:1.4mm 0;font-size:8.6pt}.contents a span{color:#858a89;font-weight:400;font-variant-numeric:tabular-nums}

.glossary{margin:2mm 0 4mm}.glossary>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:4mm;margin:0;padding:2.2mm 0;border-bottom:.18mm solid #e8eae8}
.glossary dt{font-size:9pt;font-weight:700;color:#1c1e1f}.glossary dt small{display:block;margin-top:.4mm;font-size:7.8pt;font-weight:400;color:#767b7a}.glossary dd{margin:0}.glossary dd p{margin:0}

/* Emphasis as a fine printed textbook marks it: key terms in crisp deep ink, English glosses in
   quiet grey, and a subtle warm-paper highlight under essential definitions. */
.lesson-main strong{font-weight:700;color:#191b1c}
.lesson-main .key-term{font-weight:700;color:#191b1c}
.lesson-main .technical-term{color:#767b7a;font-size:.88em;font-weight:400}
.lesson-main mark{background:linear-gradient(transparent 60%,#f2eee0 60%,#f2eee0 92%,transparent 92%);color:inherit;padding:0 .03em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.lesson-main mark.definition{background:linear-gradient(transparent 60%,#f5f2e6 60%,#f5f2e6 92%,transparent 92%)}
.reading-point{margin:4.5mm 0;padding:.4mm 0 .4mm 3.4mm;border-left:.32mm solid #767b7a;border-radius:0;background:none}
.reading-point p:first-child>strong:first-child{display:inline;margin-right:1.6mm;padding:0;border-radius:0;background:none;color:#1c1e1f;font-size:inherit;line-height:inherit}

/* 확인 문제: questions set as on an exam paper, answers upside down at the page foot. */
.review{--u:.74mm;--body-size:4.25;--table-size:3.6;margin-top:9mm;font-family:BookSerif,'Nanum Myeongjo',serif;color:#111}
.lesson-main .review-head{display:block;margin:0 0 4.5mm;padding:2.4mm 0 0;border:0;border-top:.3mm solid #303334;font-family:BookSans,sans-serif;font-size:10pt;font-weight:700;color:#1c1e1f;letter-spacing:-.01em}
.lesson-main .review-head span{display:inline;padding:0;border-radius:0;background:none;color:inherit;font:inherit}
.lesson-main .review-head::after{content:none;display:none}
.review-item{margin:0 0 5.5mm;padding:0 0 4mm;border-bottom:.18mm solid #e6e8e6}
.review-item:last-child{border-bottom:0}
.review .q{padding-bottom:0;color:#111}
.review table{border-collapse:collapse!important;border-radius:0!important;border:0!important;overflow:visible!important;margin:0 auto!important}
.review th,.review td{background:none!important;color:#111!important;border:.25mm solid #111!important}
.review aside{margin:2mm 0 0!important;padding:0!important;border:0!important;background:none!important;font-size:7.5pt;color:#666}
.answer-key{position:absolute;right:22mm;bottom:15.5mm;display:flex;align-items:center;gap:2.4mm;padding:.8mm 2mm;border:.18mm solid #dfe2df;border-radius:0;background:#fff;transform:rotate(180deg);font:7.3pt/1.4 BookSans,sans-serif;color:#6e7271;white-space:nowrap}
.answer-key b{font-weight:700;color:#303334}

.references{border-top:.2mm solid #dfe2df;margin-top:8mm;padding-top:3mm;color:#6e7271;font-size:7.8pt}
.references h3{font-size:8pt;font-weight:700;color:#303334;margin:0 0 1.8mm}
.colophon h2{font-size:11pt;font-weight:700;color:#1c1e1f;border-bottom:.25mm solid #303334;padding-bottom:2mm;margin:0 0 4mm}
.colophon p{font-size:8.4pt;color:#5a5e5e;line-height:1.75}

/* Figures shipped as SVG files: centred on a white plate, title as the caption. */
.book-figure{margin:6mm 0;text-align:center;break-inside:avoid}
.book-figure>svg{display:block;width:100%;max-width:150mm;height:auto;max-height:150mm;margin:0 auto}
.book-figure figcaption{margin-top:2.4mm;font-size:7.8pt;color:#6e7271}
.book-figure figcaption b{font-weight:600;color:#303334}
`;
