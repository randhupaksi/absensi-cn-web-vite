import { expect, json, test } from "./fixture";
import { sessions } from "./fixtures";
import type {
  AttendanceCorrectionTicketDetail,
  AttendanceCorrectionTicketSummary,
} from "../src/types/attendance-correction";

const period = {
  class_id: "class-synthetic-a",
  class_name: "X PPLG Sintetis",
  school_year_id: "year-synthetic-2026",
  school_year_name: "2026/2027",
  semester: 1 as const,
  period_start: "2026-07-01",
  period_end: "2026-09-29",
  can_submit: true,
};

test("student can submit a dated correction ticket and exchange a short message", async ({
  page,
  signedIn,
  api,
}, testInfo) => {
  const date = "2026-09-24";
  const candidateData = {
    periods: [period],
    candidates: [
      {
        date,
        membership_id: "membership-synthetic",
        source_kind: "absensi_harian",
        source_status: "sakit" as const,
        effective_status: "sakit" as const,
        is_unconfirmed_alpha: false,
        can_submit: true,
      },
    ],
  };
  let detail: AttendanceCorrectionTicketDetail = {
    ticket: {
      id: "10000000-0000-4000-8000-000000000001",
      class_id: period.class_id,
      class_name: period.class_name,
      school_year_id: period.school_year_id,
      school_year_name: period.school_year_name,
      semester: 1,
      reason: "Catatan hadir pada buku kelas sintetis.",
      source_reference: "Buku kelas sintetis halaman 8",
      status: "menunggu",
      total_items: 1,
      pending_items: 1,
      approved_items: 0,
      rejected_items: 0,
      version: 1,
      created_at: "2026-09-29T09:00:00+07:00",
      updated_at: "2026-09-29T09:00:00+07:00",
    },
    items: [
      {
        id: "20000000-0000-4000-8000-000000000001",
        date,
        source_kind: "absensi_harian",
        source_status: "sakit",
        effective_status: "sakit",
        requested_status: "hadir",
        state: "menunggu",
      },
    ],
    comments: [],
  };
  api.on("GET", "/student/attendance/correction-candidates", async (route, request) => {
    const url = new URL(request.url());
    await json(route, url.searchParams.has("school_year_id") ? candidateData : { periods: [period], candidates: [] });
  });
  api.data("GET", "/student/attendance/correction-requests", []);
  api.on("POST", "/student/attendance/correction-requests", async (route, request) => {
    const payload = JSON.parse(request.postData() ?? "{}") as { items: Array<{ date: string; status: string }>; class_id: string };
    expect(payload.class_id).toBe(period.class_id);
    expect(payload.items).toEqual([{ date, status: "hadir" }]);
    await json(route, detail, 201);
  });
  api.on("GET", `/student/attendance/correction-requests/${detail.ticket.id}`, async (route) => { await json(route, detail); });
  api.on("POST", `/student/attendance/correction-requests/${detail.ticket.id}/comments`, async (route, request) => {
    const body = JSON.parse(request.postData() ?? "{}") as { body: string };
    detail = {
      ...detail,
      comments: [{ id: "comment-synthetic", actor_side: "siswa", actor_name: "Siswa Sintetis", body: body.body, created_at: "2026-09-29T09:05:00+07:00" }],
    };
    await json(route, detail, 201);
  });

  await signedIn(sessions.student);
  await page.goto("/dashboard/student/attendance/corrections");
  await expect(page.getByRole("heading", { name: "Koreksi tanggal kehadiran" })).toBeVisible();
  await expect(page.getByText("Catatan absensi harian · Sakit")).toBeVisible();
  await page.getByRole("checkbox").first().check();
  await page.getByLabel("Alasan singkat *").fill("Catatan hadir pada buku kelas sintetis.");
  await expect(page.getByRole("button", { name: "Kirim pengajuan" })).toBeEnabled();
  await page.getByRole("button", { name: "Kirim pengajuan" }).click();
  await expect(page.getByRole("heading", { name: period.class_name })).toBeVisible();
  await expect(page.getByText("Rujukan: Buku kelas sintetis halaman 8")).toBeVisible();
  await page.getByRole("textbox", { name: "Pesan klarifikasi" }).fill("Mohon cek catatan kelas sintetis.");
  await page.getByRole("button", { name: "Kirim pesan" }).click();
  await expect(page.getByText("Mohon cek catatan kelas sintetis.")).toBeVisible();
  const viewport = await page.evaluate(() => ({ width: window.innerWidth, scroll: document.documentElement.scrollWidth }));
  expect(viewport.scroll).toBeLessThanOrEqual(viewport.width);
  await page.screenshot({ path: testInfo.outputPath("student-correction.png"), fullPage: true });
  expect(api.unexpected).toEqual([]);
});

