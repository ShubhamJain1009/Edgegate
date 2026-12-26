import React from 'react';
import {
  Flame,
  Play,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Zap,
} from 'lucide-react';
import type { GatewayConfig, RateLimitAlgorithm } from '../shared/types';

interface GatewayControlsProps {
  config: GatewayConfig;
  autoTraffic: boolean;
  onToggleAutoTraffic: () => void;
  onUpdateConfig: (patch: Partial<GatewayConfig>) => Promise<void>;
  onSendSingle: () => Promise<void>;
  onFireBurst: (count: number) => Promise<void>;
  onReset: () => Promise<void>;
}

export const GatewayControls: React.FC<GatewayControlsProps> = ({
  config,
  autoTraffic,
  onToggleAutoTraffic,
  onUpdateConfig,
  onSendSingle,
  onFireBurst,
  onReset,
}) => {
  return (
    <div className="space-y-4">
      {/* Traffic & Chaos Generator */}
      <div className="rounded-2xl border border-[#261D3D] bg-[#130E22]/85 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Zap className="h-4 w-4 text-violet-400" />
            Traffic &amp; Chaos Lab
          </h2>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2E244A] bg-[#0D0918] px-2.5 py-1 font-mono text-[10px] text-violet-200/80 transition hover:border-violet-500/40 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSendSingle}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-500 px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/25 transition hover:bg-violet-400"
          >
            <Play className="h-3.5 w-3.5" />
            Send 1 Req
          </button>
          <button
            type="button"
            onClick={() => onFireBurst(15)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-orange-400/40 bg-orange-500/15 px-3 py-2 text-xs font-semibold text-orange-200 transition hover:bg-orange-500/25"
          >
            <Flame className="h-3.5 w-3.5" />
            15-Req Burst
          </button>
          <button
            type="button"
            onClick={() => onFireBurst(40)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 px-3 py-2 text-xs font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/25"
          >
            <Flame className="h-3.5 w-3.5" />
            40-Req Spike
          </button>
          <button
            type="button"
            onClick={onToggleAutoTraffic}
            className={`rounded-xl border px-3 py-2 font-mono text-xs font-semibold transition ${
              autoTraffic
                ? 'border-teal-400/50 bg-teal-500/20 text-teal-200'
                : 'border-[#2E244A] bg-[#0D0918] text-violet-200/75 hover:border-violet-500/40 hover:text-white'
            }`}
          >
            {autoTraffic ? 'Stream: ON (3/s)' : 'Stream: OFF'}
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdateConfig({ downstreamHealthy: !config.downstreamHealthy })
          }
          className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
            config.downstreamHealthy
              ? 'border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
              : 'border-teal-400/40 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          {config.downstreamHealthy
            ? 'Crash Downstream Service (Inject 500s)'
            : 'Restore Downstream Service (Healthy 200s)'}
        </button>
      </div>

      {/* Algorithm & Threshold Config */}
      <div className="space-y-4 rounded-2xl border border-[#261D3D] bg-[#130E22]/75 p-5">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Sliders className="h-4 w-4 text-teal-400" />
          Gateway Rules
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[11px] text-violet-300/70">
            Rate Limiting Algorithm
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'token_bucket', label: 'Token Bucket' },
                { id: 'sliding_window', label: 'Sliding Win' },
                { id: 'fixed_window', label: 'Fixed Win' },
              ] as { id: RateLimitAlgorithm; label: string }[]
            ).map((alg) => (
              <button
                key={alg.id}
                type="button"
                onClick={() => onUpdateConfig({ algorithm: alg.id })}
                className={`rounded-lg border px-2 py-2 font-mono text-[10px] transition ${
                  config.algorithm === alg.id
                    ? 'border-violet-400/60 bg-violet-500/20 text-violet-100'
                    : 'border-[#2B2145] bg-[#0D0918] text-violet-300/60 hover:text-white'
                }`}
              >
                {alg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] text-violet-300/70">
              Capacity / Limit: {config.limit}
            </label>
            <input
              type="range"
              min={3}
              max={40}
              value={config.limit}
              onChange={(e) => onUpdateConfig({ limit: Number(e.target.value) })}
              className="w-full accent-violet-400"
            />
          </div>

          {config.algorithm === 'token_bucket' ? (
            <div>
              <label className="mb-1 block font-mono text-[10px] text-violet-300/70">
                Refill Rate: {config.refillPerSec}/s
              </label>
              <input
                type="range"
                min={1}
                max={10}
                value={config.refillPerSec}
                onChange={(e) =>
                  onUpdateConfig({ refillPerSec: Number(e.target.value) })
                }
                className="w-full accent-violet-400"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block font-mono text-[10px] text-violet-300/70">
                Window: {config.windowSec}s
              </label>
              <input
                type="range"
                min={3}
                max={30}
                value={config.windowSec}
                onChange={(e) =>
                  onUpdateConfig({ windowSec: Number(e.target.value) })
                }
                className="w-full accent-violet-400"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[#261D3D] pt-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] text-violet-300/70">
              CB Fail Threshold: {config.failureThreshold}
            </label>
            <input
              type="range"
              min={2}
              max={10}
              value={config.failureThreshold}
              onChange={(e) =>
                onUpdateConfig({ failureThreshold: Number(e.target.value) })
              }
              className="w-full accent-fuchsia-400"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] text-violet-300/70">
              CB Cooldown: {config.cooldownSec}s
            </label>
            <input
              type="range"
              min={3}
              max={15}
              value={config.cooldownSec}
              onChange={(e) =>
                onUpdateConfig({ cooldownSec: Number(e.target.value) })
              }
              className="w-full accent-fuchsia-400"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
