import type { DiagramPresetType, FlowchartPayload, GraphPayload } from '../../types/edusage';

export function ScientificDiagramSVG({
  diagramType,
  label,
}: {
  diagramType: DiagramPresetType;
  label?: string;
}) {
  return (
    <figure className="my-3 rounded-lg border border-[#2b444d] bg-[#16272d] p-4">
      <div className="w-full overflow-x-auto">
        {diagramType === 'force_vector' || diagramType === 'free_body' ? (
          <svg viewBox="0 0 560 220" className="mx-auto h-auto w-full max-w-[560px]" role="img" aria-label={label || 'Force vector diagram'}>
            <defs>
              <marker id="arr-gold" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#f0c969" />
              </marker>
              <marker id="arr-sky" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#7dd3fc" />
              </marker>
              <marker id="arr-rose" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#fda4af" />
              </marker>
              <marker id="arr-mint" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#6ee7b7" />
              </marker>
            </defs>
            {/* Ground line */}
            <line x1="40" y1="154" x2="520" y2="154" stroke="#64838d" strokeWidth="2" />
            {[60, 100, 140, 180, 220, 260, 300, 340, 380, 420, 460, 500].map((x) => (
              <line key={x} x1={x} y1="154" x2={x - 10} y2="168" stroke="#45616b" strokeWidth="1.5" />
            ))}
            {/* Block */}
            <rect x="215" y="92" width="110" height="62" rx="4" fill="#213942" stroke="#dbe7e4" strokeWidth="2" />
            <text x="270" y="129" textAnchor="middle" fill="#f3f6f4" fontSize="18" fontFamily="Fraunces, serif">m</text>
            {/* Normal Force Up */}
            <line x1="270" y1="92" x2="270" y2="28" stroke="#7dd3fc" strokeWidth="2.5" markerEnd="url(#arr-sky)" />
            <text x="282" y="42" fill="#7dd3fc" fontSize="13" fontFamily="IBM Plex Mono, monospace">N (Normal)</text>
            {/* Weight Down */}
            <line x1="270" y1="154" x2="270" y2="208" stroke="#fda4af" strokeWidth="2.5" markerEnd="url(#arr-rose)" />
            <text x="282" y="200" fill="#fda4af" fontSize="13" fontFamily="IBM Plex Mono, monospace">W = mg</text>
            {/* Applied Force Right */}
            <line x1="325" y1="123" x2="465" y2="123" stroke="#f0c969" strokeWidth="3" markerEnd="url(#arr-gold)" />
            <text x="395" y="110" textAnchor="middle" fill="#f0c969" fontSize="13" fontFamily="IBM Plex Mono, monospace">F_applied</text>
            {/* Friction Left */}
            <line x1="215" y1="123" x2="115" y2="123" stroke="#6ee7b7" strokeWidth="2.5" markerEnd="url(#arr-mint)" />
            <text x="160" y="110" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontFamily="IBM Plex Mono, monospace">f_friction</text>
            {/* Net acceleration */}
            <line x1="355" y1="68" x2="440" y2="68" stroke="#f3f6f4" strokeWidth="1.8" strokeDasharray="5 4" markerEnd="url(#arr-gold)" />
            <text x="398" y="59" textAnchor="middle" fill="#dbe7e4" fontSize="12" fontFamily="IBM Plex Mono, monospace">a = F_net / m</text>
          </svg>
        ) : diagramType === 'receptor_pathway' ? (
          <svg viewBox="0 0 580 210" className="mx-auto h-auto w-full max-w-[580px]" role="img" aria-label={label || 'Beta receptor pathway'}>
            <rect x="20" y="68" width="120" height="72" rx="6" fill="#213942" stroke="#fda4af" strokeWidth="2" />
            <text x="80" y="99" textAnchor="middle" fill="#fda4af" fontSize="13" fontWeight="600">Beta Blocker</text>
            <text x="80" y="118" textAnchor="middle" fill="#cbd5e1" fontSize="11">Competitive</text>
            <text x="80" y="132" textAnchor="middle" fill="#cbd5e1" fontSize="11">antagonist</text>

            <line x1="142" y1="104" x2="188" y2="104" stroke="#fda4af" strokeWidth="2.5" />
            <line x1="188" y1="90" x2="188" y2="118" stroke="#fda4af" strokeWidth="3" />

            <rect x="200" y="48" width="132" height="112" rx="6" fill="#1d353e" stroke="#7dd3fc" strokeWidth="2" />
            <text x="266" y="78" textAnchor="middle" fill="#7dd3fc" fontSize="14" fontWeight="600">β₁ Receptor</text>
            <text x="266" y="102" textAnchor="middle" fill="#e2e8f0" fontSize="12">Gs Protein</text>
            <text x="266" y="122" textAnchor="middle" fill="#e2e8f0" fontSize="12">↓ Adenylyl cyclase</text>
            <text x="266" y="142" textAnchor="middle" fill="#f0c969" fontSize="12">↓ cAMP / PKA</text>

            <line x1="334" y1="104" x2="386" y2="104" stroke="#6ee7b7" strokeWidth="2" strokeDasharray="4 3" />
            <polygon points="386,98 398,104 386,110" fill="#6ee7b7" />

            <rect x="404" y="34" width="156" height="140" rx="6" fill="#213942" stroke="#6ee7b7" strokeWidth="2" />
            <text x="482" y="62" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="600">Cardiac Effects</text>
            <text x="482" y="88" textAnchor="middle" fill="#f3f6f4" fontSize="12">↓ Ca²⁺ influx</text>
            <text x="482" y="110" textAnchor="middle" fill="#f3f6f4" fontSize="12">↓ Heart Rate (SA)</text>
            <text x="482" y="132" textAnchor="middle" fill="#f3f6f4" fontSize="12">↓ Contractility</text>
            <text x="482" y="154" textAnchor="middle" fill="#f0c969" fontSize="12">↓ O₂ Demand</text>
          </svg>
        ) : diagramType === 'supply_demand' ? (
          <svg viewBox="0 0 520 220" className="mx-auto h-auto w-full max-w-[520px]" role="img" aria-label={label || 'Supply and demand equilibrium'}>
            <line x1="70" y1="24" x2="70" y2="188" stroke="#cbd5e1" strokeWidth="2" />
            <line x1="70" y1="188" x2="470" y2="188" stroke="#cbd5e1" strokeWidth="2" />
            <text x="38" y="110" fill="#cbd5e1" fontSize="13" transform="rotate(-90 38 110)" textAnchor="middle">Price (P)</text>
            <text x="270" y="210" fill="#cbd5e1" fontSize="13" textAnchor="middle">Quantity (Q)</text>
            <line x1="110" y1="168" x2="420" y2="38" stroke="#6ee7b7" strokeWidth="2.8" />
            <text x="426" y="42" fill="#6ee7b7" fontSize="13" fontWeight="600">Supply (S)</text>
            <line x1="110" y1="42" x2="420" y2="168" stroke="#7dd3fc" strokeWidth="2.8" />
            <text x="426" y="172" fill="#7dd3fc" fontSize="13" fontWeight="600">Demand (D)</text>
            <circle cx="263" cy="104" r="6" fill="#f0c969" />
            <line x1="70" y1="104" x2="263" y2="104" stroke="#f0c969" strokeDasharray="4 4" strokeWidth="1.5" />
            <line x1="263" y1="104" x2="263" y2="188" stroke="#f0c969" strokeDasharray="4 4" strokeWidth="1.5" />
            <text x="276" y="96" fill="#f0c969" fontSize="12" fontFamily="IBM Plex Mono, monospace">E* (P*, Q*)</text>
            <text x="54" y="108" fill="#f0c969" fontSize="12" textAnchor="end">P*</text>
            <text x="263" y="202" fill="#f0c969" fontSize="12" textAnchor="middle">Q*</text>
          </svg>
        ) : diagramType === 'circuit_rlc' ? (
          <svg viewBox="0 0 540 180" className="mx-auto h-auto w-full max-w-[540px]" role="img" aria-label={label || 'Series RLC circuit'}>
            <rect x="60" y="40" width="420" height="100" fill="none" stroke="#dbe7e4" strokeWidth="2" />
            {/* AC Source */}
            <circle cx="60" cy="90" r="20" fill="#16272d" stroke="#7dd3fc" strokeWidth="2" />
            <path d="M48,90 Q54,78 60,90 T72,90" fill="none" stroke="#7dd3fc" strokeWidth="2" />
            <text x="25" y="94" fill="#7dd3fc" fontSize="12" fontFamily="IBM Plex Mono, monospace">V(t)</text>
            {/* Resistor */}
            <rect x="130" y="28" width="76" height="24" fill="#16272d" />
            <polyline points="130,40 140,28 152,52 164,28 176,52 188,28 200,52 206,40" fill="none" stroke="#f0c969" strokeWidth="2.5" />
            <text x="168" y="20" textAnchor="middle" fill="#f0c969" fontSize="13">R</text>
            {/* Inductor */}
            <rect x="250" y="28" width="84" height="24" fill="#16272d" />
            <path d="M250,40 Q260,20 270,40 Q280,20 290,40 Q300,20 310,40 Q320,20 330,40" fill="none" stroke="#6ee7b7" strokeWidth="2.5" />
            <text x="290" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="13">L</text>
            {/* Capacitor */}
            <rect x="386" y="26" width="20" height="28" fill="#16272d" />
            <line x1="388" y1="22" x2="388" y2="58" stroke="#fda4af" strokeWidth="3" />
            <line x1="402" y1="22" x2="402" y2="58" stroke="#fda4af" strokeWidth="3" />
            <text x="395" y="16" textAnchor="middle" fill="#fda4af" fontSize="13">C</text>
            <text x="270" y="166" textAnchor="middle" fill="#b3c7cc" fontSize="12" fontFamily="IBM Plex Mono, monospace">ω₀ = 1 / √(LC)   ·   Z = √(R² + (X_L − X_C)²)</text>
          </svg>
        ) : diagramType === 'cell_respiration' ? (
          <svg viewBox="0 0 580 180" className="mx-auto h-auto w-full max-w-[580px]" role="img" aria-label={label || 'Cellular respiration stages'}>
            {[
              { x: 16, title: 'Glycolysis', sub: 'Cytosol · 2 ATP', color: '#7dd3fc' },
              { x: 164, title: 'Pyruvate Ox.', sub: 'Mito Matrix', color: '#b3c7cc' },
              { x: 312, title: 'Krebs Cycle', sub: '2 ATP · NADH', color: '#f0c969' },
              { x: 454, title: 'ETC / OXPHOS', sub: '~28–32 ATP', color: '#6ee7b7' },
            ].map((node, i) => (
              <g key={node.title}>
                <rect x={node.x} y="46" width="112" height="76" rx="6" fill="#213942" stroke={node.color} strokeWidth="2" />
                <text x={node.x + 56} y="79" textAnchor="middle" fill={node.color} fontSize="13" fontWeight="600">{node.title}</text>
                <text x={node.x + 56} y="102" textAnchor="middle" fill="#e2e8f0" fontSize="11">{node.sub}</text>
                {i < 3 && (
                  <line x1={node.x + 114} y1="84" x2={node.x + 146} y2="84" stroke="#cbd5e1" strokeWidth="2" />
                )}
              </g>
            ))}
            <text x="290" y="156" textAnchor="middle" fill="#b3c7cc" fontSize="12" fontFamily="IBM Plex Mono, monospace">C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O + ATP</text>
          </svg>
        ) : diagramType === 'cardiac_cycle' ? (
          <svg viewBox="0 0 540 190" className="mx-auto h-auto w-full max-w-[540px]" role="img" aria-label={label || 'Cardiac pressure-volume loop'}>
            <line x1="70" y1="24" x2="70" y2="156" stroke="#cbd5e1" strokeWidth="2" />
            <line x1="70" y1="156" x2="480" y2="156" stroke="#cbd5e1" strokeWidth="2" />
            <polygon points="180,140 360,134 360,64 210,48 180,66" fill="rgba(125,211,252,0.12)" stroke="#7dd3fc" strokeWidth="2.5" />
            <circle cx="360" cy="134" r="4" fill="#f0c969" />
            <text x="372" y="138" fill="#f0c969" fontSize="11">Mitral closes (S1)</text>
            <circle cx="360" cy="64" r="4" fill="#6ee7b7" />
            <text x="372" y="68" fill="#6ee7b7" fontSize="11">Aortic opens</text>
            <circle cx="180" cy="66" r="4" fill="#fda4af" />
            <text x="172" y="54" fill="#fda4af" fontSize="11" textAnchor="end">Aortic closes (S2)</text>
            <text x="270" y="178" textAnchor="middle" fill="#cbd5e1" fontSize="12">LV Volume (mL)</text>
            <text x="34" y="92" transform="rotate(-90 34 92)" textAnchor="middle" fill="#cbd5e1" fontSize="12">Pressure (mmHg)</text>
          </svg>
        ) : diagramType === 'acid_base_curve' ? (
          <svg viewBox="0 0 540 190" className="mx-auto h-auto w-full max-w-[540px]" role="img" aria-label={label || 'Acid base titration curve'}>
            <line x1="70" y1="22" x2="70" y2="158" stroke="#cbd5e1" strokeWidth="2" />
            <line x1="70" y1="158" x2="480" y2="158" stroke="#cbd5e1" strokeWidth="2" />
            <path d="M90,142 C180,136 225,134 255,90 C285,46 330,42 440,36" fill="none" stroke="#6ee7b7" strokeWidth="3" />
            <circle cx="255" cy="90" r="5" fill="#f0c969" />
            <text x="268" y="94" fill="#f0c969" fontSize="12">Equivalence point</text>
            <circle cx="182" cy="134" r="4.5" fill="#7dd3fc" />
            <text x="182" y="122" fill="#7dd3fc" fontSize="11" textAnchor="middle">pH = pKa (buffer)</text>
            <text x="34" y="90" transform="rotate(-90 34 90)" textAnchor="middle" fill="#cbd5e1" fontSize="12">pH</text>
            <text x="275" y="178" textAnchor="middle" fill="#cbd5e1" fontSize="12">Volume of Base Added</text>
          </svg>
        ) : diagramType === 'graph_bfs' ? (
          <svg viewBox="0 0 520 190" className="mx-auto h-auto w-full max-w-[520px]" role="img" aria-label={label || 'Weighted graph shortest path'}>
            {[
              [90, 95, 220, 48, '4'],
              [90, 95, 220, 142, '2'],
              [220, 48, 360, 48, '5'],
              [220, 142, 220, 48, '1'],
              [220, 142, 360, 142, '8'],
              [360, 48, 450, 95, '3'],
              [360, 142, 450, 95, '2'],
            ].map(([x1, y1, x2, y2, w], idx) => (
              <g key={idx}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={idx === 1 || idx === 3 || idx === 2 || idx === 5 ? '#f0c969' : '#64838d'} strokeWidth={idx === 1 || idx === 3 || idx === 2 || idx === 5 ? '2.5' : '1.5'} />
                <text x={(Number(x1) + Number(x2)) / 2} y={(Number(y1) + Number(y2)) / 2 - 6} fill="#cbd5e1" fontSize="12" textAnchor="middle">{w}</text>
              </g>
            ))}
            {[
              { x: 90, y: 95, l: 'S (0)' },
              { x: 220, y: 48, l: 'A (3)' },
              { x: 220, y: 142, l: 'B (2)' },
              { x: 360, y: 48, l: 'C (8)' },
              { x: 360, y: 142, l: 'D (10)' },
              { x: 450, y: 95, l: 'T (11)' },
            ].map((n) => (
              <g key={n.l}>
                <circle cx={n.x} cy={n.y} r="22" fill="#213942" stroke="#7dd3fc" strokeWidth="2" />
                <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#f3f6f4" fontSize="11" fontFamily="IBM Plex Mono, monospace">{n.l}</text>
              </g>
            ))}
          </svg>
        ) : (
          <svg viewBox="0 0 540 160" className="mx-auto h-auto w-full max-w-[540px]" role="img" aria-label={label || 'Structured concept map'}>
            <rect x="200" y="16" width="140" height="44" rx="6" fill="#213942" stroke="#f0c969" strokeWidth="2" />
            <text x="270" y="43" textAnchor="middle" fill="#f0c969" fontSize="13" fontWeight="600">Core Principle</text>
            <line x1="230" y1="60" x2="105" y2="100" stroke="#7dd3fc" strokeWidth="2" />
            <line x1="270" y1="60" x2="270" y2="100" stroke="#6ee7b7" strokeWidth="2" />
            <line x1="310" y1="60" x2="435" y2="100" stroke="#fda4af" strokeWidth="2" />
            {[
              { x: 30, text: 'Mechanism', color: '#7dd3fc' },
              { x: 200, text: 'Evidence / Model', color: '#6ee7b7' },
              { x: 370, text: 'Application', color: '#fda4af' },
            ].map((b) => (
              <g key={b.text}>
                <rect x={b.x} y="100" width="140" height="42" rx="6" fill="#1d353e" stroke={b.color} strokeWidth="2" />
                <text x={b.x + 70} y="126" textAnchor="middle" fill="#f3f6f4" fontSize="12">{b.text}</text>
              </g>
            ))}
          </svg>
        )}
      </div>
      {label && (
        <figcaption className="mt-2.5 text-center text-xs text-[#b3c7cc]">
          {label}
        </figcaption>
      )}
    </figure>
  );
}

