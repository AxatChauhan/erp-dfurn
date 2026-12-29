export async function sendD2cSms(
  mobile: string,
  templateType: 'otp' | 'order_confirmed' | 'order_ready' | 'install_scheduled' | 'order_cancelled',
  vars: Record<string, string>
): Promise<{ sent: boolean; provider: string }> {
  const authKey = process.env.MSG91_AUTH_KEY?.trim();
  const templateMap: Record<string, string | undefined> = {
    otp: process.env.MSG91_TEMPLATE_OTP,
    order_confirmed: process.env.MSG91_TEMPLATE_ORDER,
    order_ready: process.env.MSG91_TEMPLATE_READY,
    install_scheduled: process.env.MSG91_TEMPLATE_INSTALL,
    order_cancelled: process.env.MSG91_TEMPLATE_CANCEL,
  };
  const templateId = templateMap[templateType];

  if (!authKey || !templateId) {
    console.info(`[d2c-sms:dev-log] to=+91${mobile} template=${templateType} vars=${JSON.stringify(vars)}`);
    return { sent: false, provider: 'dev-log' };
  }

  try {
    const res = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: templateId,
        short_url: '0',
        recipients: [{ mobiles: `91${mobile}`, ...vars }],
      }),
      signal: AbortSignal.timeout(8000),
    });
    return { sent: res.ok, provider: 'msg91' };
  } catch (err) {
    console.error('[d2c-sms] failed to send SMS:', err);
    return { sent: false, provider: 'msg91' };
  }
}

export async function sendD2cEmail(
  input: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  },
  opts?: {
    resendApiKey?: string;
    fromEmail?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<{ sent: boolean; provider: string; id?: string }> {
  if (!input.to || !input.to.includes('@')) {
    return { sent: false, provider: 'skipped' };
  }

  const resendKey = opts?.resendApiKey ?? process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    opts?.fromEmail ?? (process.env.RESEND_FROM_EMAIL?.trim() || "D'furn Modular Systems <orders@dfurn.in>");
  const doFetch = opts?.fetchImpl ?? fetch;

  if (resendKey) {
    try {
      const res = await doFetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [input.to],
          subject: input.subject,
          text: input.text,
          ...(input.html ? { html: input.html } : {}),
        }),
        signal: AbortSignal.timeout(8000),
      });
      const json = (await res.json().catch(() => ({}))) as { id?: string };
      return { sent: res.ok, provider: 'resend', id: json.id };
    } catch (err) {
      console.error('[d2c-email] Resend delivery failed:', err);
      return { sent: false, provider: 'resend' };
    }
  }

  console.info(`[d2c-email:dev-log] to=${input.to} subject="${input.subject}"`);
  return { sent: false, provider: 'dev-log' };
}
