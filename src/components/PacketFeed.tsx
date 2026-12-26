import React from 'react';
import { Terminal } from 'lucide-react';
import type { PacketEvent } from '../shared/types';

interface PacketFeedProps {
  packets: PacketEvent[];
}

const OUTCOME_STYLE: Record<PacketEvent['outcome'], string> = {
  ALLOWED_200: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
  RATE_LIMITED_429: 'bg-orange-500/15 text-orange-300 border-orange-400/30',
  CIRCUIT_OPEN_503: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30',
  DOWNSTREAM_ERROR_500: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
};

export const PacketFeed: React.FC<PacketFeedProps> = ({ packets }) => {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#261D3D] bg-[#100B1D]">
      <div className="flex items-center justify-between border-b border-[#261D3D] bg-[#17112A]/90 px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-xs text-violet-300">
          <Terminal className="h-3.5 w-3.5" />
          Live Gateway Packet Stream
        </div>
        <span className="font-mono text-[10px] text-violet-300/60">
          Real Express middleware decisions
        </span>
      </div>

      <div className="max-h-72 space-y-1.5 overflow-y-auto p-3 font-mono text-[11px]">
        {packets.length === 0 && (
          <p className="py-6 text-center text-violet-300/60">
            Fire a request or burst above to watch real-time rate limiting &amp; circuit
            breaker decisions.
          </p>
        )}
        {packets.map((pkt) => (
          <div
            key={pkt.id}
            className="animate-packet flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#261D3D] bg-[#0B0814]/90 px-3 py-2"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                  OUTCOME_STYLE[pkt.outcome]
                }`}
              >
                {pkt.statusCode}
              </span>
              <span className="text-violet-100">{pkt.detail}</span>
            </div>
            <span className="text-[10px] text-violet-300/55">{pkt.latencyMs}ms</span>
          </div>
        ))}
      </div>
    </div>
  );
};