test("Walas can approve exactly thirteen of fifteen dates and keep two pending", async ({
  page,
  signedIn,
  api,
}, testInfo) => {
  const ticketID = "30000000-0000-4000-8000-000000000001";
  const items = Array.from({ length: 15 }, (_, index) => ({
    id: `40000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    date: `2026-09-${String(index + 1).padStart(2, "0")}`,
    source_kind: "alfa_otomatis",
    source_status: "alfa" as const,
    effective_status: null,
    requested_status: "hadir" as const,
    state: "menunggu" as const,
  }));
  const summary: AttendanceCorrectionTicketSummary = {
    id: ticketID,
    student_name: "Siswa Sintetis",
    class_id: period.class_id,
    class_name: period.class_name,
    school_year_id: period.school_year_id,
    school_year_name: period.school_year_name,
    semester: 1,
    reason: "Ponsel tidak dapat dipakai pada sejumlah tanggal.",
    status: "menunggu",
    total_items: 15,
    pending_items: 15,
    approved_items: 0,
    rejected_items: 0,
    version: 1,
    created_at: "2026-09-29T09:00:00+07:00",
    updated_at: "2026-09-29T09:00:00+07:00",
  };
  let detail: AttendanceCorrectionTicketDetail = { ticket: summary, items, comments: [] };
  let updatedSummary = summary;
  api.on("GET", "/teacher/homeroom/attendance-correction-requests", async (route) => { await json(route, [updatedSummary]); });
  api.on("GET", `/teacher/homeroom/attendance-correction-requests/${ticketID}`, async (route) => { await json(route, detail); });
  api.on("POST", `/teacher/homeroom/attendance-correction-requests/${ticketID}/comments`, async (route, request) => {
    const body = JSON.parse(request.postData() ?? "{}") as { body: string };
    detail = { ...detail, comments: [{ id: "comment-walas-synthetic", actor_side: "wali_kelas", actor_name: "Wali Kelas Sintetis", body: body.body, created_at: "2026-09-29T09:05:00+07:00" }] };
    await json(route, detail, 201);
  });
  api.on("POST", `/teacher/homeroom/attendance-correction-requests/${ticketID}/decisions`, async (route, request) => {
    const payload = JSON.parse(request.postData() ?? "{}") as { approve_item_ids: string[]; reject_items: unknown[] };
    expect(payload.approve_item_ids).toHaveLength(13);
    expect(payload.reject_items).toEqual([]);
    const approved = new Set(payload.approve_item_ids);
    detail = {
      ...detail,
      ticket: { ...detail.ticket, status: "sebagian", pending_items: 2, approved_items: 13, version: 2 },
      items: detail.items.map((item) => approved.has(item.id) ? { ...item, state: "diterima" } : item),
    };
    updatedSummary = detail.ticket;
    await json(route, detail);
  });

  await signedIn(sessions.teacher);
  await page.goto(`/dashboard/teacher/homeroom/submissions?tab=attendance-corrections&request_id=${ticketID}`);
  await expect(page.getByRole("heading", { name: "Koreksi Absensi" })).toBeVisible();
  await expect(page.getByText("Alfa otomatis · belum dikonfirmasi").first()).toBeVisible();
  await page.getByRole("button", { name: "Setujui Cepat" }).click();
  await page.getByLabel("Jumlah tanggal yang disetujui").fill("13");
  await page.getByRole("checkbox", { name: /Kecualikan/ }).nth(0).check();
  await page.getByRole("checkbox", { name: /Kecualikan/ }).nth(1).check();
  await expect(page.getByText("Pilih 2 tanggal pengecualian di bawah; tanggal itu tetap menunggu.")).toBeVisible();
  await page.getByRole("button", { name: "Tinjau keputusan" }).click();
  await expect(page.getByText(/13 diterima · 0 ditolak · 2 tetap menunggu di tiket yang sama/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("walas-correction-review.png"), fullPage: true });
  await page.getByRole("button", { name: "Konfirmasi keputusan" }).click();
  await expect(page.getByText("13 diterima · 2 menunggu · 0 ditolak")).toBeVisible();
  await page.getByRole("textbox", { name: "Pesan klarifikasi" }).fill("Dua tanggal perlu dicocokkan lagi.");
  await page.getByRole("button", { name: "Kirim pesan" }).click();
  await expect(page.getByText("Dua tanggal perlu dicocokkan lagi.")).toBeVisible();
  expect(api.unexpected).toEqual([]);
});

test("Walas can manually approve exactly two of fifteen dates", async ({ page, signedIn, api }) => {
  const ticketID = "50000000-0000-4000-8000-000000000001";
  const items = Array.from({ length: 15 }, (_, index) => ({
    id: `60000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    date: `2026-09-${String(index + 1).padStart(2, "0")}`,
    source_kind: "absensi_harian",
    source_status: "alfa" as const,
    effective_status: "alfa" as const,
    requested_status: "hadir" as const,
    state: "menunggu" as const,
  }));
  let summary: AttendanceCorrectionTicketSummary = {
    id: ticketID,
    student_name: "Siswa Sintetis",
    class_id: period.class_id,
    class_name: period.class_name,
    school_year_id: period.school_year_id,
    school_year_name: period.school_year_name,
    semester: 1,
    reason: "Dua tanggal perlu koreksi menurut catatan sintetis.",
    status: "menunggu",
    total_items: 15,
    pending_items: 15,
    approved_items: 0,
    rejected_items: 0,
    version: 1,
    created_at: "2026-09-29T09:00:00+07:00",
    updated_at: "2026-09-29T09:00:00+07:00",
  };
  let detail: AttendanceCorrectionTicketDetail = { ticket: summary, items, comments: [] };
  api.on("GET", "/teacher/homeroom/attendance-correction-requests", async (route) => { await json(route, [summary]); });
  api.on("GET", `/teacher/homeroom/attendance-correction-requests/${ticketID}`, async (route) => { await json(route, detail); });
  api.on("POST", `/teacher/homeroom/attendance-correction-requests/${ticketID}/decisions`, async (route, request) => {
    const payload = JSON.parse(request.postData() ?? "{}") as { approve_item_ids: string[]; reject_items: unknown[] };
    expect(payload.approve_item_ids).toEqual([items[0].id, items[1].id]);
    expect(payload.reject_items).toEqual([]);
    const approved = new Set(payload.approve_item_ids);
    summary = { ...summary, status: "sebagian", pending_items: 13, approved_items: 2, version: 2 };
    detail = {
      ...detail,
      ticket: summary,
      items: detail.items.map((item) => approved.has(item.id) ? { ...item, state: "diterima" } : item),
    };
    await json(route, detail);
  });

  await signedIn(sessions.teacher);
  await page.goto(`/dashboard/teacher/homeroom/submissions?tab=attendance-corrections&request_id=${ticketID}`);
  await expect(page.getByRole("heading", { name: "Koreksi Absensi" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Pilih untuk disetujui/ })).toHaveCount(15);
  await page.getByRole("checkbox", { name: /Pilih untuk disetujui/ }).nth(0).check();
  await page.getByRole("checkbox", { name: /Pilih untuk disetujui/ }).nth(1).check();
  await expect(page.getByText("2 tanggal dipilih untuk disetujui")).toBeVisible();
  await page.getByRole("button", { name: "Tinjau keputusan" }).click();
  await expect(page.getByText(/2 diterima · 0 ditolak · 13 tetap menunggu/)).toBeVisible();
  await page.getByRole("button", { name: "Konfirmasi keputusan" }).click();
  await expect(page.getByText("2 diterima · 13 menunggu · 0 ditolak")).toBeVisible();
  expect(api.unexpected).toEqual([]);
});

