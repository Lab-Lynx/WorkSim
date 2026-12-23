export type PaymentResultStatus = 'pass_started' | 'approved' | 'rejected' | 'under_review';

export interface PaymentResultEmailProps {
  status: PaymentResultStatus;
  reason?: string;
  passDurationDays?: number;
  billingUrl?: string;
  supportEmail?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export const renderPaymentResultEmail = ({
  status,
  reason,
  passDurationDays = 30,
  billingUrl,
  supportEmail,
}: PaymentResultEmailProps): RenderedEmail => {
  const safeBillingUrl = billingUrl ? escapeHtml(billingUrl) : '/billing';

  let subject = '';
  let headline = '';
  let messageText = '';
  let messageHtml = '';

  switch (status) {
    case 'pass_started': {
      subject = 'Your WorkSim practice pass is now active';
      headline = 'Practice Pass Started!';
      messageText = `Your WorkSim practice pass has started and is active for ${passDurationDays} days. You now have full access to real-world simulation tickets, AI mentor feedback, and evaluations.`;
      messageHtml = `<p>Your WorkSim practice pass has started and is active for <strong>${passDurationDays} days</strong>.</p><p>You now have full access to simulation tickets, AI mentor guidance, and evaluations.</p>`;
      break;
    }
    case 'approved': {
      subject = 'Payment approved — your WorkSim pass is ready';
      headline = 'Payment Approved';
      messageText = `Your payment has been successfully approved! Your WorkSim access has been updated and your pass is active.`;
      messageHtml = `<p>Your payment has been successfully approved! Your WorkSim access has been updated and your pass is active.</p>`;
      break;
    }
    case 'rejected': {
      subject = 'Payment could not be approved';
      headline = 'Payment Verification Failed';
      const safeReason = reason ? escapeHtml(reason) : 'Payment details could not be verified.';
      messageText = `Your payment could not be approved. Reason: ${reason ?? 'Payment details could not be verified.'}\n\nYou can review your payment history or submit a new payment attempt at: ${safeBillingUrl}`;
      if (supportEmail) messageText += `\n\nIf you think this is a mistake, write to ${supportEmail}.`;
      messageHtml = `<p>We were unable to verify and approve your payment.</p><div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 12px 16px; margin: 20px 0; border-radius: 0 4px 4px 0; font-size: 14px; color: #991b1b;"><strong>Reason:</strong> ${safeReason}</div><p>You can review your payment details or try submitting again by visiting your <a href="${safeBillingUrl}">Billing page</a>.</p>`;
      if (supportEmail) messageHtml += `<p>If you think this is a mistake, write to ${escapeHtml(supportEmail)}.</p>`;
      break;
    }
    case 'under_review': {
      subject = 'Your payment is under review';
      headline = 'Payment Under Review';
      messageText = `We have received your payment submission. An administrator is reviewing the transaction details and your pass will be activated as soon as it is confirmed.`;
      messageHtml = `<p>We have received your payment submission.</p><p>An administrator is currently reviewing the transaction details. Your pass will be automatically activated as soon as confirmation is complete.</p>`;
      break;
    }
  }

  const text = `Hello,\n\n${headline}\n\n${messageText}\n\nThank you for choosing WorkSim!`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; color: #111827; margin: 0; padding: 24px; }
    .container { max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; border: 1px solid #e5e7eb; padding: 32px; }
    h1 { font-size: 20px; font-weight: 600; color: #111827; margin-top: 0; }
    p { font-size: 15px; line-height: 1.5; color: #374151; margin-bottom: 20px; }
    .footer { margin-top: 32px; border-top: 1px solid #e5e7eb; padding-top: 16px; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${escapeHtml(headline)}</h1>
    ${messageHtml}
    <div class="footer">
      <p>This is an automated transactional notification regarding your WorkSim account.</p>
    </div>
  </div>
</body>
</html>`;

  return { subject, html, text };
};
