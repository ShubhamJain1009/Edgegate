import http from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import express from 'express';
import cors from 'cors';
import { WebSocket, WebSocketServer } from 'ws';
import { CircuitBreaker } from './circuitBreaker.ts';
import { MultiRateLimiter } from './rateLimiter.ts';
import type {
  GatewayConfig,
  GatewayTelemetry,
  PacketEvent,
} from '../src/shared/types.ts';

const PORT = Number(process.env.PORT ?? 4200);

const DEFAULT_CONFIG: GatewayConfig = {
  algorithm: 'token_bucket',
  limit: 12,
  refillPerSec: 2,
  windowSec: 10,
  failureThreshold: 4,
  cooldownSec: 6,
  downstreamHealthy: true,
  downstreamLatencyMs: 35,
};

async function bootstrap() {
  let config: GatewayConfig = { ...DEFAULT_CONFIG };
  const limiter = new MultiRateLimiter();
  const breaker = new CircuitBreaker();

  const totals = {
    allowed200: 0,
    throttled429: 0,
    shortCircuited503: 0,
    downstream500: 0,
  };
  let recentPackets: PacketEvent[] = [];

  const app = express();
  app.use(cors());
  app.use(express.json());

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  function getTelemetry(clientKey = 'demo-client'): GatewayTelemetry {
    return {
      config,
      circuit: breaker.getSnapshot(config.cooldownSec),
      limiterSnapshot: limiter.inspect(
        clientKey,
        config.algorithm,
        config.limit,
        config.refillPerSec,
        config.windowSec
      ),
      totals: { ...totals },
      recentPackets: recentPackets.slice(0, 30),
    };
  }

  function broadcastTelemetry() {
    const payload = JSON.stringify({
      type: 'TELEMETRY',
      telemetry: getTelemetry(),
    });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  function recordPacket(pkt: PacketEvent) {
    recentPackets.unshift(pkt);
    if (recentPackets.length > 40) recentPackets.length = 40;
    broadcastTelemetry();
  }

  async function processGatewayRequest(clientKey: string): Promise<PacketEvent> {
    const reqStart = Date.now();
    const limitDecision = limiter.evaluate(
      clientKey,
      config.algorithm,
      config.limit,
      config.refillPerSec,
      config.windowSec
    );

    if (!limitDecision.allowed) {
      totals.throttled429 += 1;
      const pkt: PacketEvent = {
        id: `pkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ts: Date.now(),
        clientKey,
        outcome: 'RATE_LIMITED_429',
        statusCode: 429,
        algorithm: config.algorithm,
        remainingQuota: limitDecision.remaining,
        circuitState: breaker.getSnapshot(config.cooldownSec).state,
        latencyMs: Math.max(1, Date.now() - reqStart),
        detail: limitDecision.detail,
      };
      recordPacket(pkt);
      return pkt;
    }

    const cbCheck = breaker.canExecute();
    if (!cbCheck.allowed) {
      totals.shortCircuited503 += 1;
      const pkt: PacketEvent = {
        id: `pkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ts: Date.now(),
        clientKey,
        outcome: 'CIRCUIT_OPEN_503',
        statusCode: 503,
        algorithm: config.algorithm,
        remainingQuota: limitDecision.remaining,
        circuitState: cbCheck.state,
        latencyMs: Math.max(1, Date.now() - reqStart),
        detail: cbCheck.reason,
      };
      recordPacket(pkt);
      return pkt;
    }

    // Call simulated downstream microservice
    await new Promise((r) => setTimeout(r, config.downstreamLatencyMs));

    if (!config.downstreamHealthy) {
      breaker.recordFailure(config.failureThreshold, config.cooldownSec);
      totals.downstream500 += 1;
      const nextState = breaker.getSnapshot(config.cooldownSec).state;
      const pkt: PacketEvent = {
        id: `pkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ts: Date.now(),
        clientKey,
        outcome: 'DOWNSTREAM_ERROR_500',
        statusCode: 500,
        algorithm: config.algorithm,
        remainingQuota: limitDecision.remaining,
        circuitState: nextState,
        latencyMs: Date.now() - reqStart,
        detail: `Downstream 500 error (Circuit now ${nextState})`,
      };
      recordPacket(pkt);
      return pkt;
    }

    breaker.recordSuccess();
    totals.allowed200 += 1;
    const nextState = breaker.getSnapshot(config.cooldownSec).state;
    const pkt: PacketEvent = {
      id: `pkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ts: Date.now(),
      clientKey,
      outcome: 'ALLOWED_200',
      statusCode: 200,
      algorithm: config.algorithm,
      remainingQuota: limitDecision.remaining,
      circuitState: nextState,
      latencyMs: Date.now() - reqStart,
      detail: `${limitDecision.detail} • Circuit ${nextState}`,
    };
    recordPacket(pkt);
    return pkt;
  }

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', telemetry: getTelemetry() });
  });

  app.post('/api/gateway/request', async (req, res) => {
    const clientKey = String(req.headers['x-client-key'] ?? 'demo-client');
    const pkt = await processGatewayRequest(clientKey);
    res.setHeader('X-RateLimit-Limit', String(config.limit));
    res.setHeader('X-RateLimit-Remaining', String(pkt.remainingQuota));
    res.status(pkt.statusCode).json(pkt);
  });

  app.post('/api/simulator/burst', async (req, res) => {
    const count = Math.min(60, Math.max(1, Number(req.body?.count ?? 15)));
    const clientKey = String(req.body?.clientKey ?? 'demo-client');
    const results: PacketEvent[] = [];

    for (let i = 0; i < count; i++) {
      results.push(await processGatewayRequest(clientKey));
    }
    res.json({ fired: count, results });
  });

  app.patch('/api/gateway/config', (req, res) => {
    const patch = (req.body ?? {}) as Partial<GatewayConfig>;
    config = {
      ...config,
      ...patch,
      limit: Math.max(1, Math.min(100, Number(patch.limit ?? config.limit))),
      refillPerSec: Math.max(0.5, Math.min(20, Number(patch.refillPerSec ?? config.refillPerSec))),
      windowSec: Math.max(2, Math.min(60, Number(patch.windowSec ?? config.windowSec))),
      failureThreshold: Math.max(1, Math.min(20, Number(patch.failureThreshold ?? config.failureThreshold))),
      cooldownSec: Math.max(2, Math.min(30, Number(patch.cooldownSec ?? config.cooldownSec))),
      downstreamLatencyMs: Math.max(5, Math.min(1000, Number(patch.downstreamLatencyMs ?? config.downstreamLatencyMs))),
    };
    broadcastTelemetry();
    res.json(getTelemetry());
  });

  app.post('/api/gateway/reset', (_req, res) => {
    limiter.reset();
    breaker.reset();
    totals.allowed200 = 0;
    totals.throttled429 = 0;
    totals.shortCircuited503 = 0;
    totals.downstream500 = 0;
    recentPackets = [];
    broadcastTelemetry();
    res.json(getTelemetry());
  });

  // Periodic tick so Token Bucket refill and Circuit Breaker cooldown countdown stay live in UI
  setInterval(() => {
    if (wss.clients.size > 0) {
      broadcastTelemetry();
    }
  }, 500);

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'TELEMETRY', telemetry: getTelemetry() }));
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  if (existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, () => {
    console.log(`[EdgeGate] Gateway running on http://localhost:${PORT} (WS at /ws)`);
  });
}

void bootstrap();
