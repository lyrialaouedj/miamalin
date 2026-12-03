// Miamalin : vérifie auprès de Stripe qu'un abonnement Miamalin+ est bien payé ou en essai.
// Clé à ajouter dans Vercel > Settings > Environment Variables : STRIPE_SECRET_KEY
// (une clé restreinte, en lecture seule sur Checkout Sessions et Subscriptions, suffit).
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return res.status(503).json({ ok: false, error: 'not_configured' });
  const { session_id: sessionId, sub } = req.query || {};
  const headers = { Authorization: 'Bearer ' + key };
  try {
    let subId = sub;
    if (sessionId) {
      if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) return res.status(400).json({ ok: false, error: 'bad_session' });
      const r = await fetch('https://api.stripe.com/v1/checkout/sessions/' + sessionId, { headers });
      const s = await r.json();
      if (!r.ok || s.status !== 'complete' || !s.subscription) return res.json({ ok: false, error: 'not_paid' });
      subId = s.subscription;
    }
    if (!subId || !/^sub_[A-Za-z0-9]+$/.test(subId)) return res.status(400).json({ ok: false, error: 'bad_subscription' });
    const r2 = await fetch('https://api.stripe.com/v1/subscriptions/' + subId, { headers });
    const sb = await r2.json();
    if (!r2.ok) return res.json({ ok: false, error: 'unknown_subscription' });
    const ok = ['active', 'trialing'].includes(sb.status);
    return res.json({ ok, sub: subId, status: sb.status });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'stripe_unreachable' });
  }
};
