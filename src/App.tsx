import { useCallback, useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { GatewayControls } from './components/GatewayControls';
import { PacketFeed } from './components/PacketFeed';
import { PipelineVisualizer } from './components/PipelineVisualizer';
import type { GatewayConfig, GatewayTelemetry } from './shared/types';

export function App() {
  const [telemetry, setTelemetry] = useState<GatewayTelemetry | null>(null);
  const [autoTraffic, setAutoTraffic] = useState(false);

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as {
          type: string;
          telemetry: GatewayTelemetry;
        };
        if (msg.type === 'TELEMETRY') setTelemetry(msg.telemetry);
      } catch {
        // Ignore invalid frame
      }
    };

    return () => ws.close();
  }, []);

  const sendSingle = useCallback(async () => {
    await fetch('/api/gateway/request', { method: 'POST' });
  }, []);

  useEffect(() => {
    if (!autoTraffic) return;
    const timer = window.setInterval(() => {
      void sendSingle();
    }, 333);
    return () => window.clearInterval(timer);
  }, [autoTraffic, sendSingle]);

  const updateConfig = async (patch: Partial<GatewayConfig>) => {
    const res = await fetch('/api/gateway/config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const next = (await res.json()) as GatewayTelemetry;
    setTelemetry(next);
  };

  const fireBurst = async (count: number) => {
    await fetch('/api/simulator/burst', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count }),
    });
  };

  const resetGateway = async () => {
    setAutoTraffic(false);
    const res = await fetch('/api/gateway/reset', { method: 'POST' });
    const next = (await res.json()) as GatewayTelemetry;
    setTelemetry(next);
  };

  return (
    <div className="min-h-screen bg-[#0B0714] text-violet-50">
      <header className="sticky top-0 z-30 border-b border-violet-950/80 bg-[#0B0714]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/20 text-violet-300 shadow-sm shadow-violet-500/20">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold text-white">EdgeGate</h1>
              <p className="font-mono text-[11px] text-violet-300/70">
                API Rate Limiter (Token Bucket / Sliding / Fixed) &amp; Circuit Breaker Lab
              </p>
            </div>
          </div>

          <span className="rounded-full border border-teal-400/35 bg-teal-500/15 px-3 py-1 font-mono text-[11px] text-teal-300">
            ● Live WS Telemetry
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!telemetry ? (
          <div className="rounded-2xl border border-[#261D3D] bg-[#130E22]/75 p-10 text-center font-mono text-xs text-violet-300/70">
            Connecting to EdgeGate Gateway (port 4200)...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <PipelineVisualizer telemetry={telemetry} />
              <PacketFeed packets={telemetry.recentPackets} />
            </div>
            <div className="lg:col-span-4">
              <GatewayControls
                config={telemetry.config}
                autoTraffic={autoTraffic}
                onToggleAutoTraffic={() => setAutoTraffic((prev) => !prev)}
                onUpdateConfig={updateConfig}
                onSendSingle={sendSingle}
                onFireBurst={fireBurst}
                onReset={resetGateway}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
