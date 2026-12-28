import PDFDocument from 'pdfkit';

const NAVY = '#0b1a3a', GOLD = '#d9a93a', CORAL = '#ff7a59', INK = '#33415c';

function star(doc, cx, cy, r, color) {
  const w = r * 0.24;
  doc.save().fillColor(color)
    .moveTo(cx, cy - r).lineTo(cx + w, cy - w).lineTo(cx + r, cy).lineTo(cx + w, cy + w)
    .lineTo(cx, cy + r).lineTo(cx - w, cy + w).lineTo(cx - r, cy).lineTo(cx - w, cy - w).closePath().fill().restore();
}

/**
 * Certificado (A4 paisagem). kind: 'month' (constelação N) ou 'final' (formatura de 10 meses).
 * Devolve um Buffer com o PDF.
 */
export function certificatePdf({ kidName, kind, month, daysDone, stars, words, date }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: 'Certificado Lumen Star Kids', Author: 'Escola Lumen' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const W = doc.page.width, H = doc.page.height;

    doc.rect(0, 0, W, H).fill('#fdfbf5');
    doc.lineWidth(10).strokeColor(NAVY).rect(22, 22, W - 44, H - 44).stroke();
    doc.lineWidth(2).strokeColor(GOLD).rect(38, 38, W - 76, H - 76).stroke();
    for (const [x, y] of [[60, 60], [W - 60, 60], [60, H - 60], [W - 60, H - 60]]) star(doc, x, y, 14, GOLD);

    star(doc, W / 2, 98, 30, GOLD);
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(15).text('ESCOLA LUMEN  ·  LUMEN STAR KIDS', 0, 140, { width: W, align: 'center', characterSpacing: 2 });
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(40).text(kind === 'final' ? 'Certificado de Conclusão' : `Certificado da Constelação ${month}`, 0, 170, { width: W, align: 'center' });
    doc.fillColor(INK).font('Helvetica').fontSize(16).text('Certificamos que', 0, 232, { width: W, align: 'center' });
    doc.fillColor(CORAL).font('Helvetica-Bold').fontSize(46).text(kidName, 60, 258, { width: W - 120, align: 'center' });

    const line = kind === 'final'
      ? 'concluiu o programa de inglês Lumen Star Kids de 10 meses (300 dias), completando as 10 constelações com dedicação e alegria.'
      : `completou a Constelação ${month} (mês ${month} de 10) do programa de inglês Lumen Star Kids.`;
    doc.fillColor(INK).font('Helvetica').fontSize(17).text(line, 110, 330, { width: W - 220, align: 'center', lineGap: 4 });

    const stats = `${daysDone} dias de missão concluídos   ·   ${stars} estrelas   ·   ${words} palavras aprendidas`;
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(14).text(stats, 0, 410, { width: W, align: 'center' });

    doc.strokeColor(INK).lineWidth(1).moveTo(W / 2 - 150, H - 120).lineTo(W / 2 + 150, H - 120).stroke();
    doc.fillColor(INK).font('Helvetica').fontSize(12).text('Escola Lumen', 0, H - 112, { width: W, align: 'center' });
    doc.fontSize(11).text(date, 0, H - 94, { width: W, align: 'center' });
    doc.fillColor('#8a93a8').fontSize(8).text('Desenvolvido por Stella Maris Technology', 0, H - 58, { width: W, align: 'center' });
    doc.end();
  });
}
