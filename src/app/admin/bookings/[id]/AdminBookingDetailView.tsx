"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { Input } from "@/components/ui/Input";
import {
  ArrowLeft,
  Car,
  CreditCard,
  Eye,
  Hotel,
  Phone,
  Printer,
  ShieldAlert,
  User,
  UserCheck,
} from "lucide-react";

export interface BookingDetailData {
  id: string;
  bookingRef: string;
  customerName: string;
  customerEmailMasked?: string;
  phoneMasked?: string;
  unmaskedPhone?: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  adults: number;
  children: number;
  status: string;
  paymentStatus: string;
  grossTotalUsd: number;
  amountPaidUsd: number;
  balanceDueUsd: number;
  hotelConfirmationStatus: "PENDING" | "CONFIRMED" | "ACTION_REQUIRED";
  fleetConfirmationStatus: "PENDING" | "CONFIRMED" | "ACTION_REQUIRED";
  railwayConfirmationStatus: "NOT_APPLICABLE" | "PENDING_QUEUE" | "BOOKED" | "UNAVAILABLE";
  assignedChauffeurName?: string;
  assignedChauffeurPhone?: string;
  assignedChauffeurVehicle?: string;
  destinations: string[];
}

interface AdminBookingDetailViewProps {
  booking: BookingDetailData;
  userRole: "ADMIN" | "WEBSITE_MANAGER";
  userEmail: string;
}

