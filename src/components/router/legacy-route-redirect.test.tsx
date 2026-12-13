import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { LegacyRouteRedirect } from "./legacy-route-redirect";

function LocationSummary() {
  const { pathname, search, hash } = useLocation();
  return <output>{`${pathname}${search}${hash}`}</output>;
}

describe("LegacyRouteRedirect", () => {
  it("redirects to the canonical path without dropping query or hash", async () => {
    render(
      <MemoryRouter
        initialEntries={[
          "/dashboard/teacher/rapor/kelas?class_id=synthetic#dates",
        ]}
      >
        <Routes>
          <Route
            path="/dashboard/teacher/rapor/kelas"
            element={
              <LegacyRouteRedirect to="/dashboard/teacher/reports/class" />
            }
          />
          <Route
            path="/dashboard/teacher/reports/class"
            element={<LocationSummary />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(
        "/dashboard/teacher/reports/class?class_id=synthetic#dates",
      ),
    ).toBeInTheDocument();
  });
});
