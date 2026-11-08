import { describe, it, expect } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusChip } from "@/components/ui/StatusChip";
import { DotGrid } from "@/components/ui/DotGrid";

describe("Genesis Base Components Suite (Build Step 1)", () => {
  describe("Button Component", () => {
    it("renders primary button with filled brand color and white text (never --text)", () => {
      const html = renderToString(<Button variant="primary">Confirm Journey</Button>);
      expect(html).toContain("bg-brand-primary");
      expect(html).toContain("text-white");
      expect(html).not.toContain("text-primary-ink");
    });

    it("enforces minimum 44px height touch target for mobile viewports on all sizes", () => {
      const htmlSm = renderToString(<Button size="sm">Small Action</Button>);
      const htmlMd = renderToString(<Button size="md">Medium Action</Button>);
      const htmlLg = renderToString(<Button size="lg">Large Action</Button>);

      expect(htmlSm).toContain("min-h-[44px]");
      expect(htmlMd).toContain("min-h-[44px]");
      expect(htmlLg).toContain("min-h-[44px]");
    });

    it("renders destructive variant with semantic error tokens", () => {
      const html = renderToString(<Button variant="destructive">Cancel Reservation</Button>);
      expect(html).toContain("bg-status-error-bg");
      expect(html).toContain("text-status-error");
    });
  });

  describe("Card Component", () => {
    it("renders flat card with 1px border and 12px border radius (rounded-card)", () => {
      const html = renderToString(
        <Card>
          <h2>Tour Package</h2>
        </Card>
      );
      expect(html).toContain("bg-surface");
      expect(html).toContain("border-border-subtle");
      expect(html).toContain("rounded-card");
    });

    it("applies interactive hover lift classes when interactive prop is true", () => {
      const html = renderToString(
        <Card interactive>
          <h2>Clickable Journey Card</h2>
        </Card>
      );
      expect(html).toContain("hover:-translate-y-[2px]");
      expect(html).toContain("cursor-pointer");
    });
  });

  describe("Input and Select Components", () => {
    it("renders input with controls boundary token and 16px mobile text to prevent iOS zoom", () => {
      const html = renderToString(<Input label="Lead Traveler Full Name" placeholder="e.g. Eleanor Vance" />);
      expect(html).toContain("border-border-controls");
      expect(html).toContain("text-base md:text-sm");
      expect(html).toContain("rounded-input");
    });

    it("renders input with error state", () => {
      const html = renderToString(<Input label="Email" error="Invalid email address format" />);
      expect(html).toContain("border-status-error");
      expect(html).toContain("Invalid email address format");
    });

    it("renders select dropdown with matching boundary token and chevron indicator", () => {
      const html = renderToString(
        <Select label="Cabin Bags">
          <option value="1">1 Bag</option>
          <option value="2">2 Bags</option>
        </Select>
      );
      expect(html).toContain("border-border-controls");
      expect(html).toContain("text-base md:text-sm");
    });
  });

  describe("StatusChip Component", () => {
    it("renders pill-shaped chip (rounded-full) with icon and descriptive text", () => {
      const html = renderToString(<StatusChip label="Confirmed & Locked" status="CONFIRMED" />);
      expect(html).toContain("rounded-full");
      expect(html).toContain("bg-status-success-bg");
      expect(html).toContain("text-status-success-text");
      expect(html).toContain("Confirmed &amp; Locked");
    });

    it("renders warning status for pending review states", () => {
      const html = renderToString(<StatusChip label="Awaiting Payment" status="PENDING" />);
      expect(html).toContain("bg-status-warning-bg");
      expect(html).toContain("text-status-warning-text");
    });
  });

  describe("DotGrid Component", () => {
    it("renders decorative canvas container with aria-hidden=true", () => {
      const html = renderToString(<DotGrid />);
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain("<canvas");
    });
  });
});
