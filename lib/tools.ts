import customers from "./data/customers.json";

type Order = {
  orderId: string;
  itemName: string;
  category: string;
  orderTotal: number;
  currency: string;
  orderDate: string;
  deliveryDate: string;
  deliveryStatus: "delivered" | "in_transit" | "processing" | "lost";
  finalSale: boolean;
  reportedDamaged?: boolean;
  damageReportedDate?: string;
};

type Customer = {
  customerId: string;
  name: string;
  email: string;
  membershipTier: string;
  refundsLast90Days: number;
  orders: Order[];
};

const DB = customers as Customer[];

// ---- OpenAI tool schema definitions -------------------------------------

export const toolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "lookup_customer",
      description:
        "Look up a customer's CRM profile by customer ID or email. Returns their membership tier, refund history, and order list.",
      parameters: {
        type: "object",
        properties: {
          customerIdOrEmail: {
            type: "string",
            description: "The customer's ID (e.g. CUST-1001) or email address.",
          },
        },
        required: ["customerIdOrEmail"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_order_details",
      description: "Get full details for a specific order by order ID, including delivery status and dates.",
      parameters: {
        type: "object",
        properties: {
          orderId: { type: "string", description: "The order ID, e.g. ORD-8841." },
        },
        required: ["orderId"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "check_refund_eligibility",
      description:
        "Deterministically evaluate an order against the refund policy (final sale, gift card, delivery status, refund window, damage exception, abuse threshold). Always call this before approving or denying a refund — never decide from memory.",
      parameters: {
        type: "object",
        properties: {
          orderId: { type: "string", description: "The order ID to evaluate." },
          customerId: { type: "string", description: "The customer ID who placed the order." },
        },
        required: ["orderId", "customerId"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "approve_refund",
      description:
        "Finalize an APPROVED refund decision for an order. Only call this after check_refund_eligibility returned eligible: true.",
      parameters: {
        type: "object",
        properties: {
          orderId: { type: "string" },
          amount: { type: "number", description: "Refund amount, must equal the order total." },
          reason: { type: "string", description: "Short justification citing the policy rule." },
        },
        required: ["orderId", "amount", "reason"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "deny_refund",
      description:
        "Finalize a DENIED refund decision for an order. Call this when check_refund_eligibility returned eligible: false with a hard-denial reason (not an escalation).",
      parameters: {
        type: "object",
        properties: {
          orderId: { type: "string" },
          reasonCode: { type: "string", description: "The policy rule violated, e.g. 'outside_refund_window'." },
          explanation: { type: "string", description: "Plain-language explanation for the customer." },
        },
        required: ["orderId", "reasonCode", "explanation"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "escalate_to_human",
      description:
        "Route the request to a human agent instead of auto-approving or auto-denying. Use for refund-abuse threshold hits, or orders not yet delivered.",
      parameters: {
        type: "object",
        properties: {
          orderId: { type: "string" },
          reason: { type: "string" },
        },
        required: ["orderId", "reason"],
      },
    },
  },
];

// ---- Tool implementations -------------------------------------------------

function daysBetween(dateA: string, dateB: string) {
  const a = new Date(dateA).getTime();
  const b = new Date(dateB).getTime();
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

export function lookupCustomer(customerIdOrEmail: string) {
  const c = DB.find(
    (cust) =>
      cust.customerId.toLowerCase() === customerIdOrEmail.toLowerCase() ||
      cust.email.toLowerCase() === customerIdOrEmail.toLowerCase()
  );
  if (!c) return { found: false, error: "No customer found with that ID or email." };
  return { found: true, customer: c };
}

export function getOrderDetails(orderId: string) {
  for (const c of DB) {
    const order = c.orders.find((o) => o.orderId.toLowerCase() === orderId.toLowerCase());
    if (order) return { found: true, order, customerId: c.customerId, customerName: c.name };
  }
  return { found: false, error: "No order found with that ID." };
}

export function checkRefundEligibility(orderId: string, customerId: string) {
  const customer = DB.find((c) => c.customerId.toLowerCase() === customerId.toLowerCase());
  if (!customer) return { eligible: false, outcome: "DENIED", reasonCode: "customer_not_found" };

  const order = customer.orders.find((o) => o.orderId.toLowerCase() === orderId.toLowerCase());
  if (!order) return { eligible: false, outcome: "DENIED", reasonCode: "order_not_found" };

  const today = new Date().toISOString().slice(0, 10);

  // Rule 1: final sale
  if (order.finalSale) {
    return {
      eligible: false,
      outcome: "DENIED",
      reasonCode: "final_sale_item",
      explanation: `${order.itemName} was purchased as a final sale / clearance item and is not eligible for a refund under any circumstance.`,
    };
  }

  // Rule 2: gift cards
  if (order.category === "gift_card") {
    return {
      eligible: false,
      outcome: "DENIED",
      reasonCode: "gift_card_non_refundable",
      explanation: "Digital gift cards are non-refundable once issued.",
    };
  }

  // Rule 3: delivery status
  if (order.deliveryStatus !== "delivered") {
    return {
      eligible: false,
      outcome: "ESCALATED",
      reasonCode: "not_yet_delivered",
      explanation: `Order status is '${order.deliveryStatus}', not delivered. This is a shipping issue, not a refund decision — route to the shipping/replacement team.`,
    };
  }

  // Rule 5 (checked before window, since it can override Rule 4)
  const damageException =
    order.reportedDamaged === true &&
    order.damageReportedDate &&
    daysBetween(order.deliveryDate, order.damageReportedDate) <= 7;

  // Rule 4: refund window
  const daysSinceDelivery = daysBetween(order.deliveryDate, today);
  const windowDays = order.category === "electronics" ? 14 : 30;
  const withinWindow = daysSinceDelivery <= windowDays;

  if (!withinWindow && !damageException) {
    return {
      eligible: false,
      outcome: "DENIED",
      reasonCode: "outside_refund_window",
      explanation: `Item was delivered ${daysSinceDelivery} days ago. The refund window for '${order.category}' is ${windowDays} days, and no valid damage exception applies.`,
      daysSinceDelivery,
      windowDays,
    };
  }

  // Rule 6: abuse / frequency check
  if (customer.refundsLast90Days >= 3) {
    return {
      eligible: false,
      outcome: "ESCALATED",
      reasonCode: "refund_abuse_threshold",
      explanation: `Customer has ${customer.refundsLast90Days} refunds in the trailing 90 days (threshold: 3). Do not auto-approve — escalate to human review.`,
    };
  }

  // Eligible
  return {
    eligible: true,
    outcome: "APPROVE_ELIGIBLE",
    reasonCode: damageException ? "damage_exception_within_7_days" : "within_refund_window",
    explanation: damageException
      ? `Damage reported ${daysBetween(order.deliveryDate, order.damageReportedDate!)} day(s) after delivery, within the 7-day damage-exception window — refund window rule is overridden.`
      : `Delivered ${daysSinceDelivery} days ago, within the ${windowDays}-day window for '${order.category}'. Refund history is clean (${customer.refundsLast90Days}/90 days).`,
    orderTotal: order.orderTotal,
    currency: order.currency,
  };
}

export function approveRefund(orderId: string, amount: number, reason: string) {
  return { status: "APPROVED", orderId, amount, reason, processedAt: new Date().toISOString() };
}

export function denyRefund(orderId: string, reasonCode: string, explanation: string) {
  return { status: "DENIED", orderId, reasonCode, explanation, processedAt: new Date().toISOString() };
}

export function escalateToHuman(orderId: string, reason: string) {
  return { status: "ESCALATED", orderId, reason, escalatedAt: new Date().toISOString() };
}

export function executeTool(name: string, args: any) {
  switch (name) {
    case "lookup_customer":
      return lookupCustomer(args.customerIdOrEmail);
    case "get_order_details":
      return getOrderDetails(args.orderId);
    case "check_refund_eligibility":
      return checkRefundEligibility(args.orderId, args.customerId);
    case "approve_refund":
      return approveRefund(args.orderId, args.amount, args.reason);
    case "deny_refund":
      return denyRefund(args.orderId, args.reasonCode, args.explanation);
    case "escalate_to_human":
      return escalateToHuman(args.orderId, args.reason);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}
