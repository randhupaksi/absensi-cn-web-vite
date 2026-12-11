import { expect, test } from "./fixture";
import { raporKelas, sessions, teacherMe } from "./fixtures";

test("a dual-role Walas gets Rapor Kelas and keeps the legacy Mapel recap", async ({
  page,
  signedIn,
  api,
}) => {
  await signedIn(sessions.teacher);
  await page.goto("/dashboard/teacher/rapor");

  await expect(
    page.getByRole("link", { name: "Rapor", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Rekap Mapel", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Rapor Mapel", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Rincian per siswa" })).toBeVisible();
  expect(api.count("GET", "/teacher/rapor/mapel")).toBe(0);
});

test("the retired Rapor Mapel URL routes to Rapor Kelas without reading Mapel data", async ({
  page,
  signedIn,
  api,
}) => {
  await signedIn(sessions.teacher);
  await page.goto("/dashboard/teacher/rapor/mapel");

  await expect(page).toHaveURL(/\/dashboard\/teacher\/rapor\/kelas$/);
  await expect(page.getByRole("heading", { name: "Rincian per siswa" })).toBeVisible();
  expect(api.count("GET", "/teacher/rapor/mapel")).toBe(0);
  expect(api.count("GET", "/teacher/subject/recap")).toBe(0);
});

test("Rapor Kelas correction sends a dated report-only batch with reason", async ({
  page,
  signedIn,
  api,
}) => {
  api.data("POST", "/teacher/rapor/kelas/koreksi", {
    request_id: "00000000-0000-4000-8000-000000000001",
    corrections: [],
  });
  await signedIn(sessions.teacher);
  await page.goto("/dashboard/teacher/rapor/kelas");

  await expect(
    page.getByRole("heading", { name: "Rincian per siswa" }),
  ).toBeVisible();
  await page.getByText("Siswa Sintetis", { exact: true }).click();
  await page.getByRole("button", { name: "Koreksi", exact: true }).click();
  await page.getByRole("checkbox", { name: /Pilih 29 September 2026/ }).check();
  await page
    .getByRole("textbox", { name: /Alasan koreksi/ })
    .fill("Catatan buku absen sintetis");
  await page.getByRole("button", { name: "Simpan 1 koreksi" }).click();

  await expect
    .poll(() => api.count("POST", "/teacher/rapor/kelas/koreksi"))
    .toBe(1);
  const request = JSON.parse(
    api.last("POST", "/teacher/rapor/kelas/koreksi")!.body ?? "{}",
  ) as {
    request_id: string;
    homeroom_assignment_id: string;
    student_id: string;
    semester: number;
    corrections: Array<{
      attendance_date: string;
      status: string;
      reason: string;
    }>;
  };
  expect(request.request_id).toMatch(/^[0-9a-f-]{36}$/i);
  expect(request.homeroom_assignment_id).toBe(
    raporKelas.scopes[0].assignment_id,
  );
  expect(request.student_id).toBe(raporKelas.preview!.students[0].student_id);
  expect(request.semester).toBe(1);
  expect(request.corrections).toEqual([
    {
      attendance_date: "2026-09-29",
      status: "hadir",
      reason: "Catatan buku absen sintetis",
    },
  ]);
  expect(api.count("GET", "/teacher/homeroom/attendance")).toBe(0);
});

test("a teacher with Mapel only cannot open Rapor Kelas or gets a Rapor entry", async ({
  page,
  signedIn,
  api,
}) => {
  api.reads["/teacher/me"] = {
    ...teacherMe,
    is_homeroom_teacher: false,
  };
  api.reads["/teacher/rapor/options"] = {
    homeroom_scopes: [],
    subject_assignments: [
      { assignment_id: "assignment-e2e", start_year: 2026, end_year: 2027 },
    ],
  };
  await signedIn(sessions.teacher);
  await page.goto("/dashboard/teacher/rapor");

  await expect(page).toHaveURL(/\/dashboard\/teacher\/rapor$/);
  await expect(
    page.getByText("Rapor Kelas hanya tersedia untuk Wali Kelas dengan penugasan yang dapat diverifikasi.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Rapor", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Rekap Mapel", exact: true })).toBeVisible();
  expect(api.count("GET", "/teacher/rapor/mapel")).toBe(0);
  expect(api.count("GET", "/teacher/rapor/kelas")).toBe(0);
});

test("a Walas only account is routed to class Rapor without Mapel scope", async ({
  page,
  signedIn,
  api,
}) => {
  api.reads["/teacher/me"] = {
    ...teacherMe,
    has_subject_assignments: false,
  };
  api.reads["/teacher/rapor/options"] = {
    homeroom_scopes: raporKelas.scopes,
    subject_assignments: [],
  };
  await signedIn(sessions.teacher);
  await page.goto("/dashboard/teacher/rapor");

  await expect(page).toHaveURL(/\/dashboard\/teacher\/rapor\/kelas$/);
  await expect(
    page
      .getByRole("navigation", { name: "Bagian Rapor" })
      .getByRole("link", { name: "Rapor Mapel" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Rincian per siswa" }),
  ).toBeVisible();
  expect(api.count("GET", "/teacher/rapor/kelas")).toBeGreaterThan(0);
});

test("an unavailable Rapor options endpoint does not block the legacy teacher workspace", async ({
  page,
  signedIn,
  api,
}) => {
  api.error("GET", "/teacher/rapor/options", 404, "Opsi Rapor belum tersedia");
  await signedIn(sessions.teacher);
  await page.goto("/dashboard/teacher");

  await expect(
    page.getByRole("heading", { name: "Dashboard Guru", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Rapor", exact: true })).toBeVisible();
  expect(api.count("GET", "/teacher/rapor/options")).toBeGreaterThan(0);
});
