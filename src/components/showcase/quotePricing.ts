export interface QuoteLineInput {
  numericPrice: number;
  quantity: number;
  originalUnitPrice?: number;
}

export interface QuotePriceBreakdown {
  subtotal: number;
  originalSubtotal: number;
  setSavingsTotal: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  freeDeliveryRemaining: number;
  gstRate: number;
  gstAmount: number;
  grandTotal: number;
}

export interface LocationSuggestion {
  pincode: string;
  city: string;
  state: string;
  regionLabel: string;
  deliveryEta: string;
}

export type QuoteFieldName = 'name' | 'phone' | 'email' | 'pincode' | 'city' | 'address';

export interface FieldValidationResult {
  valid: boolean;
  message: string;
}

export const FREE_DELIVERY_THRESHOLD_INR = 50000;
export const STANDARD_DELIVERY_FEE_INR = 2500;
export const SHOWCASE_GST_RATE = 0.18;

export const INDIA_CITY_SUGGESTIONS: LocationSuggestion[] = [
  {
    pincode: '400001',
    city: 'Mumbai',
    state: 'Maharashtra',
    regionLabel: 'Mumbai · Fort / South Mumbai',
    deliveryEta: '5 - 7 business days',
  },
  {
    pincode: '400050',
    city: 'Mumbai',
    state: 'Maharashtra',
    regionLabel: 'Mumbai · Bandra West',
    deliveryEta: '5 - 7 business days',
  },
  {
    pincode: '411001',
    city: 'Pune',
    state: 'Maharashtra',
    regionLabel: 'Pune · Koregaon Park / Camp',
    deliveryEta: '5 - 7 business days',
  },
  {
    pincode: '454775',
    city: 'Pithampur / Kheda',
    state: 'Madhya Pradesh',
    regionLabel: 'Indore · Kheda Factory Belt',
    deliveryEta: '2 - 4 business days',
  },
  {
    pincode: '452001',
    city: 'Indore',
    state: 'Madhya Pradesh',
    regionLabel: 'Indore · Vijay Nagar / Central',
    deliveryEta: '2 - 4 business days',
  },
  {
    pincode: '560001',
    city: 'Bengaluru',
    state: 'Karnataka',
    regionLabel: 'Bengaluru · Indiranagar / MG Road',
    deliveryEta: '6 - 8 business days',
  },
  {
    pincode: '110001',
    city: 'New Delhi',
    state: 'Delhi NCR',
    regionLabel: 'Delhi NCR · Connaught Place',
    deliveryEta: '6 - 8 business days',
  },
  {
    pincode: '122002',
    city: 'Gurugram',
    state: 'Haryana',
    regionLabel: 'Delhi NCR · Golf Course Road',
    deliveryEta: '6 - 8 business days',
  },
  {
    pincode: '500033',
    city: 'Hyderabad',
    state: 'Telangana',
    regionLabel: 'Hyderabad · Jubilee Hills',
    deliveryEta: '6 - 8 business days',
  },
  {
    pincode: '380015',
    city: 'Ahmedabad',
    state: 'Gujarat',
    regionLabel: 'Ahmedabad · Satellite / SG Highway',
    deliveryEta: '4 - 6 business days',
  },
  {
    pincode: '600001',
    city: 'Chennai',
    state: 'Tamil Nadu',
    regionLabel: 'Chennai · Nungambakkam / Adyar',
    deliveryEta: '7 - 9 business days',
  },
  {
    pincode: '403001',
    city: 'Panaji',
    state: 'Goa',
    regionLabel: 'Goa · Coastal Villa Delivery',
    deliveryEta: '6 - 8 business days',
  },
];

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function computeQuoteBreakdown(items: QuoteLineInput[]): QuotePriceBreakdown {
  const subtotal = items.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(item.quantity || 0));
    const price = Math.max(0, item.numericPrice || 0);
    return sum + price * qty;
  }, 0);

  const originalSubtotal = items.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(item.quantity || 0));
    const price = Math.max(0, item.originalUnitPrice ?? item.numericPrice ?? 0);
    return sum + price * qty;
  }, 0);

  const setSavingsTotal = Math.max(0, originalSubtotal - subtotal);

  if (subtotal === 0) {
    return {
      subtotal: 0,
      originalSubtotal: 0,
      setSavingsTotal: 0,
      deliveryFee: 0,
      freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_INR,
      freeDeliveryRemaining: FREE_DELIVERY_THRESHOLD_INR,
      gstRate: SHOWCASE_GST_RATE,
      gstAmount: 0,
      grandTotal: 0,
    };
  }

  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD_INR ? 0 : STANDARD_DELIVERY_FEE_INR;
  const freeDeliveryRemaining = Math.max(0, FREE_DELIVERY_THRESHOLD_INR - subtotal);
  const taxable = subtotal + deliveryFee;
  const gstAmount = Math.round(taxable * SHOWCASE_GST_RATE);
  const grandTotal = taxable + gstAmount;

  return {
    subtotal,
    originalSubtotal,
    setSavingsTotal,
    deliveryFee,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_INR,
    freeDeliveryRemaining,
    gstRate: SHOWCASE_GST_RATE,
    gstAmount,
    grandTotal,
  };
}

export function suggestLocations(query: string): LocationSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return INDIA_CITY_SUGGESTIONS.slice(0, 6);
  return INDIA_CITY_SUGGESTIONS.filter(
    (loc) =>
      loc.pincode.startsWith(q) ||
      loc.city.toLowerCase().includes(q) ||
      loc.state.toLowerCase().includes(q) ||
      loc.regionLabel.toLowerCase().includes(q)
  ).slice(0, 6);
}

export function validateQuoteField(
  field: QuoteFieldName,
  value: string
): FieldValidationResult {
  const trimmed = value.trim();

  switch (field) {
    case 'name': {
      if (trimmed.length < 2) {
        return { valid: false, message: 'Enter at least 2 characters for your name.' };
      }
      return { valid: true, message: 'Looks good' };
    }
    case 'phone': {
      const digits = trimmed.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) {
        return { valid: false, message: 'Enter a valid 10-digit mobile or +91 number.' };
      }
      return { valid: true, message: 'Valid WhatsApp / call number' };
    }
    case 'email': {
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
      if (!ok) {
        return { valid: false, message: 'Enter a valid email (e.g. name@studio.in).' };
      }
      return { valid: true, message: 'Valid email' };
    }
    case 'pincode': {
      if (!/^\d{6}$/.test(trimmed)) {
        return { valid: false, message: 'Enter a 6-digit Indian pincode.' };
      }
      return { valid: true, message: 'Serviceable pincode' };
    }
    case 'city': {
      if (trimmed.length < 2) {
        return { valid: false, message: 'Select or enter your city.' };
      }
      return { valid: true, message: 'City confirmed' };
    }
    case 'address': {
      if (trimmed.length < 5) {
        return { valid: false, message: 'Enter building, street, or locality.' };
      }
      return { valid: true, message: 'Delivery address captured' };
    }
  }
}
