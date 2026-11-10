/**
 * Sequential Invoice and Receipt Engine (OPS-13)
 * Generates pro-forma, deposit receipts, and commercial tax invoices.
 * Formats sequential, gap-free invoice identifiers: INV-YYYY-000001
 */
import { getTodayColombo } from "@/lib/route-engine/date-utils";

export type InvoiceType = "PRO_FORMA" | "DEPOSIT_RECEIPT" | "FINAL_TAX_INVOICE";

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPriceUsd: number;
  totalUsd: number;
}

export interface InvoiceRecord {
  invoiceNumber: string;
  type: InvoiceType;
  bookingRef: string;
  issueDate: string; // YYYY-MM-DD in Asia/Colombo
  dueDate: string;
  customerName: string;
  customerCountry: string;
  items: InvoiceItem[];
  subtotalUsd: number;
  taxAmountUsd: number;
  totalAmountUsd: number;
  amountPaidUsd: number;
  balanceDueUsd: number;
  paymentMethod?: string;
  watermark?: string;
}

/**
 * Formats a sequential gap-free invoice number
 * Format: INV-YYYY-000001
 */
export function formatInvoiceNumber(year: number, sequenceNumber: number): string {
  const padded = sequenceNumber.toString().padStart(6, "0");
  return `INV-${year}-${padded}`;
}

/**
 * Builds a commercial tax invoice using Asia/Colombo calendar dates (ROUTE-06, QUAL-03)
 */
export function buildTaxInvoice(
  year: number,
  sequenceNumber: number,
  bookingRef: string,
  customerName: string,
  customerCountry: string,
  items: InvoiceItem[],
  taxRatePercent: number,
  amountPaidUsd: number
): InvoiceRecord {
  const subtotalUsd = items.reduce((acc, item) => acc + item.totalUsd, 0);
  const taxAmountUsd = Math.round((subtotalUsd * taxRatePercent) / 100);
  const totalAmountUsd = subtotalUsd + taxAmountUsd;
  const balanceDueUsd = Math.max(0, totalAmountUsd - amountPaidUsd);
  const todayColombo = getTodayColombo();

  return {
    invoiceNumber: formatInvoiceNumber(year, sequenceNumber),
    type: "FINAL_TAX_INVOICE",
    bookingRef,
    issueDate: todayColombo,
    dueDate: todayColombo,
    customerName,
    customerCountry,
    items,
    subtotalUsd,
    taxAmountUsd,
    totalAmountUsd,
    amountPaidUsd,
    balanceDueUsd,
    watermark: process.env.MOCK_MODE === "true" ? "SAMPLE: NOT A REAL BOOKING" : undefined,
  };
}
