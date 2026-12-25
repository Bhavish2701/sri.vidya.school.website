function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function generateCsv(columns, rows) {
  const header = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key])).join(',')
  );
  return [header, ...lines].join('\r\n');
}

function escapeXml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function generateExcelXml(sheetTitle, columns, rows) {
  const cleanTitle = escapeXml(String(sheetTitle || 'Report').slice(0, 31));
  const headerCells = columns
    .map(
      (c) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(c.label)}</Data></Cell>`
    )
    .join('');

  const dataRows = rows
    .map((row) => {
      const cells = columns
        .map((c) => {
          const raw = row[c.key];
          const isNumeric = typeof raw === 'number' && Number.isFinite(raw);
          const type = isNumeric ? 'Number' : 'String';
          return `<Cell><Data ss:Type="${type}">${escapeXml(raw ?? '')}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('\n      ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1"/>
      <Interior ss:Color="#EEF2FF" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="${cleanTitle}">
    <Table>
      <Row>${headerCells}</Row>
      ${dataRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

function sanitizePdfText(str) {
  return String(str || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatLineForPdf(columns, row) {
  const parts = columns.slice(0, 6).map((c) => {
    const val = row[c.key] === null || row[c.key] === undefined ? '-' : String(row[c.key]);
    return val.slice(0, 18);
  });
  return parts.join(' | ').slice(0, 102);
}

function generateSimplePdf(title, subtitle, columns, rows) {
  const headerLine = columns
    .slice(0, 6)
    .map((c) => String(c.label).slice(0, 18))
    .join(' | ')
    .slice(0, 102);

  const lines = [
    sanitizePdfText(title),
    sanitizePdfText(subtitle),
    '----------------------------------------------------------------------------------------------------',
    sanitizePdfText(headerLine),
    '----------------------------------------------------------------------------------------------------',
    ...rows.slice(0, 200).map((r) => sanitizePdfText(formatLineForPdf(columns, r))),
  ];

  const linesPerPage = 42;
  const pagesContent = [];
  for (let i = 0; i < lines.length; i += linesPerPage) {
    const chunk = lines.slice(i, i + linesPerPage);
    let stream = 'BT\n/F1 9 Tf\n36 756 Td\n14 TL\n';
    chunk.forEach((line, idx) => {
      if (idx === 0) {
        stream += `(${line}) Tj\n`;
      } else {
        stream += `T* (${line}) Tj\n`;
      }
    });
    stream += 'ET\n';
    pagesContent.push(stream);
  }
  if (pagesContent.length === 0) {
    pagesContent.push('BT\n/F1 10 Tf\n36 756 Td\n(No records found) Tj\nET\n');
  }

  // Build PDF objects deterministically
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  const pageIds = [];
  pagesContent.forEach((stream) => {
    const contentId = addObj(`<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}endstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, idx) => {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

module.exports = {
  generateCsv,
  generateExcelXml,
  generateSimplePdf,
};
