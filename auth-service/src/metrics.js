// Métriques Prometheus
import client from 'prom-client';

client.collectDefaultMetrics();
const duration = new client.Histogram({ name: 'http_request_duration_seconds', help: 'Durée des requêtes HTTP', labelNames: ['method', 'status'] });

export function measure(req, res, next) {
  if (req.path === '/metrics') return next();
  const end = duration.startTimer({ method: req.method });
  res.on('finish', () => end({ status: res.statusCode }));
  next();
}

export async function metrics(req, res) {
  res.set('Content-Type', client.register.contentType).send(await client.register.metrics());
}
