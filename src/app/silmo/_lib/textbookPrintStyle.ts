export const textbookPrintCSS = `
@font-face{font-family:BookSerif;src:url('/silmo/fonts/NanumMyeongjo-Regular.ttf') format('truetype');font-weight:400;font-display:block}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;text-size-adjust:100%;background:#f4f3f6;color:#232129;font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}body{margin:0;font-size:10.5pt;line-height:1.8}nav{position:sticky;top:0;z-index:2;padding:16px 24px;background:#fff;border-bottom:1px solid #e6e3ec;display:flex;gap:20px;justify-content:space-between;align-items:center}button{background:#efedf5;border:0;border-radius:24px;padding:12px 24px;color:#3a3160;cursor:pointer;font:inherit}button:disabled{color:#8a8496}main{max-width:min(210mm,100%);margin:32px auto;background:white;padding:20mm 22mm}h1,h2,h3,h4{line-height:1.45;break-after:avoid;page-break-after:avoid}h1{font-size:25pt;font-weight:600;margin:0}h2{font-size:16pt;margin:28px 0 12px;color:#4f4380}h3{font-size:12pt;margin:22px 0 10px}h4{font-size:10pt;color:#4f4380;margin:0 0 8px}p{margin:0 0 12px;orphans:3;widows:3}a{color:inherit;text-decoration:none;overflow-wrap:anywhere}ol,ul{padding-left:22px}li{padding-left:4px;margin:5px 0}.cover{break-after:page;margin:-20mm -22mm 0;height:297mm;display:flex;align-items:center;justify-content:center}.cover img{width:100%;height:100%;object-fit:contain}.contents,.lesson,.colophon{break-before:page}.contents .brand{color:#4f4380;border-top:2px solid #4f4380;padding-top:16px}.contents h1{margin-top:48px}.edition,.notice,.caption,figcaption,.references{font-size:9pt;color:#5d5868}.notice{margin:24px 0 40px;max-width:430px}.contents h2{border-bottom:2px solid #4f4380;padding-bottom:12px}.contents ol{list-style:none;padding:0}.contents li{border-bottom:1px solid #e6e3ec;padding:10px 0}.contents a{display:flex;gap:22px}.contents b,.contents a span{color:#4f4380;font-variant-numeric:tabular-nums}.running{border-top:2px solid #4f4380;border-bottom:1px solid #bdb6d6;display:flex;justify-content:space-between;gap:24px;font-size:9pt;padding:8px 0;margin-bottom:32px;color:#5d5868}.lesson-title{display:flex;gap:24px;align-items:baseline;border-bottom:1px solid #bdb6d6;padding-bottom:24px;margin-bottom:28px}.lesson-title>b{color:#4f4380;font-size:36pt;font-weight:600;line-height:1}.lesson-title p{font-size:11pt;color:#8a8496;margin:8px 0 0}.block{margin:14px 0;min-width:0}.block>h2{border-bottom:1px solid #e6e3ec;padding-bottom:8px}aside{border-left:2px solid #bdb6d6;padding:12px 18px;margin:24px 0;background:#f8f7fa}aside.objectives{background:white}aside p:last-child{margin-bottom:0}table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9.5pt;line-height:1.65;border-top:2px solid #4f4380;border-bottom:1px solid #bdb6d6;margin:16px 0}th{text-align:left;background:#f1eff6;font-weight:600}th,td{padding:9px 10px;border-bottom:1px solid #e6e3ec;overflow-wrap:anywhere;vertical-align:top}td p{margin:0}thead{display:table-header-group}tr{break-inside:avoid}figure{margin:24px 0;break-inside:avoid;max-width:100%}figure>svg{display:block;width:100%;height:auto;max-height:220mm}figure>img{display:block;max-width:100%;max-height:220mm;height:auto;margin:auto;object-fit:contain}figcaption{margin-top:10px}.formula{text-align:center;margin:24px 0;overflow-wrap:anywhere}.katex-display{margin:16px 0;white-space:normal}.katex{font-size:1.1em}dl{margin:12px 0}dl>div{margin:10px 0}dt{font-size:9pt;color:#5d5868}dd{margin:3px 0 0 14px}.references{border-top:1px solid #bdb6d6;margin-top:32px;padding-top:12px}.references li{overflow-wrap:anywhere}.colophon{padding-top:32px}.block img{max-width:100%}sup,sub{font-size:.72em}
@page{size:A4;margin:20mm 22mm 20mm;@bottom-left{content:none;font-family:sans-serif;font-size:8pt;color:#5d5868;border-top:1px solid #bdb6d6;padding-top:3mm}@bottom-right{content:counter(page);font-size:9pt;color:#4f4380;border-top:1px solid #bdb6d6;padding-top:3mm}}

@media print{html,body{background:white}nav{display:none}main{padding:0;margin:0;max-width:none}.cover{margin:0}.lesson-title{padding-bottom:18px;margin-bottom:20px}a{color:inherit}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
@media screen and (max-width:700px){main{padding:24px;margin:16px 0}.cover{margin:-24px -24px 0;height:auto}.cover img{width:100%;height:auto}.lesson-title{gap:14px}.lesson-title h1{font-size:21pt}nav{font-size:13px}}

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
@media screen and (max-width:700px){main{padding:24px 20px}.lesson-title h1{font-size:18pt}}

/* Main text and a smaller study margin follow the same flow across printed pages. */
.contents-columns{column-count:2;column-gap:10mm}.contents-columns h3{break-after:avoid}.contents-columns li{break-inside:avoid}.contents a{gap:10px}.contents li{font-size:9pt;line-height:1.6}
.lesson-columns{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);column-gap:7mm;align-items:start}.lesson-main,.lesson-margin{min-width:0}.lesson-margin{font-size:8.5pt;line-height:1.75;border-left:1px solid #ddd;padding-left:4mm}.lesson-margin h2{font-size:10pt;margin:24px 0 10px}.lesson-margin h4{font-size:9pt}.lesson-margin aside{margin:0 0 24px;padding:0 0 16px;border-top:0}.lesson-margin ol{padding-left:17px}.lesson-margin li{margin:7px 0}.lesson-margin p{margin-bottom:7px}.lesson-main table{font-size:8.5pt}.lesson-main th,.lesson-main td{padding:6px}.lesson-main .formula{font-size:9pt}.lesson-main .katex-display{overflow-wrap:anywhere}.lesson{margin-top:48px;padding-top:24px;border-top:1px solid #ddd}.lesson-main .block:has(>h2):not(:first-child){break-after:avoid}.lesson-main .block:has(>h1){break-before:page}
.cover{margin:-18mm -22mm 0;height:auto;aspect-ratio:210/297;break-after:page}.cover img{display:block;width:100%;height:100%;object-fit:contain}.cover>svg{display:block;width:100%;height:100%}.lesson-title{break-inside:avoid}
@media print{.cover{margin:0;width:210mm;height:297mm;aspect-ratio:auto}.lesson{break-before:page;margin:0;padding:0;border:0}.lesson-columns{display:grid}.lesson-margin{font-size:8.5pt}.contents-columns{column-count:2}}
@page:first{margin:0;@bottom-left{content:none;border:0}@bottom-right{content:none;border:0}}
@media screen and (max-width:700px){main{padding:24px 14px}.cover{margin:-24px -14px 0}.lesson-columns{column-gap:14px}.lesson-margin{padding-left:10px}.lesson-main{font-size:10.5pt}.lesson-margin{font-size:8.5pt}.contents-columns{column-gap:18px}}
/* Keep long drug names, units and inline calculations inside their text column.
   This applies to preview and print without clipping or reducing body type. */
main{overflow-wrap:anywhere}
.contents a>span{flex:0 0 2ch;white-space:nowrap}
.lesson-title>div,.running>span,dl>div>*,.contents a>*{min-width:0}
dl>div{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}

/* Workbook pages (실모 colours): a band opener on a lesson's first page, numbered section
   heads with a rule, highlighter tags, soft rounded boxes and tables, and a MEMO rail beside the
   text. Gothic type throughout, as in a printed study book. */
@font-face{font-family:BookSans;src:url('/silmo/fonts/NanumGothic-Regular.ttf') format('truetype');font-weight:400;font-display:block}
@font-face{font-family:BookSans;src:url('/silmo/fonts/NanumGothic-Bold.ttf') format('truetype');font-weight:700;font-display:block}
@font-face{font-family:BookSans;src:url('/silmo/fonts/NanumGothic-ExtraBold.ttf') format('truetype');font-weight:800;font-display:block}
body{font-family:BookSans,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:9.8pt;line-height:1.82;color:#2b2833;letter-spacing:-.01em}
h1,h2,h3,h4,.running,.brand,.edition,figcaption,.caption,.references,.lesson-title p,th{font-family:BookSans,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}
p{margin:0 0 2.6mm}

.running{display:flex;justify-content:space-between;gap:8mm;border:0;border-bottom:.3mm solid #e3e0ec;padding:0 0 2.2mm;margin:0 0 6mm;font-size:7.5pt;color:#857f92;letter-spacing:.02em}
.running>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.lesson-title{display:block;border:0;padding:0;margin:0 0 8mm}
.lesson-title .kicker{margin:0 0 2.4mm 1mm;font-size:7.5pt;color:#857f92;letter-spacing:.03em}
.lesson-title .band{display:flex;align-items:center;gap:4.5mm;min-height:17mm;padding:3mm 6mm 3mm 3.5mm;background:#ece9f4;border-radius:5mm 5mm 0 0;border-bottom:.9mm solid #5d5785}
.lesson-title .band>b{display:flex;align-items:center;justify-content:center;flex:none;width:12mm;height:12mm;border-radius:50%;background:#fff;border:.35mm solid #bdb6d6;color:#5d5785;font:800 12pt/1 BookSans,sans-serif;letter-spacing:-.02em}
.lesson-title h1{margin:0;font:800 16pt/1.35 BookSans,'Apple SD Gothic Neo',sans-serif;color:#2e2647;letter-spacing:-.03em}
.lesson-title .en{margin:2.4mm 0 0 1mm;font-size:8.5pt;color:#857f92}

.lesson-main h2{display:flex;align-items:center;gap:2.6mm;margin:7mm 0 3.5mm;padding:0 0 2mm;border:0;border-bottom:.35mm solid #5d5785;font-size:12pt;font-weight:800;line-height:1.4;color:#2e2647;letter-spacing:-.02em}
.lesson-main .block>h2{border-bottom:.35mm solid #5d5785;padding:0 0 2mm}
.lesson-main h2 .no{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:7.5mm;height:6mm;padding:0 1.2mm;border-radius:1.2mm;background:#5d5785;color:#fff;font-size:9pt;font-weight:800;letter-spacing:0}
.lesson-main .block h3{display:table;margin:5mm 0 2.4mm;padding:.5mm 2.6mm;border-radius:1.2mm;background:#fff2b8;color:#3a3420;font-size:10pt;font-weight:800;line-height:1.5}

aside.objectives{position:relative;margin:3mm 0 6mm;padding:6mm 5mm 3mm;border:.3mm solid #d6d1e6;border-radius:3mm;background:#fff}
aside.objectives h4{position:absolute;top:-2.7mm;left:4mm;margin:0;padding:.5mm 2.6mm;border-radius:1.2mm;background:#2e2647;color:#fff;font-size:8pt;font-weight:700;line-height:1.4}
aside.objectives ol{margin:0;padding-left:5mm}
.lesson-main aside:not(.objectives){margin:5mm 0;padding:4mm 5mm 3mm;border:0;border-radius:3mm;background:#f6f5f9}
.lesson-main aside:not(.objectives) h4{display:table;margin:0 0 2mm;padding:.3mm 2.2mm;border-radius:1mm;background:#fff;border:.3mm solid #bdb6d6;color:#5d5785;font-size:8pt;font-weight:700}

table{border-collapse:separate;border-spacing:0;border:.3mm solid #d6d1e6;border-radius:2.4mm;overflow:hidden;font-size:8.6pt;line-height:1.6;margin:4mm 0}
th{background:#ece9f4;color:#2e2647;font-weight:700;text-align:center;vertical-align:middle}
th,td{padding:1.8mm 2.4mm;border:0;border-bottom:.25mm solid #e6e3ee;border-right:.25mm solid #e6e3ee}
th:last-child,td:last-child{border-right:0}tbody tr:last-child td{border-bottom:0}thead th{border-bottom:.3mm solid #d6d1e6}
th,td,h1,h2,h3,h4,.running,.book-page-number{word-break:keep-all}
.lesson-main table{font-size:8.4pt}.lesson-main th,.lesson-main td{padding:1.6mm 2.2mm}
figure{margin:5mm 0}figcaption{font-size:7.8pt;color:#857f92;text-align:center}
dl>div{gap:4mm}dt{color:#5d5785;font-weight:700;font-size:8.6pt}

.lesson-margin{position:relative;align-self:start;border:0;border-radius:5mm;background:#f4f3f7;padding:11mm 4mm 5mm;font-size:8.2pt;line-height:1.7;color:#3d3a46}
.lesson-margin::before{content:'MEMO';position:absolute;top:4mm;left:0;right:0;text-align:center;font:800 7.5pt/1 BookSans,sans-serif;letter-spacing:.24em;color:#857f92}
.lesson-margin aside{margin:0 0 5mm;padding:0;border:0;background:none}
.lesson-margin h2,.lesson-margin h4{display:table;margin:0 auto 2.6mm;padding:.5mm 2.6mm;border:0;border-radius:1.2mm;background:#5d5785;color:#fff;font-size:7.5pt;font-weight:700;line-height:1.4}
.lesson-margin ol{padding-left:4mm}.lesson-margin li{margin:1.6mm 0}

.contents .brand{border-top:.9mm solid #5d5785;color:#5d5785;font-weight:800;letter-spacing:.04em}
.contents h1{font-weight:800;color:#2e2647;letter-spacing:-.03em}
.contents h2{border-bottom:.35mm solid #5d5785;color:#2e2647}
.contents h3{color:#2e2647;font-weight:800}.contents h3 b{display:inline-flex;align-items:center;justify-content:center;min-width:7mm;height:5.6mm;margin-right:1.6mm;border-radius:1.2mm;background:#5d5785;color:#fff;font-size:8pt}
.contents li{border-color:#ebe8f1}.contents a span{color:#5d5785;font-weight:700}

.glossary{margin:2mm 0 4mm}.glossary>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:4mm;margin:0;padding:2.2mm 0;border-bottom:.25mm solid #ebe8f1}
.glossary dt{font-size:9.2pt;font-weight:800;color:#2e2647}.glossary dt small{display:block;margin-top:.4mm;font-size:7.8pt;font-weight:400;color:#857f92}.glossary dd{margin:0}.glossary dd p{margin:0}
@media screen and (max-width:700px){.lesson-margin{padding:10mm 3mm 4mm}.lesson-title h1{font-size:14pt}}

/* Textbook opener, emphasis and review questions (실모 colour). */
.lesson-title{position:relative;margin:-20mm -22mm 10mm;padding:0;border:0;break-inside:avoid}
.lesson-title .band{display:flex;align-items:stretch;gap:6mm;min-height:0;margin:0;padding:13mm 22mm 8mm;background:#3a3160;color:#fff;border:0;border-radius:0 0 16mm 0}
.lesson-title::after{content:'';display:block;height:2.2mm;margin-right:38%;background:#bdb6d6;border-radius:0 0 2.2mm 0}
.lesson-title .no{display:flex;flex-direction:column;justify-content:flex-end;flex:none;padding-right:6mm;border-right:.3mm solid rgb(255 255 255 / .35)}
.lesson-title .no small{font:800 6.5pt/1 BookSans,sans-serif;letter-spacing:.28em;color:#bdb6d6;margin-bottom:2mm}
.lesson-title .no b{font:800 30pt/1 BookSans,sans-serif;letter-spacing:-.02em;color:#fff}
.lesson-title .titles{display:flex;flex-direction:column;justify-content:flex-end;min-width:0}
.lesson-title .kicker{margin:0 0 2.2mm;font-size:7.5pt;color:#d3cde6;letter-spacing:.03em}
.lesson-title h1{margin:0;font:800 18pt/1.3 BookSans,'Apple SD Gothic Neo',sans-serif;color:#fff;letter-spacing:-.03em}
.lesson-title .en{margin:1.8mm 0 0;font-size:8.5pt;color:#d3cde6}

/* Emphasis as a printed textbook marks it: the term in bold where it is introduced, its English
   gloss in a quieter colour, and a soft highlighter under what matters most. */
.lesson-main strong{font-weight:800;color:#2e2647}
.lesson-main .key-term{font-weight:800;color:#2e2647}
.lesson-main .technical-term{color:#5d5785;font-size:.9em}
.lesson-main mark{background:linear-gradient(transparent 56%,#ffeaa3 56%,#ffeaa3 92%,transparent 92%);color:inherit;padding:0 .04em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.lesson-main mark.definition{background:linear-gradient(transparent 56%,#fff1bd 56%,#fff1bd 92%,transparent 92%)}
.reading-point{margin:5mm 0;padding:3.6mm 5mm 1.4mm;border-left:1.2mm solid #5d5785;border-radius:0 3mm 3mm 0;background:#f6f5f9}
.reading-point p:first-child>strong:first-child{display:inline-block;margin-right:1.6mm;padding:.1mm 2.2mm;border-radius:1.2mm;background:#5d5785;color:#fff;font-size:8pt;line-height:1.6}

/* 확인 문제: questions set as on an exam paper, answers upside down at the page foot. */
.review{--u:.74mm;--body-size:4.25;--table-size:3.6;margin-top:9mm;font-family:BookSerif,'Nanum Myeongjo',serif;color:#111}
.lesson-main .review-head{display:flex;align-items:center;gap:3mm;margin:0 0 5mm;padding:0;border:0;font-family:BookSans,sans-serif}
.lesson-main .review-head span{display:inline-block;padding:1.1mm 4mm;border-radius:5mm 5mm 5mm 0;background:#2e2647;color:#fff;font-size:10pt;font-weight:800}
.lesson-main .review-head::after{content:'';flex:1;height:.35mm;background:#2e2647}
.review-item{margin:0 0 6mm;padding:0 0 4mm;border-bottom:.25mm dashed #d6d1e6}
.review-item:last-child{border-bottom:0}
.review .q{padding-bottom:0;color:#111}
.review table{border-collapse:collapse!important;border-radius:0!important;border:0!important;overflow:visible!important;margin:0 auto!important}
.review th,.review td{background:none!important;color:#111!important;border:.25mm solid #111!important}
.review aside{margin:2mm 0 0!important;padding:0!important;background:none!important;font-size:7.5pt;color:#666}
.answer-key{position:absolute;right:22mm;bottom:15.5mm;display:flex;align-items:center;gap:2.6mm;padding:1mm 2.6mm;border:.25mm solid #d6d1e6;border-radius:1.6mm;background:#fff;transform:rotate(180deg);font:7.5pt/1.4 BookSans,sans-serif;color:#5f5a6b;white-space:nowrap}
.answer-key b{font-weight:800;color:#2e2647}

/* Figures shipped as SVG files: centred on a white plate, title as the caption. */
.book-figure{margin:6mm 0;text-align:center;break-inside:avoid}
.book-figure>svg{display:block;width:100%;max-width:150mm;height:auto;max-height:150mm;margin:0 auto}
.book-figure figcaption{margin-top:2.6mm;font-size:8pt;color:#5f5a6b}
.book-figure figcaption b{font-weight:700;color:#2e2647}
`;
