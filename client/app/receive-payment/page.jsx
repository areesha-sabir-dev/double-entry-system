import { redirect } from "next/navigation"

// Payments are received from the Invoices page ("Receive Payment" on an unpaid invoice).
// This old page called an API that no longer exists, so it now sends people there.
export default function ReceivePaymentPage() {
  redirect("/invoices")
}
