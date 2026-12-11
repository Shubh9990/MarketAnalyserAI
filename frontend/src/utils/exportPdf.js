// Turns an AI answer (markdown) into a nicely formatted, downloadable PDF report.
// pdfmake + fonts are loaded only when the user clicks "Download PDF",
// so they don't slow down the first page load.
import { marked } from 'marked'

const BRAND = 'MarketAnalyserAI'
const GREEN = '#16a34a'
const DARK = '#0f172a'
const MUTED = '#64748b'
const BORDER = '#e2e8f0'
const PAGE_W = 595.28 // A4 in points
const MARGIN_X = 48
const CONTENT_W = PAGE_W - MARGIN_X * 2

// ---------- text clean-up ----------
// The bundled Roboto font has no emoji / arrow glyphs, so map or drop them
// instead of printing empty boxes.
const CHAR_MAP = {
  '→': '->', '←': '<-', '↔': '<->', '⇒': '=>', '↑': '(up)', '↓': '(down)',
  '▲': '(up)', '▼': '(down)', '📈': '', '📉': '', '✅': '√', '✔': '√', '✓': '√',
  '❌': '×', '✗': '×', '✘': '×', '⚠': '!', '•': '•',
}
const clean = (s = '') =>
  s
    .replace(/[→←↔⇒↑↓▲▼✅✔✓❌✗✘⚠]|📈|📉/gu, (c) => CHAR_MAP[c] ?? '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')

