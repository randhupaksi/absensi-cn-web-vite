import { test, expect, json, ORIGIN, deferredResponse } from "./fixture";
import { sessions, studentUser, teacherUser } from "./fixtures";
import type { AdminAnnouncement, AnnouncementDraftPayload, RecipientAnnouncement } from "../src/types/announcement";

const announceId = "announcement-synthetic-e2e";
const liveAnnouncement: RecipientAnnouncement = {
  id: announceId,
  title: "Pembaruan Koreksi Absensi",
  body: "Histori absensi kini dapat dibuka kembali untuk pengajuan koreksi.",
  category: "FEATURE_UPDATE",
  validity_mode: "LIMITED",
  starts_at: "2026-09-30T00:00:00Z",
  ends_at: "2026-10-07T16:59:00Z",
  published_at: "2026-09-29T12:00:00Z",
  status: "LIVE",
  cta: { label: "Lihat Histori", target_url: "/dashboard/student/history" },
};

test("admin reviews a draft, publishes it, then withdraws it without deleting history", async ({ page, signedIn, api }) => {
  let item: AdminAnnouncement | null = null;
  api.on("GET", "/admin/announcements", (route) => json(route, item ? [item] : []));
  api.on("POST", "/admin/announcements", async (route, request) => {
    const payload = JSON.parse(request.postData() ?? "{}") as AnnouncementDraftPayload;
    item = {
      ...payload,
      id: announceId,
      status: "DRAFT",
      created_by: "user-admin-synthetic",
      created_at: "2026-09-30T07:30:00Z",
    };
    return json(route, item, 201);
  });
  api.on("POST", `/admin/announcements/${announceId}/publish`, (route) => {
    if (item) item = { ...item, status: "LIVE", published_by: "user-admin-synthetic", published_at: "2026-09-30T07:31:00Z" };
    return json(route, item);
  });
  api.on("POST", `/admin/announcements/${announceId}/stop`, (route) => {
    if (item) item = { ...item, status: "STOPPED", stopped_by: "user-admin-synthetic", stopped_at: "2026-09-30T07:32:00Z" };
    return json(route, item);
  });

  await signedIn(sessions.admin);
  await page.goto(`${ORIGIN}/dashboard/admin/announcements`);
  await page.getByRole("button", { name: "Buat pengumuman", exact: true }).first().click();
  await page.getByLabel("Judul").fill("Pembaruan Koreksi Absensi");
  await page.getByLabel("Target audiens").click();
  await page.getByRole("option", { name: "Siswa", exact: true }).click();
  await page.getByLabel("Mulai tayang (WIB)").fill("2026-09-30T08:00");
  await page.getByLabel("Akhir tayang (WIB)").fill("2026-10-07T23:59");
  await page.locator("textarea").fill("Histori absensi kini dapat dibuka kembali untuk pengajuan koreksi.");
  await page.getByLabel("Pop-up per akun").click();
  await page.getByRole("option", { name: "Mati", exact: true }).click();
  await page.getByLabel("Tombol opsional").click();
  await page.getByRole("option", { name: "Ke Histori Absensi", exact: true }).click();
  await page.getByLabel("Label tombol").fill("Lihat Histori");
  await page.getByRole("button", { name: "Pratinjau", exact: true }).click();
  await expect(page.getByText("Pratinjau penerima")).toBeVisible();
  await expect(page.getByText("Pop-up mati")).toBeVisible();
  expect(api.count("POST", "/admin/announcements")).toBe(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Simpan draft", exact: true }).click();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();

  const payload = JSON.parse(api.last("POST", "/admin/announcements")?.body ?? "{}") as AnnouncementDraftPayload;
  expect(payload.audience).toBe("STUDENT");
  expect(payload.popup_limit).toBe(0);
  expect(payload.cta_key).toBe("STUDENT_HISTORY");
  expect(payload.starts_at).toBe("2026-09-30T08:00:00+07:00");

  await page.getByRole("button", { name: "Terbitkan", exact: true }).click();
  await page.getByRole("button", { name: "Terbitkan sekarang", exact: true }).click();
  await expect(page.getByText("Tayang", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tarik pengumuman", exact: true }).click();
  await expect(page.getByText(/akan berhenti ditampilkan untuk Siswa/)).toBeVisible();
  await page.getByRole("button", { name: "Tarik pengumuman", exact: true }).last().click();
  await expect(page.getByText("Ditarik", { exact: true })).toBeVisible();
  await expect(page.getByText(/Ditarik .* oleh user-admin-synthetic/)).toBeVisible();
  expect(api.unexpected).toEqual([]);
});

test("admin can cancel a scheduled announcement through the same stop action", async ({ page, signedIn, api }) => {
  const scheduled: AdminAnnouncement = {
    title: "Informasi terjadwal",
    body: "Pesan sintetis untuk menguji pembatalan jadwal.",
    audience: "TEACHER",
    category: "SCHOOL_INFO",
    validity_mode: "LIMITED",
    starts_at: "2026-10-01T00:00:00Z",
    ends_at: "2026-10-07T16:59:00Z",
    popup_limit: 1,
    id: "announcement-scheduled-e2e",
    status: "SCHEDULED",
    created_by: "user-admin-synthetic",
    created_at: "2026-09-30T07:30:00Z",
  };
  let item = scheduled;
  api.on("GET", "/admin/announcements", (route) => json(route, [item]));
  api.on("POST", `/admin/announcements/${scheduled.id}/stop`, (route) => {
    item = { ...item, status: "STOPPED", stopped_by: "user-admin-synthetic", stopped_at: "2026-09-30T07:32:00Z" };
    return json(route, item);
  });

  await signedIn(sessions.admin);
  await page.goto(`${ORIGIN}/dashboard/admin/announcements`);
  await expect(page.getByText("Terjadwal", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Batalkan jadwal", exact: true }).click();
  await expect(page.getByText(/dibatalkan sebelum mulai/)).toBeVisible();
  await page.getByRole("button", { name: "Batalkan jadwal", exact: true }).last().click();
  await expect(page.getByText("Ditarik", { exact: true })).toBeVisible();
  expect(api.count("POST", `/admin/announcements/${scheduled.id}/stop`)).toBe(1);
  expect(api.unexpected).toEqual([]);
});

test("admin can cancel a withdrawal and retry after a failed request", async ({ page, signedIn, api }) => {
  let item: AdminAnnouncement = {
    title: "Info tayang",
    body: "Pesan sintetis untuk menguji retry.",
    audience: "BOTH",
    category: "SCHOOL_INFO",
    validity_mode: "LIMITED",
    starts_at: "2026-09-30T00:00:00Z",
    ends_at: "2026-10-07T16:59:00Z",
    popup_limit: 1,
    id: "announcement-withdraw-retry-e2e",
    status: "LIVE",
    created_by: "user-admin-synthetic",
    created_at: "2026-09-30T07:30:00Z",
    published_by: "user-admin-synthetic",
    published_at: "2026-09-30T07:31:00Z",
  };
  let stopAttempts = 0;
  api.on("GET", "/admin/announcements", (route) => json(route, [item]));
  api.on("POST", `/admin/announcements/${item.id}/stop`, async (route) => {
    stopAttempts += 1;
    if (stopAttempts === 1) {
      return route.fulfill({ status: 503, json: { success: false, message: "Gangguan sintetis" } });
    }
    item = { ...item, status: "STOPPED", stopped_by: "user-admin-synthetic", stopped_at: "2026-09-30T07:32:00Z" };
    return json(route, item);
  });

  await signedIn(sessions.admin);
  await page.goto(`${ORIGIN}/dashboard/admin/announcements`);
  await page.getByRole("button", { name: "Tarik pengumuman", exact: true }).click();
  await page.getByRole("button", { name: "Kembali", exact: true }).click();
  expect(api.count("POST", `/admin/announcements/${item.id}/stop`)).toBe(0);

  await page.getByRole("button", { name: "Tarik pengumuman", exact: true }).click();
  await page.getByRole("button", { name: "Tarik pengumuman", exact: true }).last().click();
  await expect(page.getByText("Pengumuman belum ditarik")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Tarik pengumuman?" })).toBeVisible();
  await page.getByRole("button", { name: "Tarik pengumuman", exact: true }).last().click();
  await expect(page.getByText("Ditarik", { exact: true })).toBeVisible();
  expect(stopAttempts).toBe(2);
  expect(api.unexpected).toEqual([]);
});

test("student receives one popup, then can revisit and mark the announcement read", async ({ page, signedIn, api }) => {
  let claimCount = 0;
  api.on("POST", "/announcements/popup-claim", (route) => {
    claimCount += 1;
    return json(route, claimCount === 1 ? { available: true, claim_id: "claim-synthetic", slot: 1, announcement: liveAnnouncement } : { available: false });
  });
  api.data("GET", "/announcements", [liveAnnouncement]);
  api.data("GET", `/announcements/${announceId}`, liveAnnouncement);
  api.on("PATCH", `/announcements/${announceId}/read`, (route) => json(route, { ...liveAnnouncement, read_at: "2026-09-30T07:35:00Z" }));

  await signedIn({ ...sessions.student, accessToken: syntheticJwt(1_790_737_800) });
  await page.goto(`${ORIGIN}/dashboard/student`);
  await expect(page.getByRole("dialog", { name: liveAnnouncement.title })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lihat Histori" })).toBeVisible();
  await page.getByRole("button", { name: "Tutup", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();

  await page.reload();
  await expect(page.getByText("Dashboard Siswa", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(api.count("POST", "/announcements/popup-claim")).toBe(2);

  await page.getByRole("link", { name: "Pengumuman", exact: true }).click();
  await expect(page.getByText(liveAnnouncement.title, { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Pembaruan Koreksi Absensi/ }).click();
  await page.getByRole("button", { name: "Tandai sudah dibaca", exact: true }).click();
  await expect(page.getByText("Sudah dibaca", { exact: true })).toBeVisible();
  expect(api.count("PATCH", `/announcements/${announceId}/read`)).toBe(1);
  expect(api.unexpected).toEqual([]);
});

test("teacher receives the teacher-audience popup and can revisit its list", async ({ page, signedIn, api }) => {
  const teacherAnnouncement: RecipientAnnouncement = {
    ...liveAnnouncement,
    id: "announcement-teacher-synthetic-e2e",
    title: "Info Guru Sintetis",
    cta: { label: "Ke dashboard", target_url: "/dashboard/teacher" },
  };
  api.data("POST", "/announcements/popup-claim", {
    available: true,
    claim_id: "claim-teacher-synthetic",
    slot: 1,
    announcement: teacherAnnouncement,
  });
  api.data("GET", "/announcements", [teacherAnnouncement]);
  api.data("GET", `/announcements/${teacherAnnouncement.id}`, teacherAnnouncement);

  await signedIn({ ...sessions.teacher, accessToken: syntheticJwt(1_790_738_100, teacherUser.id, "TEACHER") });
  await page.goto(`${ORIGIN}/dashboard/teacher`);
  await expect(page.getByRole("dialog", { name: teacherAnnouncement.title })).toBeVisible();
  await page.getByRole("button", { name: "Tutup", exact: true }).click();
  await page.getByRole("link", { name: "Pengumuman", exact: true }).click();
  await expect(page.getByText(teacherAnnouncement.title, { exact: true })).toBeVisible();
  expect(api.count("POST", "/announcements/popup-claim")).toBe(1);
  expect(api.unexpected).toEqual([]);
});

for (const status of [401, 503]) {
  test(`optional popup ${status} does not sign out or block student dashboard`, async ({ page, signedIn, api }) => {
    api.error(
      "POST",
      "/announcements/popup-claim",
      status,
      "Optional synthetic failure",
      status === 503 ? "SYSTEM_MAINTENANCE" : "UNAUTHORIZED",
    );
    await signedIn({ ...sessions.student, accessToken: syntheticJwt(1_790_737_801 + status) });
    await page.goto(`${ORIGIN}/dashboard/student`);
    await expect(page.getByText("Dashboard Siswa", { exact: true })).toBeVisible();
    await expect(page.getByText("Pembaruan sistem sedang berlangsung", { exact: true })).not.toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/student$/);
    expect(await page.evaluate(() => Boolean(sessionStorage.getItem("absensi-cn-auth")))).toBe(true);
    await page.getByRole("link", { name: "Histori Absen", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/student\/history$/);
    expect(api.count("POST", "/announcements/popup-claim")).toBe(1);
    expect(api.unexpected).toEqual([]);
  });
}

test("a canceled optional popup request leaves the student dashboard interactive", async ({ page, signedIn, api }) => {
  api.on("POST", "/announcements/popup-claim", (route) => route.abort("failed"));
  await signedIn({ ...sessions.student, accessToken: syntheticJwt(1_790_737_999) });
  await page.goto(`${ORIGIN}/dashboard/student`);
  await expect(page.getByText("Dashboard Siswa", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Histori Absen", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/student$/);
  expect(await page.evaluate(() => Boolean(sessionStorage.getItem("absensi-cn-auth")))).toBe(true);
  expect(api.count("POST", "/announcements/popup-claim")).toBe(1);
  expect(api.unexpected).toEqual([]);
});

test("a hidden dashboard waits until foreground, then discards an ended popup claim", async ({ page, signedIn, api }) => {
  const ended = { ...liveAnnouncement, status: "ENDED" as const };
  api.data("POST", "/announcements/popup-claim", { available: true, claim_id: "claim-ended", slot: 1, announcement: liveAnnouncement });
  api.data("GET", `/announcements/${announceId}`, ended);
  await page.addInitScript(() => {
    (window as unknown as { syntheticVisibility: string }).syntheticVisibility = "hidden";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => (window as unknown as { syntheticVisibility: string }).syntheticVisibility,
    });
  });
  await signedIn({ ...sessions.student, accessToken: syntheticJwt(1_790_737_900) });
  await page.goto(`${ORIGIN}/dashboard/student`);
  expect(api.count("POST", "/announcements/popup-claim")).toBe(0);
  await page.evaluate(() => {
    (window as unknown as { syntheticVisibility: string }).syntheticVisibility = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => api.count("POST", "/announcements/popup-claim")).toBe(1);
  await expect.poll(() => api.count("GET", `/announcements/${announceId}`)).toBe(1);
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(await page.evaluate((key) => sessionStorage.getItem(key), `announcement-popup:${studentUser.id}:1790737900`)).toBeNull();
  expect(api.unexpected).toEqual([]);
});

test("a cached popup stays hidden until server revalidation confirms it is live", async ({ page, signedIn, api }) => {
  const issuedAt = 1_790_738_001;
  const ended = { ...liveAnnouncement, status: "ENDED" as const };
  api.data("POST", "/announcements/popup-claim", { available: false });
  const releaseDetail = deferredResponse(api, "GET", `/announcements/${announceId}`, ended);
  await signedIn({ ...sessions.student, accessToken: syntheticJwt(issuedAt) });
  await page.goto(`${ORIGIN}/dashboard/student`);
  await expect(page.getByText("Dashboard Siswa", { exact: true })).toBeVisible();
  await page.evaluate(({ key, claim }) => sessionStorage.setItem(key, JSON.stringify(claim)), {
    key: `announcement-popup:${studentUser.id}:${issuedAt}`,
    claim: { available: true, claim_id: "claim-stale", slot: 1, announcement: liveAnnouncement },
  });

  await page.reload();
  await expect.poll(() => api.count("GET", `/announcements/${announceId}`)).toBe(1);
  await expect(page.getByRole("dialog")).not.toBeVisible();
  releaseDetail();
  await expect(page.getByText("Dashboard Siswa", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(await page.evaluate((key) => sessionStorage.getItem(key), `announcement-popup:${studentUser.id}:${issuedAt}`)).toBeNull();
  expect(api.unexpected).toEqual([]);
});

test("student can read and close the announcement popup on a phone-sized viewport", async ({ page, signedIn, api }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  api.data("POST", "/announcements/popup-claim", {
    available: true,
    claim_id: "claim-mobile-synthetic",
    slot: 1,
    announcement: liveAnnouncement,
  });
  api.data("GET", `/announcements/${announceId}`, liveAnnouncement);
  await signedIn({ ...sessions.student, accessToken: syntheticJwt(1_790_738_002) });
  await page.goto(`${ORIGIN}/dashboard/student`);
  await expect(page.getByRole("dialog", { name: liveAnnouncement.title })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tutup", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tutup", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByText("Dashboard Siswa", { exact: true })).toBeVisible();
  expect(api.unexpected).toEqual([]);
});

function syntheticJwt(iat: number, userId: string = studentUser.id, role: "STUDENT" | "TEACHER" = "STUDENT") {
  const payload = Buffer.from(JSON.stringify({ user_id: userId, role, iat, exp: iat + 86_400 })).toString("base64url");
  return `e30.${payload}.synthetic-signature`;
}
