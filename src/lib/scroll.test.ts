import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollWindowToInstantly } from "@/lib/scroll";

describe("scrollWindowToInstantly", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.scrollBehavior = "";
  });

  it("temporarily disables smooth scrolling and restores the prior style", () => {
    const root = document.documentElement;
    root.style.scrollBehavior = "smooth";
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {
      expect(root.style.scrollBehavior).toBe("auto");
    });

    scrollWindowToInstantly(0, 0);

    expect(scrollTo).toHaveBeenCalledOnce();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "auto" });
    expect(root.style.scrollBehavior).toBe("smooth");
  });
});