// ---------- inline markdown (bold, italic, links, code) ----------
function inline(tokens = [], style = {}) {
  const out = []
  for (const t of tokens) {
    switch (t.type) {
      case 'strong':
        out.push(...inline(t.tokens, { ...style, bold: true }))
        break
      case 'em':
        out.push(...inline(t.tokens, { ...style, italics: true }))
        break
      case 'del':
        out.push(...inline(t.tokens, { ...style, decoration: 'lineThrough' }))
        break
      case 'codespan':
        out.push({ text: clean(t.text), ...style, background: '#f1f5f9', color: '#0f766e' })
        break
      case 'link':
        out.push(...inline(t.tokens, { ...style, link: t.href, color: GREEN, decoration: 'underline' }))
        break
      case 'br':
        out.push({ text: '\n', ...style })
        break
      case 'image':
        out.push({ text: clean(t.text || ''), ...style, italics: true })
        break
      case 'html':
        // drop raw tags like <br> / <sup>, keep any text between them
        out.push({ text: clean(t.text.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')), ...style })
        break
      default:
        if (t.tokens?.length) out.push(...inline(t.tokens, style))
        else out.push({ text: clean(t.text ?? t.raw ?? ''), ...style })
    }
  }
  return out
}

const plain = (tokens = []) => inline(tokens).map((p) => p.text).join('')

// ---------- tables ----------
function table(t) {
  const cols = t.header.length
  const fontSize = cols <= 4 ? 9.5 : cols <= 6 ? 8.5 : 7.5

  // Give wider columns to longer content, but keep every column readable.
  const lens = t.header.map((h, i) =>
    Math.max(plain(h.tokens).length, ...t.rows.map((r) => plain(r[i]?.tokens).length), 3),
  )
  const weights = lens.map((l) => Math.sqrt(Math.min(l, 60)))
  const total = weights.reduce((a, b) => a + b, 0)
  const minW = Math.min(45, CONTENT_W / cols)
  let widths = weights.map((w) => Math.max(minW, (w / total) * CONTENT_W))
  const scale = CONTENT_W / widths.reduce((a, b) => a + b, 0)
  widths = widths.map((w) => w * scale - 8.5) // minus cell padding + border

  const align = (i) => t.align?.[i] || 'left'
  const body = [
    t.header.map((h, i) => ({
      text: inline(h.tokens), bold: true, color: '#ffffff', fillColor: GREEN, alignment: align(i),
    })),
    ...t.rows.map((row, r) =>
      t.header.map((_, i) => ({
        text: inline(row[i]?.tokens || []),
        alignment: align(i),
        fillColor: r % 2 ? '#f8fafc' : null,
      })),
    ),
  ]

  return {
    table: { headerRows: 1, widths, body, dontBreakRows: true },
    layout: {
      hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0.8 : 0.5),
      vLineWidth: () => 0,
      hLineColor: () => BORDER,
      paddingLeft: () => 4,
      paddingRight: () => 4,
      paddingTop: () => 4,
      paddingBottom: () => 4,
    },
    fontSize,
    margin: [0, 4, 0, 12],
  }
}

// ---------- block markdown ----------
const HEADING = {
  1: { fontSize: 17, margin: [0, 14, 0, 6] },
  2: { fontSize: 14, margin: [0, 14, 0, 5] },
  3: { fontSize: 12, margin: [0, 10, 0, 4] },
  4: { fontSize: 11, margin: [0, 8, 0, 3] },
}

function blocks(tokens = []) {
  const out = []
  for (const t of tokens) {
    switch (t.type) {
      case 'heading': {
        const h = HEADING[Math.min(t.depth, 4)]
        out.push({
          text: inline(t.tokens), bold: true, color: t.depth <= 2 ? DARK : '#1e293b', ...h,
          headlineLevel: t.depth, // used to avoid a heading alone at the bottom of a page
        })
        if (t.depth <= 2) {
          out.push({
            canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.6, lineColor: BORDER }],
            margin: [0, 0, 0, 6],
          })
        }
        break
      }
      case 'paragraph':
        out.push({ text: inline(t.tokens), margin: [0, 0, 0, 8] })
        break
      case 'text': // loose text inside list items
        out.push({ text: inline(t.tokens || [{ type: 'text', text: t.text }]) })
        break
      case 'list': {
        const items = t.items.map((item) => {
          const content = blocks(item.tokens)
          if (item.task) {
            const box = item.checked ? '[√] ' : '[  ] '
            if (content[0]?.text) content[0] = { ...content[0], text: [box, ...[].concat(content[0].text)] }
          }
          return content.length === 1 ? content[0] : { stack: content }
        })
        out.push(
          t.ordered
            ? { ol: items, start: Number(t.start) || 1, margin: [6, 0, 0, 8] }
            : { ul: items, margin: [6, 0, 0, 8], markerColor: GREEN },
        )
        break
      }
      case 'table':
        out.push(table(t))
        break
      case 'blockquote':
        out.push({
          table: { widths: ['*'], body: [[{ stack: blocks(t.tokens), color: '#334155', italics: true }]] },
          layout: {
            vLineWidth: (i) => (i === 0 ? 3 : 0), hLineWidth: () => 0,
            vLineColor: () => GREEN, paddingLeft: () => 10, paddingTop: () => 4, paddingBottom: () => 0,
          },
          fillColor: '#f0fdf4',
          margin: [0, 2, 0, 10],
        })
        break
      case 'code':
        out.push({
          table: { widths: ['*'], body: [[{ text: clean(t.text), fontSize: 8.5, preserveLeadingSpaces: true }]] },
          layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 8, paddingTop: () => 6, paddingBottom: () => 6 },
          fillColor: '#f1f5f9',
          margin: [0, 2, 0, 10],
        })
        break
      case 'hr':
        out.push({
          canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.6, lineColor: BORDER }],
          margin: [0, 6, 0, 10],
        })
        break
      case 'html': {
        const txt = clean(t.text.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).trim()
        if (txt) out.push({ text: txt, margin: [0, 0, 0, 8] })
        break
      }
      default:
        break // 'space' etc.
    }
  }
  return out
}

// ---------- helpers ----------
async function loadPdfMake() {
  const [pdfMakeMod, fontsMod] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts'),
  ])
  const pdfMake = pdfMakeMod.default || pdfMakeMod
  const f = fontsMod.default || fontsMod
  pdfMake.vfs = f.pdfMake?.vfs || f.vfs || f
  return pdfMake
}

