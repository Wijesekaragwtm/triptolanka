import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { AdminOverviewView } from "@/app/admin/AdminOverviewView";
import { AdminRailwayView } from "@/app/admin/railway/AdminRailwayView";
import { AdminInfluencersView } from "@/app/admin/influencers/AdminInfluencersView";
import { AdminStatisticsView } from "@/app/admin/statistics/AdminStatisticsView";
import { PartnerHotelView } from "@/app/partner/hotel/PartnerHotelView";
import { PartnerVehicleView } from "@/app/partner/vehicle/PartnerVehicleView";
import { InfluencerPortalView } from "@/app/influencer/InfluencerPortalView";
import { AccountPortalView } from "@/app/account/AccountPortalView";
import { TourDetailView } from "@/app/account/tours/[id]/TourDetailView";
import { FeedbackView } from "@/app/account/tours/[id]/feedback/FeedbackView";
import { AdminStyleguideView } from "@/app/admin/styleguide/AdminStyleguideView";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: "PL-2026-8812" }),
}));

describe("Demo Data Production Invariant (Item F)", () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  });

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
  });

  const DEMO_MARKERS = [
    "Marcus Vance",
    "Priyantha Silva",
    "Heritance Kandalama",
    "Chaminda Silva",
    "Sarah Jenkins",
    "$205,500.00",
    "$42,850",
  ];

  it("AccountPortalView in production contains no demo markers and renders honest empty state", () => {
    const html = renderToString(React.createElement(AccountPortalView));
    expect(html).toContain("You have no active tour bookings yet");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("TourDetailView in production contains no demo markers and renders honest empty/not-found state", () => {
    const html = renderToString(React.createElement(TourDetailView));
    expect(html).toContain("Tour Booking Not Found");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("AdminOverviewView in production contains no demo markers and renders honest empty states", () => {
    const html = renderToString(React.createElement(AdminOverviewView));
    expect(html).toContain("No active fleet movements currently dispatched");
    expect(html).toContain("No live hotel allotments pending confirmation");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("AdminRailwayView in production contains no demo markers and renders honest empty state", () => {
    const html = renderToString(React.createElement(AdminRailwayView));
    expect(html).toContain("No Train Bookings in Railway Queue");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("AdminInfluencersView in production contains no demo markers and renders honest empty state", () => {
    const html = renderToString(React.createElement(AdminInfluencersView));
    expect(html).toContain("No Creator Affiliates Registered Yet");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("AdminStatisticsView in production contains no demo markers and renders honest empty state", () => {
    const html = renderToString(React.createElement(AdminStatisticsView));
    expect(html).toContain("No Financial Settlement Records");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("PartnerHotelView in production contains no demo markers and renders honest empty state", () => {
    const html = renderToString(React.createElement(PartnerHotelView));
    expect(html).toContain("No Pending Guest Arrivals");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("PartnerVehicleView in production contains no demo markers and renders honest empty state", () => {
    const html = renderToString(React.createElement(PartnerVehicleView));
    expect(html).toContain("No Active Chauffeur Duties");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("InfluencerPortalView in production contains no demo markers and renders honest empty state", () => {
    const html = renderToString(React.createElement(InfluencerPortalView));
    expect(html).toContain("No Attributed Bookings Yet");
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("FeedbackView in production contains no demo markers", () => {
    const html = renderToString(
      React.createElement(FeedbackView, { bookingId: "PL-2026-0001" })
    );
    for (const marker of DEMO_MARKERS) {
      expect(html).not.toContain(marker);
    }
  });

  it("Development mode displays DEV_ONLY markers on demo views", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    const railwayHtml = renderToString(React.createElement(AdminRailwayView));
    expect(railwayHtml).toContain("DEV_ONLY");
    const influencersHtml = renderToString(React.createElement(AdminInfluencersView));
    expect(influencersHtml).toContain("DEV_ONLY");
    const hotelHtml = renderToString(React.createElement(PartnerHotelView));
    expect(hotelHtml).toContain("DEV_ONLY");
    const vehicleHtml = renderToString(React.createElement(PartnerVehicleView));
    expect(vehicleHtml).toContain("DEV_ONLY");
    const styleguideHtml = renderToString(React.createElement(AdminStyleguideView));
    expect(styleguideHtml).toContain("DEV_ONLY");
  });
});
