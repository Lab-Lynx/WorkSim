export interface RenewalReminderEmailProps {
  currentPeriodEnd: Date;
  daysRemaining?: number;
  billingUrl?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export const renderRenewalReminderEmail = ({
  currentPeriodEnd,
  daysRemaining = 7,
  billingUrl = '/billing',
}: RenewalReminderEmailProps): RenderedEmail => {
  const subject = 'Your WorkSim pass ends soon. Renew to keep your access';
  const days = daysRemaining === 1 ? '1 day' : `${daysRemaining} days`;
  const isoDate = currentPeriodEnd.toISOString();
  const formattedDate = currentPeriodEnd.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

  const text = `Hello,

Your WorkSim pass ends in ${days}, on ${formattedDate} (${isoDate}).

It does not renew by itself. To keep your access, pay for a new pass at: ${billingUrl}

If you renew before it ends, the new days are added to the days you have left.

Thank you for practicing with WorkSim!`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; color: #111827; margin: 0; padding: 24px; }
    .container { max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; border: 1px solid #e5e7eb; padding: 32px; }
    h1 { font-size: 20px; font-weight: 600; color: #111827; margin-top: 0; }
    p { font-size: 15px; line-height: 1.5; color: #374151; margin-bottom: 20px; }
    .highlight { background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 12px 16px; margin: 20px 0; border-radius: 0 4px 4px 0; font-size: 14px; color: #1e40af; }
    .button { display: inline-block; background-color: #2563eb; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-weight: 500; font-size: 14px; margin-top: 10px; }
    .footer { margin-top: 32px; border-top: 1px solid #e5e7eb; padding-top: 16px; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Your pass ends soon</h1>
    <p>Your WorkSim pass ends in ${days}. It does not renew by itself.</p>
    <div class="highlight">
      Your pass ends on: <strong>${formattedDate}</strong> (${isoDate})
    </div>
    <p>To keep your access, <a href="${billingUrl}">renew your pass</a>. If you renew before it ends, the new days are added to the days you have left.</p>
    <div class="footer">
      <p>This is an automated transactional reminder from WorkSim.</p>
    </div>
  </div>
</body>
</html>`;

  return { subject, html, text };
};
