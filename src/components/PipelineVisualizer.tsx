import React from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Cpu,
  Gauge,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { GatewayTelemetry } from '../shared/types';

interface PipelineVisualizerProps {
  telemetry: GatewayTelemetry;
}

export const PipelineVisualizer: React.FC<PipelineVisualizerProps> = ({
  telemetry,
}) => {
  const { config, circuit, limiterSnapshot, totals } = telemetry;

  const fillPct = Math.round(
    (limiterSnapshot.remaining / Math.max(1, limiterSnapshot.limit)) * 100
  );

  const openLeftSec =
    circuit.state === 'OPEN' && circuit.openUntilTs
      ? Math.max(0, Math.ceil((circuit.openUntilTs - Date.now()) / 1000))
      : 0;

  return (
    <div className="space-y-4">
      {/* Totals Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
          <div className="font-mono text-[10px] text-emerald-300 uppercase">
            200 Allowed
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {totals.allowed200}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5">
          <div className="font-mono text-[10px] text-amber-300 uppercase">
            429 Rate-Limited
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {totals.throttled429}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-3.5">
          <div className="font-mono text-[10px] text-rose-300 uppercase">
            503 Circuit Open
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {totals.shortCircuited503}
          </div>
        </div>
        <div className="rounded-2xl border border-red-500/25 bg-red-500/10 p-3.5">
          <div className="font-mono text-[10px] text-red-300 uppercase">
            500 Downstream Err
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {totals.downstream500}
          </div>
        </div>
      </div>

      {/* 3-Stage Live Architecture Diagram */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono text-xs text-cyan-300">
            LIVE REQUEST PIPELINE
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Algorithm: {config.algorithm.replace('_', ' ').toUpperCase()}
          </span>
        </div>

        <div className="grid items-stretch gap-3 lg:grid-cols-7">
          {/* Stage 1: Rate Limiter */}
          <div className="rounded-2xl border border-cyan-500/30 bg-slate-950/90 p-4 lg:col-span-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Gauge className="h-4 w-4 text-cyan-400" />
                1. Rate Limiter Gate
              </div>
              <span className="font-mono text-xs text-cyan-300">
                {limiterSnapshot.remaining}/{limiterSnapshot.limit}
              </span>
            </div>

            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-300 ${
                  fillPct > 40
                    ? 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                    : fillPct > 0
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>

            <p className="mt-2.5 font-mono text-[11px] text-slate-400">
              {config.algorithm === 'token_bucket'
                ? `Refilling +${config.refillPerSec} tokens/sec (Burst cap ${config.limit})`
                : `${limiterSnapshot.usedInWindow} used in ${config.windowSec}s window`}
            </p>
          </div>

          <div className="hidden items-center justify-center text-slate-600 lg:flex">
            <ArrowRight className="h-5 w-5" />
          </div>

          {/* Stage 2: Circuit Breaker + Downstream */}
          <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/90 p-4 lg:col-span-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
                {circuit.state === 'CLOSED' && (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                )}
                {circuit.state === 'OPEN' && (
                  <AlertOctagon className="h-4 w-4 text-rose-400" />
                )}
                {circuit.state === 'HALF_OPEN' && (
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                )}
                2. Circuit Breaker
              </div>

              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                  circuit.state === 'CLOSED'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : circuit.state === 'OPEN'
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {circuit.state}
                {circuit.state === 'OPEN' ? ` (${openLeftSec}s)` : ''}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Cpu className="h-3.5 w-3.5 text-indigo-400" />
                Downstream Service
              </span>
              <span
                className={`inline-flex items-center gap-1 ${
                  config.downstreamHealthy ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                <Activity className="h-3 w-3" />
                {config.downstreamHealthy ? 'HEALTHY (200)' : 'CRASHING (500)'}
              </span>
            </div>

            <p className="mt-2 font-mono text-[11px] text-slate-400">
              Failures: {circuit.consecutiveFailures}/{config.failureThreshold} before
              tripping OPEN
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