export function FlowchartSVG({ payload, label }: { payload: FlowchartPayload; label?: string }) {
  const steps = payload.steps.slice(0, 8);
  const vertical = payload.direction === 'vertical' || steps.length > 5;

  return (
    <figure className="my-3 rounded-lg border border-[#2b444d] bg-[#16272d] p-4">
      <div className={`flex ${vertical ? 'flex-col items-center' : 'flex-wrap items-center justify-center'} gap-2`}>
        {steps.map((step, idx) => (
          <div key={`${step}-${idx}`} className={`flex ${vertical ? 'flex-col' : 'flex-row'} items-center gap-2`}>
            <div className="min-w-[116px] max-w-[200px] rounded-md border border-[#7dd3fc]/60 bg-[#213942] px-3.5 py-2 text-center text-xs font-medium text-[#f3f6f4]">
              {step}
            </div>
            {idx < steps.length - 1 && (
              <span className="font-mono text-sm text-[#f0c969]" aria-hidden="true">
                {vertical ? '↓' : '→'}
              </span>
            )}
          </div>
        ))}
      </div>
      {label && <figcaption className="mt-2.5 text-center text-xs text-[#b3c7cc]">{label}</figcaption>}
    </figure>
  );
}

export function CoordinateGraphSVG({ payload }: { payload: GraphPayload }) {
  const width = 520;
  const height = 220;
  const padL = 58;
  const padR = 24;
  const padT = 26;
  const padB = 42;
  const xs = payload.points.map((p) => p.x);
  const ys = payload.points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs) === minX ? minX + 1 : Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys) === minY ? minY + 1 : Math.max(...ys);

  const sx = (x: number) => padL + ((x - minX) / (maxX - minX)) * (width - padL - padR);
  const sy = (y: number) => height - padB - ((y - minY) / (maxY - minY)) * (height - padT - padB);
  const polyline = payload.points.map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');

  return (
    <figure className="my-3 rounded-lg border border-[#2b444d] bg-[#16272d] p-4">
      <div className="mb-2 text-center text-xs font-semibold text-[#f3f6f4]">{payload.title}</div>
      <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto h-auto w-full max-w-[520px]" role="img" aria-label={payload.title}>
        <line x1={padL} y1={padT} x2={padL} y2={height - padB} stroke="#9fb6bd" strokeWidth="1.8" />
        <line x1={padL} y1={height - padB} x2={width - padR} y2={height - padB} stroke="#9fb6bd" strokeWidth="1.8" />
        <polyline points={polyline} fill="none" stroke="#f0c969" strokeWidth="2.6" strokeLinejoin="round" />
        {payload.points.map((p, idx) => (
          <g key={idx}>
            <circle cx={sx(p.x)} cy={sy(p.y)} r="4" fill="#7dd3fc" />
            {p.label && (
              <text x={sx(p.x)} y={sy(p.y) - 9} textAnchor="middle" fill="#e2e8f0" fontSize="10">
                {p.label}
              </text>
            )}
          </g>
        ))}
        <text x={(padL + width - padR) / 2} y={height - 10} textAnchor="middle" fill="#b3c7cc" fontSize="12">
          {payload.xLabel}
        </text>
        <text x={18} y={(padT + height - padB) / 2} transform={`rotate(-90 18 ${(padT + height - padB) / 2})`} textAnchor="middle" fill="#b3c7cc" fontSize="12">
          {payload.yLabel}
        </text>
      </svg>
      {payload.curveLabel && (
        <figcaption className="mt-1.5 text-center font-mono text-xs text-[#f0c969]">{payload.curveLabel}</figcaption>
      )}
    </figure>
  );
}