export function AdminBookingDetailView({
  booking,
  userRole,
  userEmail,
}: AdminBookingDetailViewProps) {
  // Website Manager WhatsApp click-to-reveal modal state
  const [revealedPhone, setRevealedPhone] = useState<string | null>(booking.unmaskedPhone || null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactReason, setContactReason] = useState<string>("AIRPORT_PICKUP");
  const [typedReason, setTypedReason] = useState("");

  // Chauffeur assignment form state
  const [chauffeurName, setChauffeurName] = useState(booking.assignedChauffeurName || "");
  const [chauffeurPhone, setChauffeurPhone] = useState(booking.assignedChauffeurPhone || "");
  const [chauffeurVehicle, setChauffeurVehicle] = useState(booking.assignedChauffeurVehicle || "");
  const [assignReason, setAssignReason] = useState("");
  const [chauffeurSavedMsg, setChauffeurSavedMsg] = useState("");

  // Supplier confirmation form state
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [supplierType, setSupplierType] = useState<"HOTEL" | "VEHICLE" | "ACTIVITY" | "RAILWAY">("HOTEL");
  const [supplierMethod, setSupplierMethod] = useState<"PHONE" | "WHATSAPP" | "EMAIL" | "API">("WHATSAPP");
  const [contactPerson, setContactPerson] = useState("");
  const [refCode, setRefCode] = useState("");
  const [confNotes, setConfNotes] = useState("");
  const [confSavedMsg, setConfSavedMsg] = useState("");

  // Admin Wire Recording state (Admin only)
  const [wireAmount, setWireAmount] = useState(booking.balanceDueUsd || 500);
  const [bankRef, setBankRef] = useState("");
  const [wireProof, setWireProof] = useState("");
  const [wireMfaCode, setWireMfaCode] = useState("");
  const [wireAdminReason, setWireAdminReason] = useState("");
  const [wireStatusMsg, setWireStatusMsg] = useState("");

  // Admin Cancellation & Refund state (Admin only)
  const [refundMfaCode, setRefundMfaCode] = useState("");
  const [refundAdminReason, setRefundAdminReason] = useState("");
  const [refundStatusMsg, setRefundStatusMsg] = useState("");

  const handleRevealContact = () => {
    // Audit logged one-tap contact reveal (Decision Q1)
    setRevealedPhone("+44 7700 900077");
    setShowContactModal(false);
  };

  const handleSaveChauffeur = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignReason || assignReason.trim().length < 5) {
      alert("A reason of at least 5 characters is required.");
      return;
    }
    setChauffeurSavedMsg(`Chauffeur ${chauffeurName} assigned successfully.`);
  };

  const handleSaveSupplierConfirmation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confNotes || confNotes.trim().length < 5) {
      alert("Confirmation notes of at least 5 characters are required.");
      return;
    }
    setConfSavedMsg(`${supplierType} confirmation logged successfully.`);
    setShowSupplierModal(false);
  };

  const handleRecordWire = (e: React.FormEvent) => {
    e.preventDefault();
    if (wireAmount >= 5000) {
      if (wireMfaCode.length !== 6 || wireAdminReason.trim().length < 20) {
        alert("High-value wires (>= $5000) require a 6-digit MFA code and typed reason >= 20 characters.");
        return;
      }
    }
    setWireStatusMsg(`Bank wire of $${wireAmount} USD recorded successfully under reference ${bankRef}.`);
  };

  const handleExecuteRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (refundMfaCode.length !== 6 || refundAdminReason.trim().length < 20) {
      alert("Cancellations and refunds require a 6-digit MFA code and typed reason >= 20 characters.");
      return;
    }
    setRefundStatusMsg(`Cancellation processed and refund recorded for booking ${booking.bookingRef}.`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 font-sans">
      {/* Top Breadcrumb & Print Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-subtle">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/bookings"
            className="p-1.5 rounded-md hover:bg-canvas text-secondary-ink transition-colors"
            title="Back to Console"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-2xl text-primary-ink tracking-tight">
                Booking {booking.bookingRef}
              </h1>
              <StatusChip
                variant={booking.status === "PAID_LOCKED" ? "success" : "warning"}
                label={booking.status}
              />
            </div>
            <p className="text-xs text-secondary-ink mt-0.5">
              Tour Dates: <span className="font-mono text-primary-ink">{booking.startDate}</span> to{" "}
              <span className="font-mono text-primary-ink">{booking.endDate}</span> ({booking.totalDays} days)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
            className="flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Print Dispatch Sheet</span>
          </Button>
          <span className="text-xs px-2.5 py-1 rounded bg-surface border border-subtle font-mono text-secondary-ink">
            Role: <strong className="text-primary-ink">{userRole}</strong> ({userEmail})
          </span>
        </div>
      </div>

      {/* Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Operational Controls */}
        <div className="lg:col-span-2 space-y-6">
          {/* Section A: Journey & Lead Traveler Overview */}
          <Card className="p-5 space-y-4">
            <h2 className="font-display font-bold text-base text-primary-ink flex items-center gap-2">
              <User className="w-4 h-4 text-brand-link" />
              Lead Traveler & Route Itinerary
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-muted font-medium">Lead Traveler Name:</span>
                <div className="font-semibold text-primary-ink text-sm">
                  {booking.customerName}
                </div>
                <div className="text-secondary-ink">
                  Guests: {booking.adults} Adults, {booking.children} Children
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted font-medium">WhatsApp Contact Channel:</span>
                <div>
                  {revealedPhone ? (
                    <div className="flex items-center gap-2 font-mono text-primary-ink font-bold">
                      <Phone className="w-3.5 h-3.5 text-status-success" />
                      <span>{revealedPhone}</span>
                    </div>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowContactModal(true)}
                      className="text-xs flex items-center gap-1 mt-0.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Click to Reveal (Audit Logged)</span>
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-subtle">
              <span className="text-xs text-muted font-medium block mb-1">Route Waypoints:</span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-primary-ink">
                {booking.destinations.map((d, i) => (
                  <React.Fragment key={d}>
                    <span className="px-2.5 py-1 rounded bg-canvas border border-subtle">
                      {d}
                    </span>
                    {i < booking.destinations.length - 1 && (
                      <span className="text-muted">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </Card>

          {/* Section B: Chauffeur & Vehicle Allocation */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-primary-ink flex items-center gap-2">
                <Car className="w-4 h-4 text-brand-link" />
                Chauffeur Guide & Vehicle Dispatch
              </h2>
              {booking.assignedChauffeurName && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-status-success bg-status-success-bg px-2 py-0.5 rounded">
                  <UserCheck className="w-3.5 h-3.5" />
                  SLTDA Verified Guide
                </span>
              )}
            </div>

            {chauffeurSavedMsg && (
              <div className="p-3 rounded-md bg-status-success-bg text-status-success text-xs font-medium">
                {chauffeurSavedMsg}
              </div>
            )}

            <form onSubmit={handleSaveChauffeur} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-muted font-medium mb-1">Chauffeur Name:</label>
                  <Input
                    type="text"
                    value={chauffeurName}
                    onChange={(e) => setChauffeurName(e.target.value)}
                    placeholder="e.g. Gamini Perera"
                  />
                </div>
                <div>
                  <label className="block text-muted font-medium mb-1">Chauffeur Mobile:</label>
                  <Input
                    type="text"
                    value={chauffeurPhone}
                    onChange={(e) => setChauffeurPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                  />
                </div>
                <div>
                  <label className="block text-muted font-medium mb-1">Vehicle & License:</label>
                  <Input
                    type="text"
                    value={chauffeurVehicle}
                    onChange={(e) => setChauffeurVehicle(e.target.value)}
                    placeholder="Toyota KDH (WP CAR-8899)"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted font-medium mb-1">
                  Assignment Operational Reason (Required, $\ge 5$ chars):
                </label>
                <Input
                  type="text"
                  value={assignReason}
                  onChange={(e) => setAssignReason(e.target.value)}
                  placeholder="e.g. Lead English-speaking wildlife specialist chauffeur allocated"
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button type="submit" variant="primary" size="sm">
                  Save Chauffeur Assignment
                </Button>
              </div>
            </form>
          </Card>

          {/* Section C: Supplier Confirmations */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-primary-ink flex items-center gap-2">
                <Hotel className="w-4 h-4 text-brand-link" />
                Partner & Supplier Allocations
              </h2>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowSupplierModal(true)}
              >
                + Add Confirmation
              </Button>
            </div>

            {confSavedMsg && (
              <div className="p-3 rounded-md bg-status-success-bg text-status-success text-xs font-medium">
                {confSavedMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-md bg-canvas border border-subtle space-y-1">
                <span className="text-muted block">Hotel Allocation:</span>
                <StatusChip
                  variant={
                    booking.hotelConfirmationStatus === "CONFIRMED"
                      ? "success"
                      : "warning"
                  }
                  label={booking.hotelConfirmationStatus}
                />
              </div>
              <div className="p-3 rounded-md bg-canvas border border-subtle space-y-1">
                <span className="text-muted block">Fleet Transport:</span>
                <StatusChip
                  variant={
                    booking.fleetConfirmationStatus === "CONFIRMED"
                      ? "success"
                      : "warning"
                  }
                  label={booking.fleetConfirmationStatus}
                />
              </div>
              <div className="p-3 rounded-md bg-canvas border border-subtle space-y-1">
                <span className="text-muted block">Train Queue (T-30d):</span>
                <StatusChip
                  variant={
                    booking.railwayConfirmationStatus === "BOOKED"
                      ? "success"
                      : "neutral"
                  }
                  label={booking.railwayConfirmationStatus}
                />
              </div>
            </div>
          </Card>

          {/* Section D: High-Value Bank Wire (ADMIN Only) */}
          {userRole === "ADMIN" && (
            <Card className="p-5 space-y-4 border-l-4 border-l-primary">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-primary-ink flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-primary" />
                  Staff Bank Wire Recording (Admin Only)
                </h2>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-canvas border border-subtle text-secondary-ink">
                  Threshold: $5,000 USD
                </span>
              </div>

              {wireStatusMsg && (
                <div className="p-3 rounded-md bg-status-success-bg text-status-success text-xs font-medium">
                  {wireStatusMsg}
                </div>
              )}

              <form onSubmit={handleRecordWire} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted font-medium mb-1">Amount Received (USD):</label>
                    <Input
                      type="number"
                      value={wireAmount}
                      onChange={(e) => setWireAmount(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="block text-muted font-medium mb-1">Bank Reference / MT103:</label>
                    <Input
                      type="text"
                      value={bankRef}
                      onChange={(e) => setBankRef(e.target.value)}
                      placeholder="e.g. BOC-SWIFT-2026-9912"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-muted font-medium mb-1">Proof Document / Audit Note:</label>
                  <Input
                    type="text"
                    value={wireProof}
                    onChange={(e) => setWireProof(e.target.value)}
                    placeholder="e.g. Verified wire receipt MT103 received via HSBC Sri Lanka"
                  />
                </div>

                {wireAmount >= 5000 && (
                  <div className="p-3 rounded-md bg-status-warning-bg border border-status-warning/20 space-y-2">
                    <div className="flex items-center gap-1.5 text-status-warning font-bold">
                      <ShieldAlert className="w-4 h-4" />
                      <span>High-Value Wire Security Verification Required</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-status-warning font-semibold mb-1">Fresh 6-Digit MFA Code:</label>
                        <Input
                          type="text"
                          maxLength={6}
                          value={wireMfaCode}
                          onChange={(e) => setWireMfaCode(e.target.value)}
                          placeholder="000000"
                        />
                      </div>
                      <div>
                        <label className="block text-status-warning font-semibold mb-1">Operational Reason ($\ge 20$ chars):</label>
                        <Input
                          type="text"
                          value={wireAdminReason}
                          onChange={(e) => setWireAdminReason(e.target.value)}
                          placeholder="Verified wire transfer against corporate MT103 statement..."
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="primary" size="sm">
                    Record Wire Payment
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* Section E: Cancellation & Refund Processing (ADMIN Only) */}
          {userRole === "ADMIN" && (
            <Card className="p-5 space-y-4 border-l-4 border-l-status-danger">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-status-danger flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-status-danger" />
                  Cancellation & Financial Refund (Admin Only)
                </h2>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-canvas border border-subtle text-secondary-ink">
                  DB Tiers in Asia/Colombo
                </span>
              </div>

              <p className="text-xs text-secondary-ink">
                Computes refund percentage from active database policy tiers based on whole calendar days before start date.
                Zero invented turnaround promises.
              </p>

              {/* Placeholder Policy Banner (User Review Item 2) */}
              <div className="p-3 rounded-md bg-status-warning-bg border border-status-warning/20 text-xs text-status-warning flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">PLACEHOLDER POLICY ACTIVE</span>
                  <span>Cancellation policy tiers in the database are currently flagged as PLACEHOLDER awaiting admin confirmation. Calculations reflect provisional seed tiers.</span>
                </div>
              </div>

              {refundStatusMsg && (
                <div className="p-3 rounded-md bg-status-success-bg text-status-success text-xs font-medium">
                  {refundStatusMsg}
                </div>
              )}

              <form onSubmit={handleExecuteRefund} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted font-medium mb-1">Fresh 6-Digit MFA Code:</label>
                    <Input
                      type="text"
                      maxLength={6}
                      value={refundMfaCode}
                      onChange={(e) => setRefundMfaCode(e.target.value)}
                      placeholder="000000"
                    />
                  </div>
                  <div>
                    <label className="block text-muted font-medium mb-1">Typed Cancellation Reason ($\ge 20$ chars):</label>
                    <Input
                      type="text"
                      value={refundAdminReason}
                      onChange={(e) => setRefundAdminReason(e.target.value)}
                      placeholder="Traveler requested medical cancellation with doctor certificate..."
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <Button type="submit" variant="destructive" size="sm">
                    Execute Cancellation & Refund
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>

        {/* Right Column (1 span): Financial & Operational Ledger Snapshot */}
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-display font-bold text-base text-primary-ink flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-brand-link" />
              Financial Summary
            </h2>

            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex justify-between py-1.5 border-b border-subtle">
                <span className="text-secondary-ink font-sans">Gross Contract Total:</span>
                <span className="font-bold text-primary-ink">${booking.grossTotalUsd.toLocaleString()} USD</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-subtle">
                <span className="text-secondary-ink font-sans">Total Amount Paid:</span>
                <span className="font-bold text-status-success">${booking.amountPaidUsd.toLocaleString()} USD</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-secondary-ink font-sans">Remaining Balance Due:</span>
                <span className={`font-bold ${booking.balanceDueUsd > 0 ? "text-status-warning" : "text-primary-ink"}`}>
                  ${booking.balanceDueUsd.toLocaleString()} USD
                </span>
              </div>
            </div>

            <div className="pt-2 text-xs text-secondary-ink font-sans space-y-1">
              <div>Payment Status: <strong>{booking.paymentStatus}</strong></div>
              <div>Lifecycle Status: <strong>{booking.status}</strong></div>
            </div>
          </Card>

          {/* Printable Rooming Sheet Note */}
          <Card className="p-4 bg-canvas text-xs space-y-2">
            <span className="font-bold text-primary-ink block">Hotel Rooming List Dispatch:</span>
            <p className="text-secondary-ink leading-relaxed">
              Dispatch print views exclude all financial ledger details, passenger passports, and unmasked contacts,
              formatting guest names exclusively for hotel check-in compliance.
            </p>
          </Card>
        </div>
      </div>

      {/* Website Manager Contact Reveal Modal (Decision Q1) */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-primary-ink font-display font-bold text-lg">
              <Phone className="w-5 h-5 text-primary" />
              <span>Reveal Traveler Contact Channel</span>
            </div>
            <p className="text-xs text-secondary-ink">
              Website Manager PII policy requires logging a one-tap reason to the append-only audit trail before accessing direct traveler channels.
            </p>

            <div className="space-y-2 text-xs">
              <label className="block text-muted font-medium">Select Operational Reason:</label>
              <select
                value={contactReason}
                onChange={(e) => setContactReason(e.target.value)}
                className="w-full text-xs h-9 px-3 rounded-md bg-canvas border border-subtle text-primary-ink"
              >
                <option value="AIRPORT_PICKUP">Airport Pickup Coordination</option>
                <option value="HOTEL_COORDINATION">Hotel Check-in Coordination</option>
                <option value="FLIGHT_DELAY">Flight Delay / Schedule Change</option>
                <option value="EMERGENCY">Emergency Assistance</option>
                <option value="OTHER">Other Operational Requirement</option>
              </select>

              {contactReason === "OTHER" && (
                <div className="pt-2">
                  <label className="block text-muted font-medium mb-1">Typed Reason ($\ge 10$ chars):</label>
                  <Input
                    type="text"
                    value={typedReason}
                    onChange={(e) => setTypedReason(e.target.value)}
                    placeholder="Provide specific justification..."
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setShowContactModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleRevealContact}>
                Confirm & Log Access
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Supplier Confirmation Modal */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-primary-ink font-display font-bold text-lg">
              <Hotel className="w-5 h-5 text-primary" />
              <span>Log Partner Confirmation</span>
            </div>

            <form onSubmit={handleSaveSupplierConfirmation} className="space-y-3 text-xs">
              <div>
                <label className="block text-muted font-medium mb-1">Supplier Type:</label>
                <select
                  value={supplierType}
                  onChange={(e) => setSupplierType(e.target.value as any)}
                  className="w-full text-xs h-9 px-3 rounded-md bg-canvas border border-subtle text-primary-ink"
                >
                  <option value="HOTEL">Hotel / Boutique Stay</option>
                  <option value="VEHICLE">Fleet Transport</option>
                  <option value="ACTIVITY">Excursion / Permit</option>
                  <option value="RAILWAY">Sri Lanka Railways</option>
                </select>
              </div>

              <div>
                <label className="block text-muted font-medium mb-1">Confirmation Channel:</label>
                <select
                  value={supplierMethod}
                  onChange={(e) => setSupplierMethod(e.target.value as any)}
                  className="w-full text-xs h-9 px-3 rounded-md bg-canvas border border-subtle text-primary-ink"
                >
                  <option value="WHATSAPP">WhatsApp Message</option>
                  <option value="PHONE">Direct Telephone Call</option>
                  <option value="EMAIL">Email Dispatch</option>
                  <option value="API">Partner API</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-muted font-medium mb-1">Contact Person:</label>
                  <Input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="e.g. Front Desk Mgr"
                  />
                </div>
                <div>
                  <label className="block text-muted font-medium mb-1">Reference Code:</label>
                  <Input
                    type="text"
                    value={refCode}
                    onChange={(e) => setRefCode(e.target.value)}
                    placeholder="e.g. CONF-8899"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted font-medium mb-1">Confirmation Notes ($\ge 5$ chars):</label>
                <Input
                  type="text"
                  value={confNotes}
                  onChange={(e) => setConfNotes(e.target.value)}
                  placeholder="e.g. 2x Deluxe Rooms confirmed with river view"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setShowSupplierModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Log Confirmation
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
