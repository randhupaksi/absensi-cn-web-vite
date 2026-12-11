export const siteConfig = {
  name: "Citra Negara Attendance System",
  description:
    "Frontend web absensi sekolah untuk Sekolah Citra Negara dengan role siswa, walas, BK, dan admin.",
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? "/api/v1",
};

export function getApiOrigin() {
  if (siteConfig.apiBaseUrl.startsWith("/")) {
    return typeof window === "undefined" ? "" : window.location.origin;
  }

  try {
    return new URL(siteConfig.apiBaseUrl).origin;
  } catch {
    return typeof window === "undefined" ? "" : window.location.origin;
  }
}

export function resolveApiAssetUrl(value?: string) {
  if (!value) return "";
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  return `${getApiOrigin()}${value.startsWith("/") ? value : `/${value}`}`;
}
