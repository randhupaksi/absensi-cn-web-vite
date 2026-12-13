import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  hasPerluDicekCount,
  RaporCountsSummary,
} from "./shared";
import type { RaporCounts } from "@/types/reports";

function counts(perluDicek: number): RaporCounts {
  return {
    hadir: 12,
    izin: 1,
    sakit: 2,
    alfa: 3,
    perlu_dicek: perluDicek,
  };
}

describe("Rapor Perlu Dicek count presentation", () => {
  it("hides the zero KPI and uses four columns in the Walas class summary", () => {
    const markup = renderToStaticMarkup(
      <RaporCountsSummary counts={counts(0)} hideZeroPerluDicek />,
    );

    expect(markup).not.toContain("Perlu Dicek");
    expect(markup).toContain("md:grid-cols-4");
    expect(markup).not.toContain("xl:grid-cols-5");
  });

  it("keeps the KPI when its count is positive", () => {
    const markup = renderToStaticMarkup(
      <RaporCountsSummary counts={counts(2)} hideZeroPerluDicek />,
    );

    expect(markup).toContain("Perlu Dicek");
    expect(markup).toContain("xl:grid-cols-5");
    expect(markup).toContain(">2</p>");
  });

  it("preserves the shared default for the Mapel page", () => {
    const markup = renderToStaticMarkup(
      <RaporCountsSummary counts={counts(0)} />,
    );

    expect(markup).toContain("Perlu Dicek");
    expect(markup).toContain("xl:grid-cols-5");
  });

  it("shows the student badge only for a positive count", () => {
    expect(hasPerluDicekCount(0)).toBe(false);
    expect(hasPerluDicekCount(2)).toBe(true);
  });
});
