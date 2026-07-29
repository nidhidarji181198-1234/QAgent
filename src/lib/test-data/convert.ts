interface Column {
  name: string;
  type: string;
}

function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

function csvCell(str: string): string {
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function toCsv(columns: Column[], rows: Record<string, unknown>[]): string {
  // Escape header cells too — an AI-generated column name containing a comma or quote would
  // otherwise give the header row a different field count than the (correctly-escaped) data
  // rows, producing a structurally misaligned CSV.
  const header = columns.map((c) => csvCell(c.name)).join(",");
  const lines = rows.map((row) =>
    columns
      .map((c) => {
        const value = row[c.name];
        const str = value === null || value === undefined ? "" : String(value);
        return csvCell(str);
      })
      .join(","),
  );
  return [header, ...lines].join("\n");
}

export function toSql(tableName: string, columns: Column[], rows: Record<string, unknown>[]): string {
  const cols = columns.map((c) => c.name).join(", ");
  const statements = rows.map((row) => {
    const values = columns.map((c) => sqlLiteral(row[c.name])).join(", ");
    return `INSERT INTO ${tableName} (${cols}) VALUES (${values});`;
  });
  return statements.join("\n");
}

export function toJson(rows: Record<string, unknown>[]): string {
  return JSON.stringify(rows, null, 2);
}

export function sanitizeTableName(name: string): string {
  const cleaned = name.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  return cleaned || "test_data";
}
