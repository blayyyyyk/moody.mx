// Google Sheets reads shared by the server components and the poster site's content loader.
const sheetsId = process.env.NEXT_PUBLIC_SHARED_SHEETS_ID;
const apiKey = process.env.NEXT_PUBLIC_GCP_API_KEY;

export async function getSheetsData(table: string, range: string) {
    if (!sheetsId || !apiKey) return [];
    const endpoint = `https://sheets.googleapis.com/v4/spreadsheets/${sheetsId}/values/${table}!${range}?key=${apiKey}`;
    const response = await fetch(endpoint, { next: { revalidate: 60 } });
    if (!response.ok) return [];
    const data = await response.json();
    return data.values ?? [];
}

export async function getSheetFields(table: string) {
    return getSheetsData(table, "1:1").then((v) => v[0] ?? []);
}

export function reshapeSheet(fieldData: any[][], fields: string[]) {
    return fieldData.map((row: any[]) => Object.fromEntries(row.map((field: any, index: number) => [fields[index], field])));
}
