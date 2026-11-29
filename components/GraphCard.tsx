import React, { useId, useMemo } from 'react';
import { GraphParams, GraphConfig } from '../types';
import {
  GraphView, graphPieces, graphValue, horizontalAsymptote, verticalAsymptotes,
  viewFor, niceStep, piLabel, minus, drawnDomain,
} from '../utils/methodsGraph';

// Exam-style graph in the Graph Maker Suite look: thin grid with half-unit
// minor lines, solid axes with arrowheads, serif numbers on the axes, a
// solid curve, dashed red asymptotes, open/closed end points.

interface GraphCardProps {
  params: GraphParams;
  config?: GraphConfig;
  onClick?: () => void;
  selected?: boolean;
  isCorrect?: boolean;
  isError?: boolean;
  className?: string;
}

// Drawing units (the SVG scales to the card).
const W = 320, H = 320;
const M = { l: 16, r: 26, t: 26, b: 16 };
const FONT = 13;
const SERIF = '"Times New Roman", Times, serif';

const INK = 'text-slate-900 dark:text-slate-100';
const HALO = 'stroke-white dark:stroke-slate-800';

export const GraphFigure: React.FC<{ params: GraphParams; view?: GraphView }> = ({ params, view: viewProp }) => {
  const clipId = useId().replace(/:/g, '');
  const view: GraphView = viewProp ?? params.view ?? viewFor([params]);

  const d = useMemo(() => {
    const [x0, x1] = view.x, [y0, y1] = view.y;
    const sx = (W - M.l - M.r) / (x1 - x0), sy = (H - M.t - M.b) / (y1 - y0);
    const X = (x: number) => M.l + (x - x0) * sx;
    const Y = (y: number) => M.t + (y1 - y) * sy;

    const xStep = view.pi ? Math.PI / 2 : niceStep(x1 - x0);
    const yStep = niceStep(y1 - y0);
    const steps = (lo: number, hi: number, s: number) => {
      const out: number[] = [];
      for (let i = Math.ceil(lo / s - 1e-9); i * s <= hi + 1e-9; i++) out.push(i * s);
      return out;
    };
    const minorX = steps(x0, x1, xStep / 2), minorY = steps(y0, y1, yStep / 2);
    const majorX = steps(x0, x1, xStep), majorY = steps(y0, y1, yStep);

    // Labels: every major line, or every second one when they would crowd.
    const xEvery = view.pi ? 2 : (x1 - x0) / xStep > 14 ? 2 : 1;
    const yEvery = (y1 - y0) / yStep > 14 ? 2 : 1;
    const xLabels = majorX.filter(x => Math.abs(x) > 1e-9 && Math.round(x / xStep) % xEvery === 0)
      .map(x => ({ x, text: view.pi ? piLabel(x) : minus(Math.round(x)) }));
    const yLabels = majorY.filter(y => Math.abs(y) > 1e-9 && Math.round(y / yStep) % yEvery === 0)
      .map(y => ({ y, text: minus(Math.round(y)) }));

    const pieces = graphPieces(params, view).map(pts =>
      pts.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(2)},${Y(y).toFixed(2)}`).join(''));

    const vAs = verticalAsymptotes(params, x0, x1);
    const hA = horizontalAsymptote(params);

    // End points of a restricted domain, and the start of a square-root graph.
    const ends: { x: number; y: number; open: boolean }[] = [];
    const dc = params.domainContext;
    const [lo, hi] = drawnDomain(params, view);
    if (dc?.startX !== undefined && dc.startX !== null) ends.push({ x: lo, y: graphValue(params, lo), open: !!dc.startOpen });
    else if (params.type === 'sqrt' && params.h >= x0 && params.h <= x1) ends.push({ x: params.h, y: params.k, open: false });
    if (dc?.endX !== undefined && dc.endX !== null) ends.push({ x: hi, y: graphValue(params, hi), open: !!dc.endOpen });
    // Turning point of a restricted parabola, when it is inside the domain.
    if (dc && params.type === 'quadratic' && params.h > lo && params.h < hi) ends.push({ x: params.h, y: params.k, open: false });

    return { X, Y, x0, x1, y0, y1, minorX, minorY, majorX, majorY, xLabels, yLabels, pieces, vAs, hA, ends };
  }, [params, view.x[0], view.x[1], view.y[0], view.y[1], view.pi]);

  const { X, Y, x0, x1, y0, y1 } = d;
  const left = X(x0), right = X(x1), top = Y(y1), bottom = Y(y0);
  const ox = X(0), oy = Y(0);
  const yAxisIn = x0 <= 0 && x1 >= 0, xAxisIn = y0 <= 0 && y1 >= 0;
  const tick = 4;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full block" preserveAspectRatio="xMidYMid meet" role="img"
      aria-label="graph" style={{ fontFamily: SERIF }}>
      <defs>
        <clipPath id={clipId}><rect x={left} y={top} width={right - left} height={bottom - top} /></clipPath>
      </defs>

      {/* Grid */}
      <g className="text-slate-300 dark:text-slate-600" stroke="currentColor" strokeWidth={0.35}>
        {d.minorX.map(x => <line key={`mx${x}`} x1={X(x)} y1={top} x2={X(x)} y2={bottom} />)}
        {d.minorY.map(y => <line key={`my${y}`} x1={left} y1={Y(y)} x2={right} y2={Y(y)} />)}
      </g>
      <g className="text-slate-400 dark:text-slate-500" stroke="currentColor" strokeWidth={0.6}>
        {d.majorX.map(x => <line key={`Mx${x}`} x1={X(x)} y1={top} x2={X(x)} y2={bottom} />)}
        {d.majorY.map(y => <line key={`My${y}`} x1={left} y1={Y(y)} x2={right} y2={Y(y)} />)}
        <rect x={left} y={top} width={right - left} height={bottom - top} fill="none" />
      </g>

      {/* Asymptotes */}
      <g className="text-red-600 dark:text-red-400" stroke="currentColor" strokeWidth={1.4} strokeDasharray="7 4">
        {d.vAs.map(x => <line key={`va${x}`} x1={X(x)} y1={top} x2={X(x)} y2={bottom} />)}
        {d.hA !== null && d.hA > y0 && d.hA < y1 && <line x1={left} y1={Y(d.hA)} x2={right} y2={Y(d.hA)} />}
      </g>

      {/* Axes, arrows and ticks */}
      <g className={INK} stroke="currentColor" fill="currentColor" strokeWidth={1.5}>
        {xAxisIn && <>
          <line x1={left - 6} y1={oy} x2={right + 8} y2={oy} />
          <polygon points={`${right + 16},${oy} ${right + 8},${oy - 4} ${right + 8},${oy + 4}`} stroke="none" />
          {d.majorX.map(x => <line key={`tx${x}`} x1={X(x)} y1={oy - tick} x2={X(x)} y2={oy + tick} strokeWidth={1.2} />)}
        </>}
        {yAxisIn && <>
          <line x1={ox} y1={bottom + 6} x2={ox} y2={top - 8} />
          <polygon points={`${ox},${top - 16} ${ox - 4},${top - 8} ${ox + 4},${top - 8}`} stroke="none" />
          {d.majorY.map(y => <line key={`ty${y}`} x1={ox - tick} y1={Y(y)} x2={ox + tick} y2={Y(y)} strokeWidth={1.2} />)}
        </>}
      </g>

      {/* Curve */}
      <g clipPath={`url(#${clipId})`} className={INK}>
        {d.pieces.map((p, i) => (
          <path key={i} d={p} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
      </g>

      {/* End points */}
      {d.ends.filter(e => Number.isFinite(e.y) && e.y >= y0 && e.y <= y1).map((e, i) => (
        <circle key={i} cx={X(e.x)} cy={Y(e.y)} r={4} strokeWidth={1.8}
          className={`${INK} ${e.open ? 'fill-white dark:fill-slate-800' : 'fill-current'}`} stroke="currentColor" />
      ))}

      {/* Numbers on the axes, with a halo so grid lines don't cut through them */}
      <g className={INK} fill="currentColor" fontSize={FONT} style={{ paintOrder: 'stroke' }}>
        {xAxisIn && d.xLabels.map(l => (
          <text key={`lx${l.x}`} x={X(l.x)} y={oy + tick + FONT} textAnchor="middle" strokeWidth={3} className={HALO}>{l.text}</text>
        ))}
        {yAxisIn && d.yLabels.map(l => (
          <text key={`ly${l.y}`} x={ox - tick - 3} y={Y(l.y) + FONT * 0.35} textAnchor="end" strokeWidth={3} className={HALO}>{l.text}</text>
        ))}
        {xAxisIn && yAxisIn && (
          <text x={ox - 2} y={oy + tick + FONT} textAnchor="end" strokeWidth={3} className={HALO}>0</text>
        )}
        {xAxisIn && <text x={right + 18} y={oy - 7} fontStyle="italic" fontSize={FONT + 2}>x</text>}
        {yAxisIn && <text x={ox + 8} y={top - 9} fontStyle="italic" fontSize={FONT + 2}>y</text>}
      </g>
    </svg>
  );
};

const GraphCard: React.FC<GraphCardProps> = ({ params, onClick, selected, isCorrect, isError, className = '' }) => (
  <div
    onClick={selected ? undefined : onClick}
    className={`
      relative aspect-square bg-white dark:bg-slate-800 rounded-xl border-[3px] cursor-pointer transition-all p-1
      hover:border-indigo-400 hover:shadow-xl
      ${
        selected && isCorrect ? 'border-emerald-500 shadow-emerald-500/20 shadow-md ring-4 ring-emerald-500/30' :
        selected && isError ? 'border-rose-500 shadow-rose-500/20 shadow-md ring-4 ring-rose-500/30' :
        selected ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-slate-200 dark:border-slate-700'
      }
      ${className}
    `}
  >
    <GraphFigure params={params} />
  </div>
);

export default GraphCard;
