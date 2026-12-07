import { applyCorsHeaders } from '../_lib/aiHelpers';
import { getPaymentGatewayCapabilities } from '../_lib/paymentGateways';

export default async function handler(req: any, res: any) {
  if (!applyCorsHeaders(req, res, 'GET, OPTIONS')) {
    return;
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Yalnızca GET istekleri kabul edilir.' });
    return;
  }

  const capabilities = getPaymentGatewayCapabilities();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(capabilities);
}
