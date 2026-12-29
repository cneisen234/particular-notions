// The shop's settings, changed in Pilot Light. Types only, so the browser can use them too.

export type DeliveryArea = {
  state: string;
  cities: string[];
  /** In the same order as `cities`. */
  zips: string[];
};

export type PickupLocation = {
  /** Short label shown at checkout, e.g. "Pickup at our house". */
  label: string;
  addressLine: string;
  city: string;
  state: string;
  zip: string;
};

export type ShopConfig = {
  acceptingOrders: boolean;
  pausedMessage: string;
  deliveryFeeCents: number;
  freeDeliveryThresholdCents: number;
  /** Card surcharge in basis points (300 = 3%) of subtotal + delivery fee; none for cash. */
  cardSurchargeBps: number;
  /** Orders at/after this hour (0-23, local) roll to the day after next. */
  orderCutoffHour: number;
  timeZone: string;
  /** Advance notice (hours) an order needs, unless a product needs more. */
  defaultLeadTimeHours: number;
  pickup: PickupLocation;
  delivery: DeliveryArea;
  payments: { card: boolean; cash: boolean };
  /** For each loaf. */
  slicingFeeCents: number;
};
