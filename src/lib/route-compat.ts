const legacyStudentRoutePrefix = "/dashboard/siswa";
const canonicalStudentRoutePrefix = "/dashboard/student";

const legacyRoutePrefixes = [
  ["/dashboard/teacher/rapor/kelas", "/dashboard/teacher/reports/class"],
  ["/dashboard/teacher/rapor/mapel", "/dashboard/teacher/reports"],
  ["/dashboard/teacher/rapor", "/dashboard/teacher/reports"],
  [legacyStudentRoutePrefix, canonicalStudentRoutePrefix],
] as const;

export const ATTENDANCE_CORRECTIONS_TAB = "attendance-corrections";
const legacyAttendanceCorrectionsTab = "koreksi-absensi";

export function normalizeAppRoute(value: string) {
  for (const [legacyPrefix, canonicalPrefix] of legacyRoutePrefixes) {
    const nextCharacter = value[legacyPrefix.length];
    if (
      value.startsWith(legacyPrefix) &&
      (nextCharacter === undefined || "/?#".includes(nextCharacter))
    ) {
      return canonicalPrefix + value.slice(legacyPrefix.length);
    }
  }
  return value;
}

export function isAttendanceCorrectionsTab(value: string | null) {
  return (
    value === ATTENDANCE_CORRECTIONS_TAB ||
    value === legacyAttendanceCorrectionsTab
  );
}

export function normalizeAttendanceCorrectionsTab(value: string | null) {
  return isAttendanceCorrectionsTab(value)
    ? ATTENDANCE_CORRECTIONS_TAB
    : value;
}
