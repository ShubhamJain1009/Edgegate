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
      <div className="rounded-2xl border border-slate-800 bg-slate-900/65 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Zap className="h-4 w-4 text-amber-400" />
            Traffic &amp; Chaos Lab
          </h2>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-[10px] text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSendSingle}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
          >
            <Play className="h-3.5 w-3.5" />
            Send 1 Req
          </button>
          <button
            type="button"
            onClick={() => onFireBurst(15)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <Flame className="h-3.5 w-3.5" />
            15-Req Burst
          </button>
          <button
            type="button"
            onClick={() => onFireBurst(40)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
          >
            <Flame className="h-3.5 w-3.5" />
            40-Req Spike
          </button>
          <button
            type="button"
            onClick={onToggleAutoTraffic}
            className={`rounded-xl border px-3 py-2 font-mono text-xs font-semibold transition ${
              autoTraffic
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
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
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          {config.downstreamHealthy
            ? 'Crash Downstream Service (Inject 500s)'
            : 'Restore Downstream Service (Healthy 200s)'}
        </button>
      </div>

      {/* Algorithm & Threshold Config */}
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Sliders className="h-4 w-4 text-cyan-400" />
          Gateway Rules
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[11px] text-slate-400">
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
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                {alg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] text-slate-400">
              Capacity / Limit: {config.limit}
            </label>
            <input
              type="range"
              min={3}
              max={40}
              value={config.limit}
              onChange={(e) => onUpdateConfig({ limit: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          {config.algorithm === 'token_bucket' ? (
            <div>
              <label className="mb-1 block font-mono text-[10px] text-slate-400">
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
                className="w-full accent-cyan-400"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block font-mono text-[10px] text-slate-400">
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
                className="w-full accent-cyan-400"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-slate-800 pt-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] text-slate-400">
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
              className="w-full accent-rose-400"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] text-slate-400">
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
              className="w-full accent-rose-400"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
