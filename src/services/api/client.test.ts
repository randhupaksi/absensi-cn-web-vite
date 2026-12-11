import axios, { AxiosError, AxiosHeaders, CanceledError } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCurrentSystemIssue, reportApiSuccess, subscribeToSystemStatus } from "@/lib/system-status-events";
import { claimAnnouncementPopup } from "@/services/announcement.service";
import { apiClient } from "@/services/api/client";

const syntheticSession = JSON.stringify({
  accessToken: "synthetic-access-token",
  user: { id: "synthetic-student", name: "Siswa Sintetis", role: "STUDENT" },
});
const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  window.localStorage.clear();
  window.sessionStorage.clear();
  reportApiSuccess();
  vi.restoreAllMocks();
});

describe("optional announcement popup requests", () => {
  it.each([401, 503])("keeps auth and global status unchanged for HTTP %s", async (status) => {
    const observedConfigs: Array<{ timeout?: number; skipGlobalStatusHandling?: boolean; authorization?: string }> = [];
    window.localStorage.setItem("absensi-cn-auth", syntheticSession);
    reportApiSuccess();
    const statusListener = vi.fn();
    const unsubscribe = subscribeToSystemStatus(statusListener);

    apiClient.defaults.adapter = async (config) => {
      observedConfigs.push({
        timeout: config.timeout,
        skipGlobalStatusHandling: config.skipGlobalStatusHandling,
        authorization: config.headers.get("Authorization")?.toString() ?? undefined,
      });
      const response = {
        data: { code: status === 503 ? "SYSTEM_MAINTENANCE" : "UNAUTHORIZED", message: "Synthetic optional failure" },
        status,
        statusText: "Synthetic failure",
        headers: new AxiosHeaders(),
        config,
      };
      throw new AxiosError("Synthetic optional failure", "ERR_BAD_RESPONSE", config, undefined, response);
    };

    await expect(claimAnnouncementPopup()).rejects.toThrow();
    unsubscribe();
    expect(window.localStorage.getItem("absensi-cn-auth")).toBe(syntheticSession);
    expect(getCurrentSystemIssue()).toBeNull();
    expect(statusListener).not.toHaveBeenCalled();
    expect(observedConfigs).toEqual([{
      timeout: 5_000,
      skipGlobalStatusHandling: true,
      authorization: "Bearer synthetic-access-token",
    }]);
  });

  it("ignores a canceled optional popup request without clearing auth", async () => {
    window.localStorage.setItem("absensi-cn-auth", syntheticSession);
    reportApiSuccess();
    const statusListener = vi.fn();
    const unsubscribe = subscribeToSystemStatus(statusListener);
    apiClient.defaults.adapter = async (config) => {
      throw new CanceledError("Synthetic cancellation", config);
    };

    await expect(claimAnnouncementPopup()).rejects.toThrow();
    unsubscribe();
    expect(window.localStorage.getItem("absensi-cn-auth")).toBe(syntheticSession);
    expect(getCurrentSystemIssue()).toBeNull();
    expect(statusListener).not.toHaveBeenCalled();
    expect(axios.isCancel(new CanceledError("Synthetic cancellation"))).toBe(true);
  });
});