test("Setujui Cepat can select two approved dates and leave thirteen pending", async ({ page, signedIn, api }, testInfo) => {
  const ticketID = "70000000-0000-4000-8000-000000000001";
  const items = Array.from({ length: 15 }, (_, index) => ({
    id: `80000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    date: `2026-09-${String(index + 1).padStart(2, "0")}`,
    source_kind: "alfa_otomatis",
    source_status: "alfa" as const,
    effective_status: null,
    requested_status: "hadir" as const,
    state: "menunggu" as const,
  }));
  let summary: AttendanceCorrectionTicketSummary = {
    id: ticketID,
    student_name: "Siswa Sintetis",
    class_id: period.class_id,
    class_name: period.class_name,
    school_year_id: period.school_year_id,
    school_year_name: period.school_year_name,
    semester: 1,
    reason: "Dua tanggal dipastikan hadir dari catatan sintetis.",
    status: "menunggu",
    total_items: 15,
    pending_items: 15,
    approved_items: 0,
    rejected_items: 0,
    version: 1,
    created_at: "2026-09-29T09:00:00+07:00",
    updated_at: "2026-09-29T09:00:00+07:00",
  };
  let detail: AttendanceCorrectionTicketDetail = { ticket: summary, items, comments: [] };
  api.on("GET", "/teacher/homeroom/attendance-correction-requests", async (route) => { await json(route, [summary]); });
  api.on("GET", `/teacher/homeroom/attendance-correction-requests/${ticketID}`, async (route) => { await json(route, detail); });
  api.on("POST", `/teacher/homeroom/attendance-correction-requests/${ticketID}/decisions`, async (route, request) => {
    const payload = JSON.parse(request.postData() ?? "{}") as { approve_item_ids: string[]; reject_items: unknown[] };
    expect(payload.approve_item_ids).toEqual([items[0].id, items[1].id]);
    expect(payload.reject_items).toEqual([]);
    const approved = new Set(payload.approve_item_ids);
    summary = { ...summary, status: "sebagian", pending_items: 13, approved_items: 2, version: 2 };
    detail = {
      ...detail,
      ticket: summary,
      items: detail.items.map((item) => approved.has(item.id) ? { ...item, state: "diterima" } : item),
    };
    await json(route, detail);
  });

  await signedIn(sessions.teacher);
  await page.goto(`/dashboard/teacher/homeroom/submissions?tab=attendance-corrections&request_id=${ticketID}`);
  await expect(page.getByRole("heading", { name: "Koreksi Absensi" })).toBeVisible();
  await page.getByRole("button", { name: "Setujui Cepat" }).click();
  const countField = page.getByLabel("Jumlah tanggal yang disetujui");
  await countField.fill("13");
  await expect(page.getByText("Pilih 2 tanggal pengecualian di bawah; tanggal itu tetap menunggu.")).toBeVisible();
  await page.getByRole("checkbox", { name: /Kecualikan/ }).nth(0).check();
  await page.getByRole("checkbox", { name: /Kecualikan/ }).nth(1).check();
  await countField.fill("2");
  await expect(page.getByText("Pilih 2 tanggal yang disetujui di bawah.")).toBeVisible();
  const approvalChoices = page.getByRole("checkbox", { name: /Pilih tanggal yang disetujui/ });
  await expect(approvalChoices).toHaveCount(15);
  await expect(approvalChoices.nth(0)).not.toBeChecked();
  await expect(approvalChoices.nth(1)).not.toBeChecked();
  await approvalChoices.nth(0).check();
  await approvalChoices.nth(1).check();
  await expect(page.getByText("2 tanggal dipilih untuk disetujui")).toBeVisible();
  await page.getByRole("button", { name: "Tinjau keputusan" }).click();
  await expect(page.getByText(/2 diterima · 0 ditolak · 13 tetap menunggu di tiket yang sama/)).toBeVisible();
  await expect(countField).toBeDisabled();
  await expect(approvalChoices.nth(0)).toBeDisabled();
  await page.screenshot({ path: testInfo.outputPath("walas-quick-approve-two.png"), fullPage: true });
  await page.getByRole("button", { name: "Ubah pilihan" }).click();
  await page.getByRole("button", { name: "Tinjau keputusan" }).click();
  await page.getByRole("button", { name: "Konfirmasi keputusan" }).click();
  await expect(page.getByText("2 diterima · 13 menunggu · 0 ditolak")).toBeVisible();
  expect(api.unexpected).toEqual([]);
});

