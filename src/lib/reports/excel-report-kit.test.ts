import { describe, expect, it, vi } from "vitest";
import { exportStyledExcelReport } from "@/lib/reports/excel-report-kit";

const downloadBlob = vi.hoisted(() => vi.fn());

vi.mock("@/lib/download-file", () => ({ downloadBlob }));

describe("exportStyledExcelReport", () => {
  it("loads the XLSX writer on export and downloads a workbook", async () => {
    await exportStyledExcelReport({
      filename: "synthetic-report",
      title: "Laporan sintetis",
      subtitle: "Fixture lokal",
      metadata: [],
      columns: [{ header: "Nama", value: (row: { name: string }) => row.name }],
      rows: [{ name: "Siswa sintetis" }],
    });

    expect(downloadBlob).toHaveBeenCalledOnce();
    const [blob, filename] = downloadBlob.mock.calls[0] as [Blob, string];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(filename).toBe("synthetic-report.xlsx");
  });
});
