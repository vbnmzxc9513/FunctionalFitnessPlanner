import { useEffect, useMemo, useRef, useState } from 'react';
import { resolveExerciseDemo, sampleDemoPose } from '../data/exerciseDemos.js';
import './exercise-demo.css';

const FRONT_MAIN = '#1e293b';
const BACK_MAIN = '#94a3b8';
const TORSO_NEUTRAL = '#334155';
const ACTIVE_PRIMARY = '#0284c7';
const ACTIVE_SECONDARY = '#38bdf8';
const ACTIVE_GLOW = 'rgba(14, 165, 233, 0.22)';

function getInitialReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function Limb({ a, b, w, color }) {
  return (
    <line
      x1={a[0].toFixed(1)}
      y1={a[1].toFixed(1)}
      x2={b[0].toFixed(1)}
      y2={b[1].toFixed(1)}
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
    />
  );
}

function JointDot({ p, r, color }) {
  return <circle cx={p[0].toFixed(1)} cy={p[1].toFixed(1)} r={r} fill={color} />;
}

function Dumbbell({ p, color = '#0f172a' }) {
  return (
    <g>
      <rect x={(p[0] - 10).toFixed(1)} y={(p[1] - 4.5).toFixed(1)} width="5" height="9" rx="2" fill={color} />
      <rect x={(p[0] + 5).toFixed(1)} y={(p[1] - 4.5).toFixed(1)} width="5" height="9" rx="2" fill={color} />
      <line x1={(p[0] - 5).toFixed(1)} y1={p[1].toFixed(1)} x2={(p[0] + 5).toFixed(1)} y2={p[1].toFixed(1)} stroke="#64748b" strokeWidth="3" />
    </g>
  );
}

function Racket({ p }) {
  const headX = p[0] + 39;
  const headY = p[1] - 14;
  return (
    <g>
      <line
        x1={p[0].toFixed(1)}
        y1={p[1].toFixed(1)}
        x2={(p[0] + 28).toFixed(1)}
        y2={(p[1] - 10).toFixed(1)}
        stroke="#0369a1"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <ellipse
        cx={headX.toFixed(1)}
        cy={headY.toFixed(1)}
        rx="12"
        ry="8"
        transform={`rotate(-20 ${headX.toFixed(1)} ${headY.toFixed(1)})`}
        fill="rgba(56, 189, 248, 0.16)"
        stroke="#0284c7"
        strokeWidth="2.2"
      />
    </g>
  );
}

