"use client";

import type { CSSProperties } from "react";

type Props = {
  active: boolean;
  sequence: number;
};

export default function TunnelTransition({ active, sequence }: Props) {
  return (
    <div
      key={sequence}
      aria-hidden
      className={`pointer-events-none absolute inset-0 z-[70] overflow-hidden ${
        active ? "tunnel-transition--active" : "opacity-0"
      }`}
    >
      <div className="tunnel-transition__flash" />
      <div className="tunnel-transition__vignette" />
      <div className="tunnel-transition__streaks" />
      {Array.from({ length: 9 }, (_, i) => (
        <div
          key={i}
          className="tunnel-transition__ring"
          style={{ "--ring-index": i } as CSSProperties}
        />
      ))}
      <div className="tunnel-transition__iris" />
      <style>{`
        @keyframes tunnelRush {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(.16); }
          18% { opacity: .95; }
          68% { opacity: 1; }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(8.5); }
        }
        @keyframes tunnelRingRush {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(.10); }
          16% { opacity: .88; }
          78% { opacity: .72; }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(5.8); }
        }
        @keyframes tunnelFlash {
          0%, 28% { opacity: 0; }
          52% { opacity: .12; }
          68% { opacity: .82; }
          100% { opacity: 0; }
        }
        @keyframes tunnelStreakRush {
          0% { opacity: 0; transform: scale(.35); }
          25% { opacity: .65; }
          72% { opacity: .9; }
          100% { opacity: 0; transform: scale(2.15); }
        }
        .tunnel-transition--active .tunnel-transition__flash {
          position:absolute; inset:-15%;
          background:radial-gradient(circle at center, rgba(255,247,213,.96) 0 3%, rgba(246,203,112,.38) 12%, transparent 38%);
          animation:tunnelFlash 1050ms cubic-bezier(.16,.65,.2,1) both;
        }
        .tunnel-transition__vignette {
          position:absolute; inset:0;
          background:radial-gradient(circle at center, transparent 0 8%, rgba(18,10,4,.18) 24%, rgba(7,4,2,.92) 78%);
          opacity:.92;
        }
        .tunnel-transition__streaks {
          position:absolute; left:50%; top:50%; width:115vmax; height:115vmax;
          transform:translate(-50%,-50%);
          background:
            repeating-conic-gradient(from 2deg at 50% 50%, transparent 0deg 3.8deg, rgba(255,226,151,.22) 4.1deg 4.45deg, transparent 4.8deg 8deg);
          mask-image:radial-gradient(circle, transparent 0 8%, #000 19%, transparent 68%);
          animation:tunnelStreakRush 1050ms cubic-bezier(.12,.66,.12,1) both;
        }
        .tunnel-transition__ring {
          --delay: calc(var(--ring-index) * 34ms);
          position:absolute; left:50%; top:50%;
          width:min(58vw, 58vh); aspect-ratio:1;
          border:clamp(3px,.8vw,12px) solid rgba(255,222,142,.72);
          box-shadow:0 0 20px rgba(255,207,107,.68), inset 0 0 18px rgba(255,225,154,.52);
          border-radius:50%;
          opacity:0;
          transform:translate(-50%,-50%) scale(.1);
          animation:tunnelRingRush 1050ms cubic-bezier(.12,.68,.12,1) var(--delay) both;
        }
        .tunnel-transition__iris {
          position:absolute; left:50%; top:50%;
          width:18vmax; aspect-ratio:1; border-radius:50%;
          border:2px solid rgba(255,246,205,.88);
          box-shadow:0 0 55px 18px rgba(255,215,127,.48), inset 0 0 35px rgba(255,234,174,.35);
          animation:tunnelRush 1050ms cubic-bezier(.12,.68,.12,1) both;
        }
      `}</style>
    </div>
  );
}
