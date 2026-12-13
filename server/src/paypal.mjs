const required = (name, value) => { if (!value) throw new Error(`${name}_NOT_CONFIGURED`); return value; };

export const createPaypalClient = ({ clientId, clientSecret, baseUrl = 'https://api-m.sandbox.paypal.com' } = {}) => ({
  async accessToken() {
    required('PAYPAL_CLIENT_ID', clientId); required('PAYPAL_CLIENT_SECRET', clientSecret);
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const response = await fetch(`${baseUrl}/v1/oauth2/token`, { method: 'POST', headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' });
    if (!response.ok) throw new Error(`PAYPAL_AUTH_${response.status}`);
    return (await response.json()).access_token;
  },
  async createOrder({ amountUsd, platformFeeUsd, merchantId, returnUrl, cancelUrl }) {
    const token = await this.accessToken();
    const unit = { reference_id: 'michelada-internet', amount: { currency_code: 'USD', value: amountUsd.toFixed(2) }, payee: merchantId ? { merchant_id: merchantId } : undefined, payment_instruction: { disbursement_mode: 'INSTANT', platform_fees: [{ amount: { currency_code: 'USD', value: platformFeeUsd.toFixed(2) } }] } };
    const response = await fetch(`${baseUrl}/v2/checkout/orders`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [unit], application_context: { return_url: returnUrl, cancel_url: cancelUrl, user_action: 'PAY_NOW' } }) });
    if (!response.ok) throw new Error(`PAYPAL_ORDER_${response.status}`);
    return response.json();
  },
  async captureOrder(orderId) {
    const token = await this.accessToken();
    const response = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } });
    if (!response.ok) throw new Error(`PAYPAL_CAPTURE_${response.status}`);
    return response.json();
  },
  async verifyWebhook({ webhookId, headers, event }) {
    const token = await this.accessToken();
    const response = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ auth_algo: headers['paypal-auth-algo'], cert_url: headers['paypal-cert-url'], transmission_id: headers['paypal-transmission-id'], transmission_sig: headers['paypal-transmission-sig'], transmission_time: headers['paypal-transmission-time'], webhook_id: webhookId, webhook_event: event }) });
    if (!response.ok) throw new Error(`PAYPAL_WEBHOOK_${response.status}`);
    return (await response.json()).verification_status === 'SUCCESS';
  },
});
