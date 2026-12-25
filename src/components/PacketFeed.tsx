import React from 'react';
import { Terminal } from 'lucide-react';
import type { PacketEvent } from '../shared/types';

interface PacketFeedProps {
  packets: PacketEvent[];
}

const OUTCOME_STYLE: Record<PacketEvent['outcome'], string> = {
  ALLOWED_200: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  RATE_LIMITED_429: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  CIRCUIT_OPEN_503: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  DOWNSTREAM_ERROR_500: 'bg-red-500/15 text-red-300 border-red-500/30',
};

export const PacketFeed: React.FC<PacketFeedProps> = ({ packets }) => {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b101d]">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-xs text-cyan-300">
          <Terminal className="h-3.5 w-3.5" />
          Live Gateway Packet Stream
        </div>
        <span className="font-mono text-[10px] text-slate-500">
          Real Express middleware decisions
        </span>
      </div>

      <div className="max-h-72 space-y-1.5 overflow-y-auto p-3 font-mono text-[11px]">
        {packets.length === 0 && (
          <p className="py-6 text-center text-slate-500">
            Fire a request or burst above to watch real-time rate limiting &amp; circuit
            breaker decisions.
          </p>
        )}
        {packets.map((pkt) => (
          <div
            key={pkt.id}
            className="animate-packet flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/75 px-3 py-2"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                  OUTCOME_STYLE[pkt.outcome]
                }`}
              >
                {pkt.statusCode}
              </span>
              <span className="text-slate-200">{pkt.detail}</span>
            </div>
            <span className="text-[10px] text-slate-500">{pkt.latencyMs}ms</span>
          </div>
        ))}
      </div>
    </div>
  );
};
