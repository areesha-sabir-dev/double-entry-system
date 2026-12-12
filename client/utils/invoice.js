// Payment is tracked in paymentStatus; invoice.status follows the order's progress.
// Invoices created before paymentStatus existed recorded payment as status "Paid".
export const isInvoicePaid = (invoice) =>
  invoice.paymentStatus ? invoice.paymentStatus === "Paid" : invoice.status === "Paid";

// Money still to be collected: unpaid and not cancelled.
export const isInvoiceOutstanding = (invoice) =>
  !isInvoicePaid(invoice) && invoice.status !== "Cancelled";
