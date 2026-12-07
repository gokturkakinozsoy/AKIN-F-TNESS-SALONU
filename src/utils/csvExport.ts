/**
 * Excel / Google Sheets formül enjeksiyonunu (CSV Injection) önlemek için
 * =, +, -, @, sekme veya satır başı ile başlayan metinlerin başına tek tırnak ekler.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const trimmedLeading = raw.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmedLeading)
    ? `'${trimmedLeading}`
    : trimmedLeading;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const headerLine = headers.map(sanitizeCsvCell).join(';');
  const bodyLines = rows.map((row) => row.map(sanitizeCsvCell).join(';'));
  // Türkçe karakterlerin Excel'de sorunsuz açılması için UTF-8 BOM + noktalı virgül ayracı
  const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
