import { describe, expect, it } from "vitest";
import {
  ATTENDANCE_CORRECTIONS_TAB,
  isAttendanceCorrectionsTab,
  normalizeAppRoute,
  normalizeAttendanceCorrectionsTab,
} from "./route-compat";

describe("application route compatibility", () => {
  it("normalizes the old Rapor paths while preserving search and hash", () => {
    expect(
      normalizeAppRoute(
        "/dashboard/teacher/rapor/kelas?class_id=synthetic#dates",
      ),
    ).toBe("/dashboard/teacher/reports/class?class_id=synthetic#dates");
    expect(normalizeAppRoute("/dashboard/teacher/rapor/mapel")).toBe(
      "/dashboard/teacher/reports",
    );
    expect(normalizeAppRoute("/dashboard/teacher/rapor?year=2026")).toBe(
      "/dashboard/teacher/reports?year=2026",
    );
  });

  it("does not normalize a path that only starts with an old segment", () => {
    expect(normalizeAppRoute("/dashboard/teacher/raporan/other")).toBe(
      "/dashboard/teacher/raporan/other",
    );
  });

  it("accepts the legacy correction tab and returns its English value", () => {
    expect(isAttendanceCorrectionsTab("koreksi-absensi")).toBe(true);
    expect(isAttendanceCorrectionsTab(ATTENDANCE_CORRECTIONS_TAB)).toBe(true);
    expect(normalizeAttendanceCorrectionsTab("koreksi-absensi")).toBe(
      ATTENDANCE_CORRECTIONS_TAB,
    );
    expect(normalizeAttendanceCorrectionsTab("leave")).toBe("leave");
  });
});
