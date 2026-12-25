import type { Metadata } from 'next';
import { CheckoutClient } from '@/components/showcase/CheckoutClient';

export const metadata: Metadata = {
  title: "Checkout · D'furn",
  description: "Verify pincode serviceability, select crew installation window, and complete payment.",
};

export default function ShowcaseCheckoutPage() {
  return <CheckoutClient />;
}
