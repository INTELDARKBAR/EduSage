import { useId } from 'react';
import type { DiagramPresetType, FlowchartPayload, GraphPayload } from '../../types/edusage';

export function ScientificDiagramSVG({
  diagramType,
  label,
}: {
  diagramType: DiagramPresetType;
  label?: string;
}) {
  // Unique marker IDs per diagram instance so arrows never break or collide across multiple board items
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const mGold = `${uid}-gold`;
  const mSky = `${uid}-sky`;
  const mRose = `${uid}-rose`;
  const mMint = `${uid}-mint`;
  const mSlate = `${uid}-slate`;

  return (
    <figure className="my-3 rounded-lg border border-[#2b444d] bg-[#16272d] p-4">
      <div className="w-full overflow-x-auto">
        {diagramType === 'force_vector' || diagramType === 'free_body' ? (
          <svg
            viewBox="0 0 580 232"
            className="mx-auto h-auto w-full max-w-[580px]"
            role="img"
            aria-label={label || 'Force vector diagram'}
          >
            <defs>
              <marker id={mGold} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#f0c969" />
              </marker>
              <marker id={mSky} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#7dd3fc" />
              </marker>
              <marker id={mRose} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#fda4af" />
              </marker>
              <marker id={mMint} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#6ee7b7" />
              </marker>
            </defs>
            {/* Surface & hatch marks */}
            <line x1="40" y1="158" x2="540" y2="158" stroke="#64838d" strokeWidth="2" />
            {[60, 100, 140, 180, 220, 260, 300, 340, 380, 420, 460, 500, 530].map((x) => (
              <line key={x} x1={x} y1="158" x2={x - 10} y2="172" stroke="#45616b" strokeWidth="1.5" />
            ))}
            {/* Block */}
            <rect x="225" y="96" width="110" height="62" rx="4" fill="#213942" stroke="#dbe7e4" strokeWidth="2" />
            <text x="280" y="133" textAnchor="middle" fill="#f3f6f4" fontSize="18" fontFamily="Fraunces, serif">m</text>
            {/* Normal Force Up (balanced with weight) */}
            <line x1="280" y1="96" x2="280" y2="32" stroke="#7dd3fc" strokeWidth="2.6" markerEnd={`url(#${mSky})`} />
            <text x="292" y="42" fill="#7dd3fc" fontSize="12.5" fontFamily="IBM Plex Mono, monospace">N (Normal)</text>
            {/* Weight Down */}
            <line x1="280" y1="158" x2="280" y2="218" stroke="#fda4af" strokeWidth="2.6" markerEnd={`url(#${mRose})`} />
            <text x="292" y="210" fill="#fda4af" fontSize="12.5" fontFamily="IBM Plex Mono, monospace">W = mg</text>
            {/* Applied Force Right (longer vector -> rightward net force) */}
            <line x1="335" y1="127" x2="485" y2="127" stroke="#f0c969" strokeWidth="3" markerEnd={`url(#${mGold})`} />
            <text x="410" y="114" textAnchor="middle" fill="#f0c969" fontSize="12.5" fontFamily="IBM Plex Mono, monospace">F_applied</text>
            {/* Friction Left (shorter opposing vector) */}
            <line x1="225" y1="127" x2="125" y2="127" stroke="#6ee7b7" strokeWidth="2.6" markerEnd={`url(#${mMint})`} />
            <text x="172" y="114" textAnchor="middle" fill="#6ee7b7" fontSize="12.5" fontFamily="IBM Plex Mono, monospace">f_friction</text>
            {/* Net acceleration arrow cleanly above applied force */}
            <line x1="392" y1="68" x2="480" y2="68" stroke="#f3f6f4" strokeWidth="1.8" strokeDasharray="5 4" markerEnd={`url(#${mGold})`} />
            <text x="436" y="57" textAnchor="middle" fill="#dbe7e4" fontSize="11.5" fontFamily="IBM Plex Mono, monospace">a = F_net / m</text>
          </svg>
        ) : diagramType === 'receptor_pathway' ? (
          <svg
            viewBox="0 0 600 220"
            className="mx-auto h-auto w-full max-w-[600px]"
            role="img"
            aria-label={label || 'Beta receptor blockade pathway'}
          >
            <defs>
              <marker id={mMint} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#6ee7b7" />
              </marker>
            </defs>
            <rect x="18" y="72" width="124" height="74" rx="6" fill="#213942" stroke="#fda4af" strokeWidth="2" />
            <text x="80" y="102" textAnchor="middle" fill="#fda4af" fontSize="13" fontWeight="600">Beta Blocker</text>
            <text x="80" y="121" textAnchor="middle" fill="#cbd5e1" fontSize="11">Competitive</text>
            <text x="80" y="135" textAnchor="middle" fill="#cbd5e1" fontSize="11">antagonist</text>

            {/* Inhibition T-bar */}
            <line x1="142" y1="109" x2="192" y2="109" stroke="#fda4af" strokeWidth="2.6" />
            <line x1="192" y1="93" x2="192" y2="125" stroke="#fda4af" strokeWidth="3.2" />
            <text x="167" y="96" textAnchor="middle" fill="#fda4af" fontSize="10.5" fontWeight="600">Blocks</text>

            <rect x="206" y="48" width="144" height="122" rx="6" fill="#1d353e" stroke="#7dd3fc" strokeWidth="2" />
            <text x="278" y="77" textAnchor="middle" fill="#7dd3fc" fontSize="14" fontWeight="600">β₁ Receptor</text>
            <text x="278" y="100" textAnchor="middle" fill="#e2e8f0" fontSize="12">Gs Protein (less active)</text>
            <text x="278" y="122" textAnchor="middle" fill="#e2e8f0" fontSize="12">↓ Adenylyl cyclase</text>
            <text x="278" y="144" textAnchor="middle" fill="#f0c969" fontSize="12">↓ cAMP &amp; PKA</text>

            <line x1="350" y1="109" x2="404" y2="109" stroke="#6ee7b7" strokeWidth="2.2" strokeDasharray="4 3" markerEnd={`url(#${mMint})`} />

            <rect x="412" y="34" width="170" height="148" rx="6" fill="#213942" stroke="#6ee7b7" strokeWidth="2" />
            <text x="497" y="62" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="600">Cardiac Effects</text>
            <text x="497" y="88" textAnchor="middle" fill="#f3f6f4" fontSize="12">↓ Ca²⁺ influx</text>
            <text x="497" y="110" textAnchor="middle" fill="#f3f6f4" fontSize="12">↓ Heart Rate (SA node)</text>
            <text x="497" y="132" textAnchor="middle" fill="#f3f6f4" fontSize="12">↓ Contractility</text>
            <text x="497" y="156" textAnchor="middle" fill="#f0c969" fontSize="12" fontWeight="600">↓ Myocardial O₂ Demand</text>
          </svg>
        ) : diagramType === 'supply_demand' ? (
          <svg
            viewBox="0 0 560 232"
            className="mx-auto h-auto w-full max-w-[560px]"
            role="img"
            aria-label={label || 'Supply and demand equilibrium'}
          >
            <defs>
              <marker id={mSlate} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 Z" fill="#cbd5e1" />
              </marker>
            </defs>
            <line x1="76" y1="194" x2="76" y2="22" stroke="#cbd5e1" strokeWidth="2" markerEnd={`url(#${mSlate})`} />
            <line x1="76" y1="194" x2="496" y2="194" stroke="#cbd5e1" strokeWidth="2" markerEnd={`url(#${mSlate})`} />
            <text x="34" y="110" fill="#cbd5e1" fontSize="13" transform="rotate(-90 34 110)" textAnchor="middle">Price (P)</text>
            <text x="286" y="218" fill="#cbd5e1" fontSize="13" textAnchor="middle">Quantity (Q)</text>
            {/* Supply: (120, 174) -> (420, 44) */}
            <line x1="120" y1="174" x2="420" y2="44" stroke="#6ee7b7" strokeWidth="2.8" />
            <text x="428" y="48" fill="#6ee7b7" fontSize="13" fontWeight="600">Supply (S)</text>
            {/* Demand: (120, 44) -> (420, 174) */}
            <line x1="120" y1="44" x2="420" y2="174" stroke="#7dd3fc" strokeWidth="2.8" />
            <text x="428" y="178" fill="#7dd3fc" fontSize="13" fontWeight="600">Demand (D)</text>
            {/* Exact mathematical intersection: (270, 109) */}
            <line x1="76" y1="109" x2="270" y2="109" stroke="#f0c969" strokeDasharray="4 4" strokeWidth="1.6" />
            <line x1="270" y1="109" x2="270" y2="194" stroke="#f0c969" strokeDasharray="4 4" strokeWidth="1.6" />
            <circle cx="270" cy="109" r="6" fill="#f0c969" />
            <text x="284" y="101" fill="#f0c969" fontSize="12" fontFamily="IBM Plex Mono, monospace">E* (P*, Q*)</text>
            <text x="64" y="113" fill="#f0c969" fontSize="12" textAnchor="end">P*</text>
            <text x="270" y="210" fill="#f0c969" fontSize="12" textAnchor="middle">Q*</text>
          </svg>
        ) : diagramType === 'circuit_rlc' ? (
          <svg
            viewBox="0 0 560 190"
            className="mx-auto h-auto w-full max-w-[560px]"
            role="img"
            aria-label={label || 'Series RLC circuit'}
          >
            <rect x="74" y="46" width="430" height="96" fill="none" stroke="#dbe7e4" strokeWidth="2" />
            {/* AC Source */}
            <circle cx="74" cy="94" r="20" fill="#16272d" stroke="#7dd3fc" strokeWidth="2" />
            <path d="M62,94 Q68,82 74,94 T86,94" fill="none" stroke="#7dd3fc" strokeWidth="2" />
            <text x="36" y="98" fill="#7dd3fc" fontSize="12" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">V(t)</text>
            {/* Resistor */}
            <rect x="136" y="34" width="76" height="24" fill="#16272d" />
            <polyline points="136,46 146,34 158,58 170,34 182,58 194,34 206,58 212,46" fill="none" stroke="#f0c969" strokeWidth="2.5" />
            <text x="174" y="23" textAnchor="middle" fill="#f0c969" fontSize="13" fontWeight="600">R</text>
            {/* Inductor */}
            <rect x="262" y="30" width="84" height="28" fill="#16272d" />
            <path d="M262,46 Q272,22 283,46 Q294,22 304,46 Q315,22 325,46 Q336,22 346,46" fill="none" stroke="#6ee7b7" strokeWidth="2.5" />
            <text x="304" y="21" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="600">L</text>
            {/* Capacitor */}
            <rect x="404" y="28" width="22" height="36" fill="#16272d" />
            <line x1="406" y1="26" x2="406" y2="66" stroke="#fda4af" strokeWidth="3" />
            <line x1="422" y1="26" x2="422" y2="66" stroke="#fda4af" strokeWidth="3" />
            <text x="414" y="19" textAnchor="middle" fill="#fda4af" fontSize="13" fontWeight="600">C</text>
            <text x="289" y="172" textAnchor="middle" fill="#b3c7cc" fontSize="12" fontFamily="IBM Plex Mono, monospace">ω₀ = 1 / √(LC)   ·   Z = √(R² + (X_L − X_C)²)</text>
          </svg>
        ) : diagramType === 'cell_respiration' ? (
          <svg
            viewBox="0 0 600 180"
            className="mx-auto h-auto w-full max-w-[600px]"
            role="img"
            aria-label={label || 'Cellular respiration stages'}
          >
            <defs>
              <marker id={mSlate} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#cbd5e1" />
              </marker>
            </defs>
            {[
              { x: 14, title: 'Glycolysis', sub: 'Cytosol · 2 ATP', color: '#7dd3fc' },
              { x: 168, title: 'Pyruvate Ox.', sub: 'Mito Matrix', color: '#b3c7cc' },
              { x: 322, title: 'Krebs Cycle', sub: '2 ATP · NADH', color: '#f0c969' },
              { x: 472, title: 'ETC / OXPHOS', sub: '~28–32 ATP', color: '#6ee7b7' },
            ].map((node, i) => (
              <g key={node.title}>
                <rect x={node.x} y="44" width="114" height="76" rx="6" fill="#213942" stroke={node.color} strokeWidth="2" />
                <text x={node.x + 57} y="77" textAnchor="middle" fill={node.color} fontSize="13" fontWeight="600">{node.title}</text>
                <text x={node.x + 57} y="100" textAnchor="middle" fill="#e2e8f0" fontSize="11">{node.sub}</text>
                {i < 3 && (
                  <line
                    x1={node.x + 114}
                    y1="82"
                    x2={node.x + 148}
                    y2="82"
                    stroke="#cbd5e1"
                    strokeWidth="2.2"
                    markerEnd={`url(#${mSlate})`}
                  />
                )}
              </g>
            ))}
            <text x="300" y="154" textAnchor="middle" fill="#b3c7cc" fontSize="12" fontFamily="IBM Plex Mono, monospace">C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O + ATP</text>
          </svg>
        ) : diagramType === 'cardiac_cycle' ? (
          <svg
            viewBox="0 0 580 220"
            className="mx-auto h-auto w-full max-w-[580px]"
            role="img"
            aria-label={label || 'Cardiac pressure-volume loop'}
          >
            <defs>
              <marker id={mSlate} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 Z" fill="#cbd5e1" />
              </marker>
              <marker id={mSky} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 Z" fill="#7dd3fc" />
              </marker>
            </defs>
            {/* Axes */}
            <line x1="80" y1="176" x2="80" y2="20" stroke="#cbd5e1" strokeWidth="2" markerEnd={`url(#${mSlate})`} />
            <line x1="80" y1="176" x2="510" y2="176" stroke="#cbd5e1" strokeWidth="2" markerEnd={`url(#${mSlate})`} />
            {/* Counter-clockwise physiological LV PV Loop (Filling -> Isovol. Contraction -> Ejection -> Isovol. Relaxation) */}
            <path
              d="M 190 156 L 380 152 L 380 86 Q 285 38 190 74 Z"
              fill="rgba(125,211,252,0.12)"
              stroke="#7dd3fc"
              strokeWidth="2.5"
            />
            {/* Counter-clockwise direction cues */}
            <line x1="260" y1="154.5" x2="305" y2="153.5" stroke="#7dd3fc" strokeWidth="2" markerEnd={`url(#${mSky})`} />
            <line x1="380" y1="130" x2="380" y2="108" stroke="#7dd3fc" strokeWidth="2" markerEnd={`url(#${mSky})`} />
            <line x1="305" y1="59" x2="262" y2="60" stroke="#7dd3fc" strokeWidth="2" markerEnd={`url(#${mSky})`} />
            <line x1="190" y1="100" x2="190" y2="128" stroke="#7dd3fc" strokeWidth="2" markerEnd={`url(#${mSky})`} />
            {/* Corner Valve Events */}
            <circle cx="380" cy="152" r="4.5" fill="#f0c969" />
            <text x="392" y="156" fill="#f0c969" fontSize="11">Mitral closes (S1 · EDV)</text>
            <circle cx="380" cy="86" r="4.5" fill="#6ee7b7" />
            <text x="392" y="88" fill="#6ee7b7" fontSize="11">Aortic opens</text>
            <circle cx="190" cy="74" r="4.5" fill="#fda4af" />
            <text x="178" y="66" fill="#fda4af" fontSize="11" textAnchor="end">Aortic closes (S2 · ESV)</text>
            <circle cx="190" cy="156" r="4.5" fill="#7dd3fc" />
            <text x="178" y="160" fill="#7dd3fc" fontSize="11" textAnchor="end">Mitral opens</text>
            {/* Axis ticks & labels */}
            <text x="285" y="168" textAnchor="middle" fill="#9cb6be" fontSize="10.5">Diastolic filling</text>
            <text x="285" y="42" textAnchor="middle" fill="#9cb6be" fontSize="10.5">Ventricular ejection</text>
            <text x="295" y="204" textAnchor="middle" fill="#cbd5e1" fontSize="12.5">LV Volume (mL)</text>
            <text x="34" y="100" transform="rotate(-90 34 100)" textAnchor="middle" fill="#cbd5e1" fontSize="12.5">Pressure (mmHg)</text>
          </svg>
        ) : diagramType === 'acid_base_curve' ? (
          <svg
            viewBox="0 0 560 210"
            className="mx-auto h-auto w-full max-w-[560px]"
            role="img"
            aria-label={label || 'Acid-base titration curve'}
          >
            <defs>
              <marker id={mSlate} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 Z" fill="#cbd5e1" />
              </marker>
            </defs>
            <line x1="74" y1="172" x2="74" y2="20" stroke="#cbd5e1" strokeWidth="2" markerEnd={`url(#${mSlate})`} />
            <line x1="74" y1="172" x2="500" y2="172" stroke="#cbd5e1" strokeWidth="2" markerEnd={`url(#${mSlate})`} />
            {/* Buffer region highlight */}
            <rect x="135" y="118" width="90" height="36" rx="4" fill="rgba(125,211,252,0.12)" stroke="#7dd3fc" strokeDasharray="3 3" strokeWidth="1" />
            <text x="180" y="164" fill="#7dd3fc" fontSize="10" textAnchor="middle">Buffer zone</text>
            {/* Titration S-curve */}
            <path d="M90,152 C155,140 230,136 268,94 C306,52 355,44 470,38" fill="none" stroke="#6ee7b7" strokeWidth="3" />
            {/* Equivalence point reference */}
            <line x1="74" y1="94" x2="268" y2="94" stroke="#f0c969" strokeDasharray="4 4" strokeWidth="1.2" />
            <line x1="268" y1="94" x2="268" y2="172" stroke="#f0c969" strokeDasharray="4 4" strokeWidth="1.2" />
            <circle cx="268" cy="94" r="5" fill="#f0c969" />
            <text x="280" y="98" fill="#f0c969" fontSize="12">Equivalence point</text>
            {/* Half-equivalence / pKa point */}
            <circle cx="180" cy="136" r="4.5" fill="#7dd3fc" />
            <text x="180" y="112" fill="#7dd3fc" fontSize="11" textAnchor="middle">pH = pKₐ</text>
            <text x="34" y="96" transform="rotate(-90 34 96)" textAnchor="middle" fill="#cbd5e1" fontSize="12.5">pH</text>
            <text x="286" y="198" textAnchor="middle" fill="#cbd5e1" fontSize="12.5">Volume of Base Added</text>
          </svg>
        ) : diagramType === 'graph_bfs' ? (
          <svg
            viewBox="0 0 560 212"
            className="mx-auto h-auto w-full max-w-[560px]"
            role="img"
            aria-label={label || 'Weighted graph shortest path'}
          >
            {[
              { x1: 86, y1: 106, x2: 224, y2: 52, w: '4', lx: 150, ly: 66, path: false },
              { x1: 86, y1: 106, x2: 224, y2: 160, w: '2', lx: 148, ly: 148, path: true },
              { x1: 224, y1: 52, x2: 374, y2: 52, w: '5', lx: 299, ly: 39, path: true },
              { x1: 224, y1: 160, x2: 224, y2: 52, w: '1', lx: 242, ly: 110, path: true },
              { x1: 224, y1: 160, x2: 374, y2: 160, w: '8', lx: 299, ly: 179, path: false },
              { x1: 374, y1: 52, x2: 478, y2: 106, w: '3', lx: 432, ly: 66, path: true },
              { x1: 374, y1: 160, x2: 478, y2: 106, w: '2', lx: 432, ly: 148, path: false },
            ].map((e, idx) => (
              <g key={idx}>
                <line
                  x1={e.x1}
                  y1={e.y1}
                  x2={e.x2}
                  y2={e.y2}
                  stroke={e.path ? '#f0c969' : '#64838d'}
                  strokeWidth={e.path ? '2.8' : '1.6'}
                />
                <circle cx={e.lx} cy={e.ly - 4} r="10" fill="#16272d" />
                <text x={e.lx} y={e.ly} fill={e.path ? '#f0c969' : '#cbd5e1'} fontSize="12" fontWeight={e.path ? '600' : '400'} textAnchor="middle">
                  {e.w}
                </text>
              </g>
            ))}
            {[
              { x: 86, y: 106, l: 'S (0)' },
              { x: 224, y: 52, l: 'A (3)' },
              { x: 224, y: 160, l: 'B (2)' },
              { x: 374, y: 52, l: 'C (8)' },
              { x: 374, y: 160, l: 'D (10)' },
              { x: 478, y: 106, l: 'T (11)' },
            ].map((n) => (
              <g key={n.l}>
                <circle cx={n.x} cy={n.y} r="24" fill="#213942" stroke="#7dd3fc" strokeWidth="2" />
                <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#f3f6f4" fontSize="11" fontFamily="IBM Plex Mono, monospace">{n.l}</text>
              </g>
            ))}
            <text x="280" y="202" textAnchor="middle" fill="#f0c969" fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              Shortest path: S → B → A → C → T (cost = 11)
            </text>
          </svg>
        ) : diagramType === 'timeline' ? (
          <svg
            viewBox="0 0 600 176"
            className="mx-auto h-auto w-full max-w-[600px]"
            role="img"
            aria-label={label || 'Chronological timeline'}
          >
            <defs>
              <marker id={mGold} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#f0c969" />
              </marker>
            </defs>
            <line x1="36" y1="88" x2="564" y2="88" stroke="#f0c969" strokeWidth="3" markerEnd={`url(#${mGold})`} />
            {[
              { x: 96, phase: 'Phase 1', text: 'Precondition', color: '#7dd3fc', above: true },
              { x: 224, phase: 'Phase 2', text: 'Catalyst', color: '#6ee7b7', above: false },
              { x: 356, phase: 'Phase 3', text: 'Turning Point', color: '#f0c969', above: true },
              { x: 486, phase: 'Phase 4', text: 'Long-Term Impact', color: '#fda4af', above: false },
            ].map((item) => (
              <g key={item.phase}>
                <line
                  x1={item.x}
                  y1="88"
                  x2={item.x}
                  y2={item.above ? '58' : '118'}
                  stroke={item.color}
                  strokeWidth="2"
                />
                <circle cx={item.x} cy="88" r="6" fill={item.color} />
                <rect x={item.x - 58} y={item.above ? '18' : '118'} width="116" height="40" rx="6" fill="#213942" stroke={item.color} strokeWidth="1.5" />
                <text x={item.x} y={item.above ? '34' : '134'} textAnchor="middle" fill={item.color} fontSize="11" fontWeight="600">{item.phase}</text>
                <text x={item.x} y={item.above ? '49' : '149'} textAnchor="middle" fill="#e2e8f0" fontSize="10.5">{item.text}</text>
              </g>
            ))}
          </svg>
        ) : diagramType === 'anatomy_plexus' ? (
          <svg
            viewBox="0 0 620 220"
            className="mx-auto h-auto w-full max-w-[620px]"
            role="img"
            aria-label={label || 'Brachial plexus overview'}
          >
            {/* Stage headers */}
            {[
              { x: 52, t: 'Roots' },
              { x: 180, t: 'Trunks' },
              { x: 312, t: 'Cords' },
              { x: 500, t: 'Terminal Nerves' },
            ].map((h) => (
              <text key={h.t} x={h.x} y="22" textAnchor="middle" fill="#9cb6be" fontSize="11" fontWeight="600">{h.t}</text>
            ))}
            {/* Connecting lines Roots -> Trunks */}
            <line x1="74" y1="48" x2="136" y2="64" stroke="#7dd3fc" strokeWidth="2" />
            <line x1="74" y1="84" x2="136" y2="64" stroke="#7dd3fc" strokeWidth="2" />
            <line x1="74" y1="120" x2="136" y2="120" stroke="#f0c969" strokeWidth="2" />
            <line x1="74" y1="156" x2="136" y2="174" stroke="#6ee7b7" strokeWidth="2" />
            <line x1="74" y1="192" x2="136" y2="174" stroke="#6ee7b7" strokeWidth="2" />
            {/* Trunks -> Cords */}
            <line x1="224" y1="64" x2="268" y2="66" stroke="#7dd3fc" strokeWidth="2" />
            <line x1="224" y1="120" x2="268" y2="120" stroke="#f0c969" strokeWidth="2" />
            <line x1="224" y1="174" x2="268" y2="174" stroke="#6ee7b7" strokeWidth="2" />
            {/* Cords -> Nerves */}
            <line x1="356" y1="66" x2="412" y2="54" stroke="#7dd3fc" strokeWidth="1.8" />
            <line x1="356" y1="66" x2="412" y2="126" stroke="#7dd3fc" strokeWidth="1.8" />
            <line x1="356" y1="120" x2="412" y2="90" stroke="#f0c969" strokeWidth="1.8" />
            <line x1="356" y1="120" x2="412" y2="162" stroke="#f0c969" strokeWidth="1.8" />
            <line x1="356" y1="174" x2="412" y2="126" stroke="#6ee7b7" strokeWidth="1.8" />
            <line x1="356" y1="174" x2="412" y2="196" stroke="#6ee7b7" strokeWidth="1.8" />
            {/* Roots */}
            {['C5', 'C6', 'C7', 'C8', 'T1'].map((r, i) => (
              <g key={r}>
                <rect x="28" y={34 + i * 36} width="46" height="26" rx="4" fill="#213942" stroke="#cbd5e1" strokeWidth="1.5" />
                <text x="51" y={51 + i * 36} textAnchor="middle" fill="#f3f6f4" fontSize="11.5" fontFamily="IBM Plex Mono, monospace">{r}</text>
              </g>
            ))}
            {/* Trunks */}
            {[
              { y: 48, t: 'Superior', c: '#7dd3fc' },
              { y: 104, t: 'Middle', c: '#f0c969' },
              { y: 158, t: 'Inferior', c: '#6ee7b7' },
            ].map((tr) => (
              <g key={tr.t}>
                <rect x="136" y={tr.y} width="88" height="32" rx="5" fill="#1d353e" stroke={tr.c} strokeWidth="1.8" />
                <text x="180" y={tr.y + 20} textAnchor="middle" fill={tr.c} fontSize="12" fontWeight="600">{tr.t}</text>
              </g>
            ))}
            {/* Cords */}
            {[
              { y: 50, t: 'Lateral', c: '#7dd3fc' },
              { y: 104, t: 'Posterior', c: '#f0c969' },
              { y: 158, t: 'Medial', c: '#6ee7b7' },
            ].map((cd) => (
              <g key={cd.t}>
                <rect x="268" y={cd.y} width="88" height="32" rx="5" fill="#1d353e" stroke={cd.c} strokeWidth="1.8" />
                <text x="312" y={cd.y + 20} textAnchor="middle" fill={cd.c} fontSize="12" fontWeight="600">{cd.t}</text>
              </g>
            ))}
            {/* Terminal Nerves */}
            {[
              { y: 40, t: 'Musculocutaneous (C5–C7)', c: '#7dd3fc' },
              { y: 76, t: 'Axillary (C5–C6)', c: '#f0c969' },
              { y: 112, t: 'Median (C5–T1)', c: '#dbe7e4' },
              { y: 148, t: 'Radial (C5–T1)', c: '#f0c969' },
              { y: 184, t: 'Ulnar (C8–T1)', c: '#6ee7b7' },
            ].map((nv) => (
              <g key={nv.t}>
                <rect x="412" y={nv.y} width="184" height="26" rx="4" fill="#213942" stroke={nv.c} strokeWidth="1.4" />
                <text x="504" y={nv.y + 17} textAnchor="middle" fill="#f3f6f4" fontSize="10.8">{nv.t}</text>
              </g>
            ))}
          </svg>
        ) : (
          <svg
            viewBox="0 0 560 164"
            className="mx-auto h-auto w-full max-w-[560px]"
            role="img"
            aria-label={label || 'Structured concept map'}
          >
            <rect x="205" y="16" width="150" height="44" rx="6" fill="#213942" stroke="#f0c969" strokeWidth="2" />
            <text x="280" y="43" textAnchor="middle" fill="#f0c969" fontSize="13" fontWeight="600">Core Principle</text>
            <line x1="235" y1="60" x2="108" y2="102" stroke="#7dd3fc" strokeWidth="2" />
            <line x1="280" y1="60" x2="280" y2="102" stroke="#6ee7b7" strokeWidth="2" />
            <line x1="325" y1="60" x2="452" y2="102" stroke="#fda4af" strokeWidth="2" />
            {[
              { x: 38, text: 'Mechanism', color: '#7dd3fc' },
              { x: 210, text: 'Evidence / Model', color: '#6ee7b7' },
              { x: 382, text: 'Application', color: '#fda4af' },
            ].map((b) => (
              <g key={b.text}>
                <rect x={b.x} y="102" width="140" height="42" rx="6" fill="#1d353e" stroke={b.color} strokeWidth="2" />
                <text x={b.x + 70} y="128" textAnchor="middle" fill="#f3f6f4" fontSize="12">{b.text}</text>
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
  const width = 540;
  const height = 228;
  const padL = 60;
  const padR = 28;
  const padT = 28;
  const padB = 44;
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
      <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto h-auto w-full max-w-[540px]" role="img" aria-label={payload.title}>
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
