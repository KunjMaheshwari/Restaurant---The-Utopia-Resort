/**
 * Escapes a CSV cell value and neutralizes spreadsheet formula injection
 * (=, +, -, @, tab, CR) so exported CSVs are safe to open in Excel / Google Sheets.
 */
export const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Serializes rows into RFC-4180 CSV text given column descriptors [{ key, header, format? }].
 */
export const toCsv = (rows, columns) => {
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',');
  const dataLines = (rows || []).map((row) =>
    columns
      .map((col) => {
        const raw = typeof col.format === 'function' ? col.format(row) : row?.[col.key];
        return escapeCsvCell(raw);
      })
      .join(',')
  );
  return [headerLine, ...dataLines].join('\r\n');
};