function PropsBack({ prop, view, propMeta, arc, lang }) {
  const benchX = propMeta?.benchX ?? 72;
  const benchW = propMeta?.benchW ?? 136;
  const benchY = propMeta?.benchY ?? 146;
  const barY = propMeta?.barY ?? 28;
  const anchorX = propMeta?.anchorX ?? (prop === 'cable' ? 48 : 46);
  const anchorY = propMeta?.anchorY ?? (prop === 'cable' ? 94 : 108);
  const rollerX = propMeta?.rollerX ?? 144;
  const rollerY = propMeta?.rollerY ?? 170;

  return (
    <g aria-hidden="true">
      <line x1="24" y1="184" x2="296" y2="184" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />

      {(prop === 'mat' || propMeta?.showMat) && (
        <rect x="46" y="176" width="228" height="7" rx="3.5" fill="#bae6fd" stroke="#7dd3fc" />
      )}

      {prop === 'bulgarian' && (
        <g>
          <rect x="52" y="146" width="54" height="10" rx="4" fill="#94a3b8" />
          <rect x="60" y="156" width="6" height="28" rx="2" fill="#cbd5e1" />
          <rect x="92" y="156" width="6" height="28" rx="2" fill="#cbd5e1" />
        </g>
      )}

      {prop === 'rowBench' && (
        <g>
          <rect x="168" y="142" width="78" height="10" rx="4" fill="#94a3b8" />
          <rect x="178" y="152" width="6" height="32" rx="2" fill="#cbd5e1" />
          <rect x="230" y="152" width="6" height="32" rx="2" fill="#cbd5e1" />
        </g>
      )}

      {prop === 'bench' && (
        <g>
          <rect x={benchX} y={benchY} width={benchW} height="10" rx="4" fill="#94a3b8" />
          <rect x={benchX + 10} y={benchY + 10} width="6" height={Math.max(8, 184 - (benchY + 10))} rx="2" fill="#cbd5e1" />
          <rect x={benchX + benchW - 16} y={benchY + 10} width="6" height={Math.max(8, 184 - (benchY + 10))} rx="2" fill="#cbd5e1" />
        </g>
      )}

      {prop === 'wall' && view === 'front' && (
        <g>
          <rect x="86" y="16" width="148" height="168" rx="10" fill="rgba(148, 163, 184, 0.12)" stroke="#cbd5e1" strokeWidth="1.2" />
          <line x1="160" y1="22" x2="160" y2="180" stroke="#cbd5e1" strokeDasharray="4 4" />
        </g>
      )}

      {prop === 'wall' && view === 'side' && (
        <g>
          <rect x="248" y="16" width="16" height="168" rx="4" fill="rgba(148, 163, 184, 0.18)" stroke="#cbd5e1" strokeWidth="1.2" />
          <line x1="248" y1="20" x2="248" y2="182" stroke="#94a3b8" strokeWidth="1.8" />
        </g>
      )}

      {prop === 'band' && propMeta?.bandMode !== 'ankles' && (
        <g>
          <rect x="34" y="24" width="12" height="160" rx="4" fill="#cbd5e1" />
          <circle cx={anchorX} cy={anchorY} r="4" fill="#0284c7" />
        </g>
      )}

      {prop === 'cable' && propMeta?.cableMode === 'overhead' && (
        <g>
          <rect x="78" y="16" width="8" height="168" rx="3" fill="#cbd5e1" />
          <rect x="234" y="16" width="8" height="168" rx="3" fill="#cbd5e1" />
          <rect x="78" y="16" width="164" height="8" rx="3" fill="#94a3b8" />
          <circle cx="160" cy="24" r="5" fill="#0284c7" />
        </g>
      )}

      {prop === 'cable' && propMeta?.cableMode !== 'overhead' && (
        <g>
          <rect x="32" y="18" width="14" height="166" rx="4" fill="#cbd5e1" />
          <circle cx={anchorX} cy={anchorY} r="4.5" fill="#0284c7" />
        </g>
      )}

      {prop === 'bar' && (
        <g>
          <rect x="74" y={barY} width="7" height={Math.max(20, 184 - barY)} rx="3" fill="#cbd5e1" />
          <rect x="239" y={barY} width="7" height={Math.max(20, 184 - barY)} rx="3" fill="#cbd5e1" />
          <line x1="72" y1={barY} x2="248" y2={barY} stroke="#475569" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}

      {prop === 'roller' && (
        <g>
          <rect x="46" y="177" width="228" height="6" rx="3" fill="#e0f2fe" />
          <circle cx={rollerX} cy={rollerY} r="12" fill="#0284c7" />
          <circle cx={rollerX} cy={rollerY} r="5.5" fill="#bae6fd" />
        </g>
      )}

      {prop === 'badminton' && view === 'side' && (
        <g>
          <line x1="60" y1="184" x2="275" y2="184" stroke="#0284c7" strokeWidth="2.5" />
          <line x1="108" y1="178" x2="108" y2="190" stroke="#0284c7" strokeWidth="2" />
          <line x1="220" y1="178" x2="220" y2="190" stroke="#0284c7" strokeWidth="2" />
          <text x="108" y="198" textAnchor="middle" fontSize="9" fill="#64748b">
            {lang === 'en' ? 'Mid' : '中場'}
          </text>
          <text x="220" y="198" textAnchor="middle" fontSize="9" fill="#0369a1" fontWeight="600">
            {lang === 'en' ? 'Front net' : '前場網前'}
          </text>
        </g>
      )}

      {prop === 'badminton' && view === 'front' && (
        <g>
          <line x1="60" y1="184" x2="260" y2="184" stroke="#0284c7" strokeWidth="2.5" />
          <line x1="88" y1="178" x2="88" y2="190" stroke="#0284c7" strokeWidth="2" />
          <line x1="160" y1="179" x2="160" y2="189" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="232" y1="178" x2="232" y2="190" stroke="#0284c7" strokeWidth="2" />
        </g>
      )}

      {arc && (
        <path
          d={arc}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeDasharray="4 3"
          opacity="0.85"
        />
      )}
    </g>
  );
}

function PropsFront({ prop, view, propMeta, pose, progress }) {
  const anchorX = propMeta?.anchorX ?? (prop === 'cable' ? 48 : 46);
  const anchorY = propMeta?.anchorY ?? (prop === 'cable' ? 94 : 108);
  const hands = propMeta?.hands ?? 'both';

  return (
    <g aria-hidden="true">
      {prop === 'bulgarian' && view === 'side' && <Dumbbell p={pose.fHand} />}
      {prop === 'rowBench' && view === 'side' && <Dumbbell p={pose.fHand} />}

      {(prop === 'dumbbell' || (prop === 'bench' && propMeta?.hands)) && view === 'side' && (
        <Dumbbell p={pose.fHand} />
      )}

      {prop === 'dumbbell' && view === 'front' && (
        <g>
          {hands !== 'right' && <Dumbbell p={pose.lHand} />}
          <Dumbbell p={pose.rHand} />
        </g>
      )}

      {prop === 'band' && propMeta?.bandMode === 'ankles' && view === 'front' && (
        <g>
          <line
            x1={pose.lAnkle[0].toFixed(1)}
            y1={(pose.lAnkle[1] - 6).toFixed(1)}
            x2={pose.rAnkle[0].toFixed(1)}
            y2={(pose.rAnkle[1] - 6).toFixed(1)}
            stroke="#0ea5e9"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            x1={pose.lKnee[0].toFixed(1)}
            y1={pose.lKnee[1].toFixed(1)}
            x2={pose.rKnee[0].toFixed(1)}
            y2={pose.rKnee[1].toFixed(1)}
            stroke="#38bdf8"
            strokeWidth="2.6"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>
      )}

      {prop === 'band' && propMeta?.bandMode !== 'ankles' && (
        <line
          x1={anchorX}
          y1={anchorY}
          x2={(view === 'front' ? pose.rHand[0] : pose.fHand[0]).toFixed(1)}
          y2={(view === 'front' ? pose.rHand[1] : pose.fHand[1]).toFixed(1)}
          stroke="#0ea5e9"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}

      {prop === 'cable' && propMeta?.cableMode === 'overhead' && view === 'front' && (
        <g>
          <line
            x1="160"
            y1="24"
            x2={((pose.lHand[0] + pose.rHand[0]) / 2).toFixed(1)}
            y2={((pose.lHand[1] + pose.rHand[1]) / 2).toFixed(1)}
            stroke="#0284c7"
            strokeWidth="2.4"
          />
          <line
            x1={(pose.lHand[0] - 8).toFixed(1)}
            y1={pose.lHand[1].toFixed(1)}
            x2={(pose.rHand[0] + 8).toFixed(1)}
            y2={pose.rHand[1].toFixed(1)}
            stroke="#334155"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      )}

      {prop === 'cable' && propMeta?.cableMode !== 'overhead' && (
        <line
          x1={anchorX}
          y1={anchorY}
          x2={(view === 'front' ? (pose.lHand[0] + pose.rHand[0]) / 2 : pose.fHand[0]).toFixed(1)}
          y2={(view === 'front' ? (pose.lHand[1] + pose.rHand[1]) / 2 : pose.fHand[1]).toFixed(1)}
          stroke="#0284c7"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}

      {prop === 'badminton' && <Racket p={view === 'side' ? pose.fHand : pose.rHand} />}

      {prop === 'ball' && view === 'side' && (() => {
        const dropProgress = Math.min(1, progress / 0.48);
        const bx = progress <= 0.65 ? pose.fHand[0] + (1 - dropProgress) * 14 : pose.fHand[0] + 4;
        const by = progress <= 0.48 ? 38 + dropProgress * (pose.fHand[1] - 38) : pose.fHand[1] - 2;
        return (
          <g>
            <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r="7" fill="#0ea5e9" stroke="#ffffff" strokeWidth="1.5" />
          </g>
        );
      })()}

      {prop === 'ball' && view === 'front' && (() => {
        const arcY = pose.rHand[1] - 6 - Math.abs(Math.sin(progress * Math.PI)) * 46;
        return (
          <circle
            cx={(pose.rHand[0] + 2).toFixed(1)}
            cy={arcY.toFixed(1)}
            r="6.5"
            fill="#0ea5e9"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        );
      })()}

      {prop === 'rope' && view === 'front' && (() => {
        const swing = Math.sin(progress * Math.PI * 2);
        const ctrlY = 104 + swing * 92;
        const path = `M ${pose.lHand[0].toFixed(1)} ${pose.lHand[1].toFixed(1)} Q 160 ${ctrlY.toFixed(1)} ${pose.rHand[0].toFixed(1)} ${pose.rHand[1].toFixed(1)}`;
        return (
          <path
            d={path}
            fill="none"
            stroke="#0284c7"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.88"
          />
        );
      })()}
    </g>
  );
}

export default function ExerciseDemoPlayer({ id, exercise = {}, lang = 'zh' }) {
  const en = lang === 'en';
  const containerRef = useRef(null);
  const demo = useMemo(() => resolveExerciseDemo(id, exercise), [id, exercise]);

  const [reducedMotion] = useState(getInitialReducedMotion);
  const [playing, setPlaying] = useState(() => !getInitialReducedMotion());
  const [speed, setSpeed] = useState(1);
  const [showHighlight, setShowHighlight] = useState(true);
  const [progress, setProgress] = useState(() => (getInitialReducedMotion() ? 0.45 : 0));
  const [isVisible, setIsVisible] = useState(true);
  const [tabHidden, setTabHidden] = useState(() => (typeof document !== 'undefined' ? document.hidden : false));

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0];
        if (entry) setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!playing || !isVisible || tabHidden) return undefined;
    let rafId = 0;
    let lastTs = null;
    const duration = Math.max(800, demo.duration || 2600);

    const tick = ts => {
      if (lastTs !== null) {
        const delta = Math.min(100, ts - lastTs);
        setProgress(prev => (prev + (delta * speed) / duration) % 1);
      }
      lastTs = ts;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, isVisible, tabHidden, speed, demo.duration]);

  const pose = sampleDemoPose(demo.archetype, progress);
  const view = demo.archetype.view;
  const hl = key => showHighlight && demo.highlight.includes(key);

  const phaseList = (en ? demo.phases?.en : demo.phases?.zh) || demo.phases?.zh || [];
  let activePhase = phaseList[0]?.label || '';
  for (const ph of phaseList) {
    if (progress >= ph.at) activePhase = ph.label;
  }

  const label = en ? 'Animated demo' : '動作示範';
  const inferredBadge = en ? 'Auto-matched' : '自動配對';
  const playLabel = playing ? (en ? 'Pause' : '暫停') : (en ? 'Play' : '播放');
  const speedLabel = speed === 0.5 ? '0.5x' : '1.0x';
  const highlightLabel = en ? 'Highlight' : '發力高亮';
  const ariaLabel = exercise?.name
    ? (en ? `${exercise.nameEn || exercise.name} animated demonstration` : `${exercise.name} 動作示範動畫`)
    : (en ? 'Exercise animated demonstration' : '動作示範動畫');

  return (
    <div ref={containerRef} className="exercise-demo-player" data-testid="exercise-demo-player">
      <div className="exercise-demo-stage">
        <div className="exercise-demo-header">
          <div className="exercise-demo-heading">
            <span className="exercise-demo-label">{label}</span>
            {demo.inferred && <span className="exercise-demo-inferred">{inferredBadge}</span>}
          </div>
          {activePhase && (
            <span className="exercise-demo-phase" data-testid="demo-phase-badge">
              {activePhase}
            </span>
          )}
        </div>

        <svg
          viewBox="0 0 320 202"
          className="exercise-demo-svg"
          role="img"
          aria-label={ariaLabel}
        >
          <PropsBack
            prop={demo.prop}
            view={view}
            propMeta={demo.propMeta}
            arc={demo.arc}
            lang={lang}
          />

          {view === 'side' ? (
            <g>
              <ellipse cx={pose.hip[0].toFixed(1)} cy="184" rx="28" ry="3.5" fill="rgba(15, 23, 42, 0.1)" />

              {/* Back limbs */}
              {hl('backThigh') && <Limb a={pose.hip} b={pose.bKnee} w={17} color={ACTIVE_GLOW} />}
              <Limb a={pose.hip} b={pose.bKnee} w={11} color={hl('backThigh') ? ACTIVE_SECONDARY : BACK_MAIN} />
              <Limb a={pose.bKnee} b={pose.bAnkle} w={9.5} color={BACK_MAIN} />
              <Limb a={pose.sh} b={pose.bElb} w={8.5} color={BACK_MAIN} />
              <Limb a={pose.bElb} b={pose.bHand} w={7.5} color={BACK_MAIN} />

              {(demo.prop === 'bulgarian' || ((demo.prop === 'dumbbell' || (demo.prop === 'bench' && demo.propMeta?.hands)) && demo.propMeta?.hands === 'both')) && (
                <Dumbbell p={pose.bHand} color="#64748b" />
              )}

              {/* Torso & head */}
              {hl('torso') && <Limb a={pose.hip} b={pose.sh} w={22} color={ACTIVE_GLOW} />}
              <Limb a={pose.hip} b={pose.sh} w={16} color={hl('torso') ? ACTIVE_PRIMARY : TORSO_NEUTRAL} />
              <circle cx={pose.head[0].toFixed(1)} cy={pose.head[1].toFixed(1)} r="11" fill={TORSO_NEUTRAL} />

              {/* Front leg */}
              {hl('frontThigh') && <Limb a={pose.hip} b={pose.fKnee} w={19} color={ACTIVE_GLOW} />}
              {hl('frontShin') && <Limb a={pose.fKnee} b={pose.fAnkle} w={16} color={ACTIVE_GLOW} />}
              <Limb a={pose.hip} b={pose.fKnee} w={12} color={hl('frontThigh') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <Limb a={pose.fKnee} b={pose.fAnkle} w={10} color={hl('frontShin') ? ACTIVE_SECONDARY : FRONT_MAIN} />
              <JointDot p={pose.fKnee} r={4.8} color="#ffffff" />
              <JointDot p={pose.fKnee} r={2.8} color={hl('frontThigh') ? ACTIVE_PRIMARY : FRONT_MAIN} />

              {/* Front arm */}
              {hl('frontArm') && <Limb a={pose.sh} b={pose.fElb} w={15} color={ACTIVE_GLOW} />}
              <Limb a={pose.sh} b={pose.fElb} w={9.5} color={hl('frontArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <Limb a={pose.fElb} b={pose.fHand} w={8.5} color={hl('frontArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <JointDot p={pose.sh} r={4.3} color="#ffffff" />
              <JointDot p={pose.sh} r={2.6} color={hl('frontArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />
            </g>
          ) : (
            <g>
              <ellipse
                cx={((pose.lHip[0] + pose.rHip[0]) / 2).toFixed(1)}
                cy="184"
                rx="34"
                ry="3.5"
                fill="rgba(15, 23, 42, 0.1)"
              />

              {/* Legs */}
              {hl('lLeg') && (
                <g>
                  <Limb a={pose.lHip} b={pose.lKnee} w={18} color={ACTIVE_GLOW} />
                  <Limb a={pose.lKnee} b={pose.lAnkle} w={15} color={ACTIVE_GLOW} />
                </g>
              )}
              {hl('rLeg') && (
                <g>
                  <Limb a={pose.rHip} b={pose.rKnee} w={18} color={ACTIVE_GLOW} />
                  <Limb a={pose.rKnee} b={pose.rAnkle} w={15} color={ACTIVE_GLOW} />
                </g>
              )}
              <Limb a={pose.lHip} b={pose.lKnee} w={11.5} color={hl('lLeg') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <Limb a={pose.lKnee} b={pose.lAnkle} w={9.5} color={hl('lLeg') ? ACTIVE_SECONDARY : FRONT_MAIN} />
              <Limb a={pose.rHip} b={pose.rKnee} w={11.5} color={hl('rLeg') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <Limb a={pose.rKnee} b={pose.rAnkle} w={9.5} color={hl('rLeg') ? ACTIVE_SECONDARY : FRONT_MAIN} />

              {/* Torso & head */}
              <polygon
                points={`${pose.lSh[0].toFixed(1)},${pose.lSh[1].toFixed(1)} ${pose.rSh[0].toFixed(1)},${pose.rSh[1].toFixed(1)} ${pose.rHip[0].toFixed(1)},${pose.rHip[1].toFixed(1)} ${pose.lHip[0].toFixed(1)},${pose.lHip[1].toFixed(1)}`}
                fill={hl('torso') ? ACTIVE_PRIMARY : TORSO_NEUTRAL}
                stroke={hl('torso') ? ACTIVE_PRIMARY : TORSO_NEUTRAL}
                strokeWidth="8"
                strokeLinejoin="round"
              />
              <circle cx={pose.head[0].toFixed(1)} cy={pose.head[1].toFixed(1)} r="11" fill={TORSO_NEUTRAL} />

              {/* Left arm */}
              {hl('lArm') && (
                <g>
                  <Limb a={pose.lSh} b={pose.lElb} w={15} color={ACTIVE_GLOW} />
                  <circle cx={pose.lSh[0].toFixed(1)} cy={pose.lSh[1].toFixed(1)} r="10" fill={ACTIVE_GLOW} />
                </g>
              )}
              <Limb a={pose.lSh} b={pose.lElb} w={9} color={hl('lArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <Limb a={pose.lElb} b={pose.lHand} w={8} color={hl('lArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />

              {/* Right arm */}
              {hl('rArm') && (
                <g>
                  <Limb a={pose.rSh} b={pose.rElb} w={15} color={ACTIVE_GLOW} />
                  <circle cx={pose.rSh[0].toFixed(1)} cy={pose.rSh[1].toFixed(1)} r="10" fill={ACTIVE_GLOW} />
                </g>
              )}
              <Limb a={pose.rSh} b={pose.rElb} w={9} color={hl('rArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <Limb a={pose.rElb} b={pose.rHand} w={8} color={hl('rArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />
              <JointDot p={pose.rElb} r={4} color="#ffffff" />
              <JointDot p={pose.rElb} r={2.5} color={hl('rArm') ? ACTIVE_PRIMARY : FRONT_MAIN} />
            </g>
          )}

          <PropsFront
            prop={demo.prop}
            view={view}
            propMeta={demo.propMeta}
            pose={pose}
            progress={progress}
          />
        </svg>
      </div>

      <div className="exercise-demo-controls">
        <div className="exercise-demo-play-row">
          <button
            type="button"
            className="exercise-demo-btn exercise-demo-btn--primary"
            data-testid="demo-play-toggle"
            onClick={() => setPlaying(prev => !prev)}
            aria-label={playLabel}
          >
            {playLabel}
          </button>
          <input
            type="range"
            min="0"
            max="1000"
            value={Math.round(progress * 1000)}
            onChange={event => {
              setPlaying(false);
              setProgress(Number(event.target.value) / 1000);
            }}
            className="exercise-demo-scrubber"
            data-testid="demo-scrubber"
            aria-label={en ? 'Animation progress' : '動畫進度'}
            title={reducedMotion ? (en ? 'Reduced motion enabled; scrub or press Play' : '已啟用減少動態效果，可拖曳或點播放') : undefined}
          />
        </div>
        <div className="exercise-demo-toggles">
          <button
            type="button"
            className="exercise-demo-btn"
            data-testid="demo-speed-toggle"
            onClick={() => setSpeed(prev => (prev === 1 ? 0.5 : 1))}
            aria-label={en ? `Playback speed ${speedLabel}` : `播放速度 ${speedLabel}`}
          >
            {speedLabel}
          </button>
          <button
            type="button"
            className={`exercise-demo-btn${showHighlight ? ' exercise-demo-btn--active' : ''}`}
            data-testid="demo-highlight-toggle"
            aria-pressed={showHighlight}
            onClick={() => setShowHighlight(prev => !prev)}
          >
            {highlightLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
