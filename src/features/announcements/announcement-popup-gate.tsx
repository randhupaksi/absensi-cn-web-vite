"use client";

import {
  PremiumModal,
  premiumModalActionsClassName,
} from "@/components/modals/premium-modal";
import { Button } from "@/components/ui/button";
import { AnnouncementContentPreview } from "@/features/announcements/announcement-content-preview";
import {
  claimAnnouncementPopup,
  revalidateAnnouncementPopup,
} from "@/services/announcement.service";
import type { AnnouncementPopupClaim } from "@/types/announcement";
import { Megaphone } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Props = {
  userId: string;
  accessToken: string;
  safeToPresent: boolean;
};

export function AnnouncementPopupGate({ userId, accessToken, safeToPresent }: Props) {
  const sessionKey = getSessionStorageKey(userId, accessToken);
  const instanceKey = `${userId}:${readTokenIssuedAt(accessToken) ?? "no-iat"}`;
  return (
    <AnnouncementPopupGateSession
      key={instanceKey}
      safeToPresent={safeToPresent}
      sessionKey={sessionKey}
    />
  );
}

type SessionProps = Pick<Props, "safeToPresent"> & { sessionKey: string };

function hasAnotherModalOpen() {
  const modalElements = document.querySelectorAll<HTMLElement>(
    '[data-slot="dialog-content"], [role="dialog"][aria-modal="true"], [role="alertdialog"], dialog[open]',
  );
  return Array.from(modalElements).some((element) => {
    if (element.querySelector("[data-announcement-popup-content]")) return false;
    if (
      element.hidden ||
      element.hasAttribute("data-closed") ||
      element.getAttribute("data-open") === "false" ||
      element.getAttribute("data-state") === "closed" ||
      element.getAttribute("aria-hidden") === "true"
    ) {
      return false;
    }
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

function AnnouncementPopupGateSession({ sessionKey, safeToPresent }: SessionProps) {
  const [pending, setPending] = useState<AnnouncementPopupClaim | null>(() => readPending(sessionKey));
  const [validated, setValidated] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [anotherModalOpen, setAnotherModalOpen] = useState(false);
  const [foregroundTick, setForegroundTick] = useState(0);
  const requestStarted = useRef(false);
  const requestInFlight = useRef(false);
  const revalidateOnForeground = useRef(false);
  const claimRetryTimer = useRef<number | null>(null);
  const scheduleClaimRetry = useCallback(() => {
    if (claimRetryTimer.current !== null) {
      window.clearTimeout(claimRetryTimer.current);
    }
    claimRetryTimer.current = window.setTimeout(() => {
      claimRetryTimer.current = null;
      requestStarted.current = false;
      setForegroundTick((value) => value + 1);
    }, 30_000);
  }, []);

  useEffect(() => () => {
    if (claimRetryTimer.current !== null) {
      window.clearTimeout(claimRetryTimer.current);
    }
  }, []);

  useEffect(() => {
    const syncModalPresence = () => {
      const hasBlockingModal = hasAnotherModalOpen();
      setAnotherModalOpen((current) => current === hasBlockingModal ? current : hasBlockingModal);
    };

    syncModalPresence();
    const observer = new MutationObserver(syncModalPresence);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "aria-hidden",
        "aria-modal",
        "data-closed",
        "data-open",
        "data-slot",
        "data-state",
        "hidden",
        "open",
        "role",
      ],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden" && !requestInFlight.current && !pending?.available) {
        requestStarted.current = false;
      }
      if (document.visibilityState === "visible" && pending?.available) {
        revalidateOnForeground.current = true;
      }
      setForegroundTick((value) => value + 1);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [pending]);

  useEffect(() => {
    if (!sessionKey || !safeToPresent || anotherModalOpen || hasAnotherModalOpen() || document.visibilityState !== "visible" || dismissed) return;
    if (requestInFlight.current) return;

    if (pending?.available && pending.announcement) {
      if (validated && !revalidateOnForeground.current) return;
      revalidateOnForeground.current = false;
      requestInFlight.current = true;
      void revalidateAnnouncementPopup(pending.announcement.id)
        .then((announcement) => {
          if (announcement.status !== "LIVE") {
            clearPending(sessionKey);
            setPending(null);
            setValidated(true);
            return;
          }
          const current = { ...pending, announcement };
          savePending(sessionKey, current);
          setPending(current);
          setValidated(true);
        })
        .catch(() => {
          // A stale or unverifiable claim is discarded and never blocks the dashboard.
          clearPending(sessionKey);
          setPending(null);
          setValidated(true);
        })
        .finally(() => {
          requestInFlight.current = false;
          if (document.visibilityState === "hidden" && !pending?.available) requestStarted.current = false;
        });
      return;
    }

    if (requestStarted.current) return;
    requestStarted.current = true;
    requestInFlight.current = true;
    void claimAnnouncementPopup()
      .then((claim) => {
        if (!claim.available || !claim.announcement) {
          scheduleClaimRetry();
          return;
        }
        if (claimRetryTimer.current !== null) {
          window.clearTimeout(claimRetryTimer.current);
          claimRetryTimer.current = null;
        }
        savePending(sessionKey, claim);
        setPending(claim);
        setValidated(false);
      })
      // Announcement delivery is optional; never block the dashboard.
      .catch(scheduleClaimRetry)
      .finally(() => {
        requestInFlight.current = false;
        if (document.visibilityState === "hidden") requestStarted.current = false;
      });
  }, [anotherModalOpen, dismissed, foregroundTick, pending, safeToPresent, scheduleClaimRetry, sessionKey, validated]);

  useEffect(() => {
    const endsAt = pending?.announcement?.ends_at;
    if (!endsAt) return;
    const expiresAt = Date.parse(endsAt);
    if (!Number.isFinite(expiresAt)) {
      clearPending(sessionKey);
      setPending(null);
      setValidated(true);
      return;
    }

    let timeout: number | undefined;
    const checkExpiry = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        clearPending(sessionKey);
        setPending(null);
        setValidated(true);
        return;
      }
      timeout = window.setTimeout(checkExpiry, Math.min(remaining, 2_147_000_000));
    };
    checkExpiry();
    return () => {
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
  }, [pending?.announcement?.ends_at, sessionKey]);

  const isOpen = Boolean(
    pending?.available && pending.announcement && safeToPresent && !anotherModalOpen && !hasAnotherModalOpen() &&
    validated && (!pending.announcement.ends_at || Date.parse(pending.announcement.ends_at) > Date.now()) &&
    document.visibilityState === "visible" && !dismissed,
  );

  const close = () => {
    clearPending(sessionKey);
    setPending(null);
    setDismissed(true);
  };

  return (
    <PremiumModal
      open={isOpen}
      onOpenChange={(open) => !open && close()}
      title="Pengumuman penting"
      titleClassName="text-xl sm:text-[1.35rem]"
      description="Pengumuman sekolah untuk akunmu. Tutup dialog untuk melanjutkan aktivitas."
      icon={Megaphone}
      className="sm:!max-w-[640px]"
      modal
      hideCloseButton
      footerClassName="border-t-0 bg-transparent px-4 pb-4 pt-0 dark:bg-transparent sm:px-[1.45rem] sm:pb-[1.55rem]"
      footer={(
        <div className={premiumModalActionsClassName}>
          <Button
            variant="outline"
            className="h-12 min-w-0 flex-1 rounded-[1.1rem] border-slate-200 px-3 text-sm font-semibold text-slate-600 transition-[background-color,border-color,color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-200 hover:text-slate-950 hover:shadow-[0_14px_28px_rgba(15,23,42,0.14)] active:translate-y-0 active:scale-[0.96] active:bg-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:shadow-none dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white dark:hover:shadow-none dark:active:bg-slate-700 sm:flex-none sm:px-5"
            onClick={close}
          >
            Tutup
          </Button>
        </div>
      )}
    >
      {pending?.announcement ? (
        <div data-announcement-popup-content>
          <AnnouncementContentPreview value={pending.announcement} />
        </div>
      ) : null}
    </PremiumModal>
  );
}

function getSessionStorageKey(userId: string, accessToken: string) {
  const issuedAt = readTokenIssuedAt(accessToken);
  return issuedAt && userId ? `announcement-popup:${userId}:${issuedAt}` : "";
}

function readTokenIssuedAt(accessToken: string) {
  try {
    const payload = accessToken.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="))) as { iat?: unknown };
    return typeof decoded.iat === "number" && Number.isSafeInteger(decoded.iat) && decoded.iat > 0
      ? decoded.iat
      : null;
  } catch {
    return null;
  }
}

function readPending(key: string): AnnouncementPopupClaim | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const value = window.sessionStorage.getItem(key);
    if (!value) return null;
    const parsed = JSON.parse(value) as AnnouncementPopupClaim;
    if (
      parsed.available &&
      parsed.announcement &&
      typeof parsed.announcement.id === "string" &&
      parsed.announcement.id.trim().length > 0 &&
      (parsed.announcement.validity_mode === "PERMANENT" || Number.isFinite(Date.parse(parsed.announcement.ends_at ?? "")))
    ) {
      return parsed;
    }
    clearPending(key);
    return null;
  } catch {
    clearPending(key);
    return null;
  }
}

function savePending(key: string, value: AnnouncementPopupClaim) {
  if (!key || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // In-memory state still presents the claim if browser storage is blocked.
  }
}

function clearPending(key: string) {
  if (!key || typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // The server receipt still prevents another popup in this login session.
  }
}