async function loadLogo() {
  try {
    const blob = await (await fetch('/icon.png')).blob()
    return await new Promise((resolve) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result)
      r.onerror = () => resolve(null)
      r.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'report'

const toolLabel = (name) => name.replace(/^get_/, '').replace(/_/g, ' ')

/** Build the pdfmake document definition (exported so it can be tested on its own). */
export function buildDocDefinition({ content, question = '', tools = [], incomplete = false, logo = null, date = new Date() }) {
  const tokens = marked.lexer(content || '', { gfm: true })

  // Use the AI's first heading as the report title, if it wrote one.
  const firstHeading = tokens.find((t) => t.type === 'heading')
  const title = firstHeading ? plain(firstHeading.tokens).trim() : 'Market Analysis Report'
  const body = firstHeading && firstHeading.depth === 1 ? tokens.filter((t) => t !== firstHeading) : tokens

  const generated = date.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })
  const sources = [...new Set(tools)].map(toolLabel)
  const q = clean(question.trim())
  const shortQ = q.length > 600 ? `${q.slice(0, 600)}…` : q

  const cover = [
    {
      columns: [
        logo ? { image: logo, width: 34, height: 34 } : { text: '' , width: 0 },
        {
          stack: [
            { text: BRAND, bold: true, fontSize: 13, color: DARK },
            { text: 'AI Market Analysis Report', fontSize: 9, color: MUTED },
          ],
          margin: [logo ? 10 : 0, 3, 0, 0],
        },
        { text: generated, fontSize: 9, color: MUTED, alignment: 'right', margin: [0, 8, 0, 0] },
      ],
    },
    { canvas: [{ type: 'rect', x: 0, y: 0, w: CONTENT_W, h: 3, color: GREEN }], margin: [0, 12, 0, 16] },
    { text: clean(title), fontSize: 22, bold: true, color: DARK, margin: [0, 0, 0, 10] },
  ]

  if (shortQ) {
    cover.push({
      table: {
        widths: ['*'],
        body: [[{
          stack: [
            { text: 'YOUR REQUEST', fontSize: 7.5, bold: true, color: GREEN, characterSpacing: 1, margin: [0, 0, 0, 3] },
            { text: shortQ, fontSize: 9.5, color: '#334155' },
          ],
        }]],
      },
      layout: {
        hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3 : 0), vLineColor: () => GREEN,
        paddingLeft: () => 10, paddingRight: () => 10, paddingTop: () => 8, paddingBottom: () => 8,
      },
      fillColor: '#f0fdf4',
      margin: [0, 0, 0, 10],
    })
  }

  if (sources.length) {
    cover.push({
      text: [{ text: 'Data used: ', bold: true, color: DARK }, sources.join(', ')],
      fontSize: 8.5, color: MUTED, margin: [0, 0, 0, 6],
    })
  }

  if (incomplete) {
    cover.push({
      text: 'Note: this answer was stopped before it finished, so the report may be incomplete.',
      fontSize: 9, italics: true, color: '#b45309', margin: [0, 0, 0, 6],
    })
  }

  cover.push({ text: '', margin: [0, 0, 0, 6] })

  return {
    pageSize: 'A4',
    pageMargins: [MARGIN_X, 56, MARGIN_X, 56],
    info: { title: clean(title), author: BRAND, subject: 'AI Market Analysis Report', creator: BRAND },
    defaultStyle: { font: 'Roboto', fontSize: 10.5, lineHeight: 1.3, color: '#1f2937' },
    header: (page) =>
      page === 1
        ? null
        : {
            columns: [
              { text: BRAND, bold: true, color: GREEN, fontSize: 8.5 },
              { text: clean(title), alignment: 'right', color: MUTED, fontSize: 8.5 },
            ],
            margin: [MARGIN_X, 24, MARGIN_X, 0],
          },
    footer: (page, pages) => ({
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.5, lineColor: BORDER }] },
        {
          columns: [
            { text: 'AI-generated for information only. Not investment advice. Please verify before investing.', fontSize: 7.5, color: MUTED },
            { text: `Page ${page} of ${pages}`, alignment: 'right', fontSize: 7.5, color: MUTED, width: 70 },
          ],
          margin: [0, 6, 0, 0],
        },
      ],
      margin: [MARGIN_X, 16, MARGIN_X, 0],
    }),
    // keep a heading together with the content that follows it
    pageBreakBefore: (node) =>
      !!node.headlineLevel && node.startPosition.top > 841.89 - 56 - 90,
    content: [...cover, ...blocks(body)],
  }
}

/** Generate and download the PDF in the browser. */
export async function downloadReportPdf({ content, question, tools, incomplete }) {
  const [pdfMake, logo] = await Promise.all([loadPdfMake(), loadLogo()])
  const doc = buildDocDefinition({ content, question, tools, incomplete, logo })
  const date = new Date().toISOString().slice(0, 10)
  pdfMake.createPdf(doc).download(`${BRAND}-${slug(doc.info.title)}-${date}.pdf`)
}
