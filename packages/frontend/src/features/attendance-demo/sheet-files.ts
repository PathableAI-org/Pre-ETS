import type { Sheet } from "read-excel-file/browser"

import { onsiteTemplate, template } from "./sheet-roster.ts"

export type Format = "csv" | "xlsx"

type Table = readonly (readonly string[])[]

export async function downloadTemplate(format: Format, onsite = false): Promise<void> {
  const data = onsite ? onsiteTemplate : template
  const file = format === "xlsx" ? await workbook(data) : csvTemplate(data)
  const link = document.createElement("a")
  link.href = URL.createObjectURL(file)
  link.download = `CVR-${onsite ? "onsite" : "fictional"}-roster.${format}`
  link.click()
  window.setTimeout(() => {
    URL.revokeObjectURL(link.href)
  }, 1000)
}

export async function readRoster(file: File): Promise<Sheet[]> {
  if (!file.size) throw new Error("This file is empty. Choose a roster with at least one participant.")
  if (file.size > 1024 * 1024) throw new Error("Choose a file no larger than 1 MB.")
  const name = file.name.toLowerCase()
  const reader = Object.entries({ ".csv": readCsv, ".xlsx": readExcel }).find(([extension]) => name.endsWith(extension))
  if (reader) return reader[1](file)
  throw new Error("Choose an Excel .xlsx or UTF-8 .csv file.")
}

function csvTemplate(data: Table): Blob {
  const lines = data.map((row) => row.map((value) => `"${value.replaceAll("\"", "\"\"")}"`).join(","))
  return new Blob(["\uFEFF", lines.join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" })
}

async function readCsv(file: File): Promise<Sheet[]> {
  const { parse } = await import("csv-parse/browser/esm/sync")
  try {
    const csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer())
    const data = parse(csv, {
      bom: true,
      max_record_size: 4096,
      record_delimiter: ["\r\n", "\n", "\r"],
      relax_column_count: true,
      trim: true
    })
    return [{ data, sheet: "CSV" }]
  } catch (error) {
    const row = error instanceof Error && "lines" in error ? ` near line ${String(error.lines)}` : ""
    throw new Error(`Cannot read CSV${row}. Check quotes and save as comma-separated UTF-8.`, { cause: error })
  }
}

async function readExcel(file: File): Promise<Sheet[]> {
  const { default: readWorkbook } = await import("read-excel-file/browser")
  try {
    const sheets = await readWorkbook(file)
    if (sheets.length) return sheets
  } catch (error) {
    throw new Error("Can't read this workbook. Save an unprotected .xlsx copy or choose a CSV file.", { cause: error })
  }
  throw new Error("No worksheets found. Choose another workbook.")
}

async function workbook(data: Table): Promise<Blob> {
  const { default: write } = await import("write-excel-file/browser")
  const rows = data.map((row, index) =>
    row.map((value) => index === 0 ? { fontWeight: "bold" as const, value } : value)
  )
  const widths = [18, 24, 19, 20, 17, 14, 26, 17, 14].slice(0, data[0]?.length)
  return write(rows, { columns: widths.map((width) => ({ width })), sheet: "Attendance" })
    .toBlob()
}
