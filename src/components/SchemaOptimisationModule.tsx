import React, { useEffect, useMemo, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowRight,
  Download,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  Search,
  CheckCircle2,
  X,
  Info,
  GitFork,
  Layers,
  MapPin,
} from 'lucide-react';
import { PerequationApiResponse, PerequationLigne, PepiniereGeo } from '../types/perequation';
import { StockLotRow, StockPerequationApiResponse } from '../types/stockPerequation';
import {
  runPerequationOptimization,
  OptimizationScope,
  OptimizationStrategy,
  normKey,
  OptimizedAllocationStep,
  OptimizedPerimeterPlan,
} from '../utils/perequationOptimizer';
import { MultiSelectFilter, MultiSelectOption } from './MultiSelectFilter';

interface SchemaOptimisationModuleProps {
  syncVersion: number;
}

type DiagramLevel = 'dranef' | 'pepiniere';

interface DiagramNode {
  id: string;
  label: string;
  sublabel: string;
  meta: string;
  volume: number; // Flowed volume inside diagram
  capacity: number; // Total available (source) or total deficit (target)
  residual: number; // Remaining stock after (source) or uncovered deficit (target)
  status?: 'full' | 'partial' | 'none';
  extraLines: string[];
}

interface DiagramFlow {
  id: string;
  sourceId: string;
  targetId: string;
  sourceLabel: string;
  targetLabel: string;
  qty: number;
  isInterDranef: boolean;
  targetStatus: 'full' | 'partial' | 'none';
  avgDistanceKm: number | null;
  essences: string[];
  transfersCount: number;
  lotIds: string[];
  planIds: string[];
  sampleStep?: OptimizedAllocationStep;
  samplePlan?: OptimizedPerimeterPlan;
}

interface SelectionFocus {
  kind: 'source' | 'target' | 'flow';
  id: string;
  label: string;
}

const fmt = (n: number): string => Math.round(n).toLocaleString('fr-FR');
const fmtPct = (n: number): string => `${n.toFixed(1).replace('.', ',')}%`;

const MAX_NODES_PER_SIDE = 12;

export const SchemaOptimisationModule: React.FC<SchemaOptimisationModuleProps> = ({
  syncVersion,
}) => {
  const [lines, setLines] = useState<PerequationLigne[]>([]);
  const [pepinieresGeo, setPepinieresGeo] = useState<PepiniereGeo[]>([]);
  const [stockLots, setStockLots] = useState<StockLotRow[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Calm decision controls
  const [level, setLevel] = useState<DiagramLevel>('dranef');
  const [scope, setScope] = useState<OptimizationScope>('inter_dranef');
  const [strategy, setStrategy] = useState<OptimizationStrategy>('nearest');

  // Synchronized multi-select filters
  const [selectedCampagnes, setSelectedCampagnes] = useState<string[]>(['2026']);
  const [selectedEssences, setSelectedEssences] = useState<string[]>([]);
  const [selectedTargetDranefs, setSelectedTargetDranefs] = useState<string[]>([]);
  const [selectedSourceDranefs, setSelectedSourceDranefs] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Synchronized interactive diagram focus
  const [focus, setFocus] = useState<SelectionFocus | null>(null);
  const [hoveredId, setHoveredId] = useState<{ kind: 'source' | 'target' | 'flow'; id: string } | null>(null);
  const [selectedTransferKey, setSelectedTransferKey] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'transfers' | 'unsatisfied'>('transfers');

  const fetchAll = useCallback(async (force = false) => {
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const [pereqRes, stockRes] = await Promise.all([
        fetch(force ? '/api/drrce/perequations?refresh=true' : '/api/drrce/perequations'),
        fetch(force ? '/api/drrce/stock-perequation/sync' : '/api/drrce/stock-perequation', {
          method: force ? 'POST' : 'GET',
        }),
      ]);

      if (!pereqRes.ok) {
        throw new Error('Impossible de charger les lignes de péréquation définitive.');
      }
      if (!stockRes.ok) {
        throw new Error('Impossible de charger les stocks restants des pépinières.');
      }

      const pereqJson: PerequationApiResponse = await pereqRes.json();
      const stockJson: StockPerequationApiResponse = await stockRes.json();

      setLines(Array.isArray(pereqJson.lines) ? pereqJson.lines : []);
      setPepinieresGeo(Array.isArray(pereqJson.pepinieresGeo) ? pereqJson.pepinieresGeo : []);
      setStockLots(Array.isArray(stockJson.lots) ? stockJson.lots : []);
      setLastUpdated(pereqJson.lastUpdated || stockJson.lastUpdated || null);
    } catch (e: any) {
      setError(e?.message || 'Erreur de communication avec le serveur.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll, syncVersion]);

  // Available campaign options (from lines)
  const campagneOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of lines) {
      const c = String(l.campagne || '').trim();
      if (c) counts.set(c, (counts.get(c) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, count]) => ({ value, label: value, count }));
  }, [lines]);

  // Filter lines by selected campaign(s) before running the optimizer
  const campaignLines = useMemo(() => {
    if (selectedCampagnes.length === 0) return lines;
    const set = new Set(selectedCampagnes);
    return lines.filter((l) => set.has(String(l.campagne || '').trim()));
  }, [lines, selectedCampagnes]);

  // Run full deterministic optimization across all species for the selected campaign, scope & strategy
  // Note: Keeping the pool unfiltered by DRANEF/status ensures realistic global stock allocation;
  // filters below slice the synchronized diagram & action plan without double-counting lots!
  const fullOptimization = useMemo(() => {
    return runPerequationOptimization(
      campaignLines,
      stockLots,
      pepinieresGeo,
      scope,
      strategy
    );
  }, [campaignLines, stockLots, pepinieresGeo, scope, strategy]);

  // Available dropdown options derived from the optimization result
  const essenceOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of fullOptimization.plans) {
      const e = p.line.essence || 'Non précisée';
      counts.set(e, (counts.get(e) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
      .map(([value, count]) => ({ value, label: value, count }));
  }, [fullOptimization.plans]);

  const targetDranefOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of fullOptimization.plans) {
      counts.set(p.line.dranef, (counts.get(p.line.dranef) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
      .map(([value, count]) => ({ value, label: value, count }));
  }, [fullOptimization.plans]);

  const sourceDranefOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of fullOptimization.plans) {
      const seen = new Set<string>();
      for (const s of p.steps) {
        if (!seen.has(s.dranefSource)) {
          seen.add(s.dranefSource);
          counts.set(s.dranefSource, (counts.get(s.dranefSource) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
      .map(([value, count]) => ({ value, label: value, count }));
  }, [fullOptimization.plans]);

  const statusOptions: MultiSelectOption[] = useMemo(() => {
    let full = 0;
    let partial = 0;
    let none = 0;
    for (const p of fullOptimization.plans) {
      if (p.status === 'full') full++;
      else if (p.status === 'partial') partial++;
      else none++;
    }
    return [
      { value: 'full', label: 'Couvert intégralement', count: full },
      { value: 'partial', label: 'Couvert partiellement', count: partial },
      { value: 'none', label: 'Sans stock disponible', count: none },
    ];
  }, [fullOptimization.plans]);

  // Flatten all filtered transfer rows + filtered plans according to active filters
  const filteredPlans = useMemo(() => {
    const q = normKey(searchQuery);
    return fullOptimization.plans.filter((p) => {
      if (selectedEssences.length > 0 && !selectedEssences.includes(p.line.essence)) {
        return false;
      }
      if (
        selectedTargetDranefs.length > 0 &&
        !selectedTargetDranefs.includes(p.line.dranef)
      ) {
        return false;
      }
      if (selectedStatuses.length > 0 && !selectedStatuses.includes(p.status)) {
        return false;
      }
      if (selectedSourceDranefs.length > 0) {
        const hasSource = p.steps.some((s) =>
          selectedSourceDranefs.includes(s.dranefSource)
        );
        if (!hasSource) return false;
      }
      if (q) {
        const hay = normKey(
          [
            p.line.dranef,
            p.line.dpanef,
            p.line.nomPerimetre,
            p.line.essence,
            p.line.numMarche,
            ...p.steps.map((s) => `${s.dranefSource} ${s.pepiniere} ${s.identifiantStock}`),
          ].join(' ')
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    fullOptimization.plans,
    selectedEssences,
    selectedTargetDranefs,
    selectedSourceDranefs,
    selectedStatuses,
    searchQuery,
  ]);

  // Detailed flat transfer lines matching current filters
  const allFilteredTransfers = useMemo(() => {
    const rows: {
      key: string;
      plan: OptimizedPerimeterPlan;
      step: OptimizedAllocationStep;
      sourceNodeId: string;
      targetNodeId: string;
      flowId: string;
    }[] = [];

    for (const p of filteredPlans) {
      for (const s of p.steps) {
        if (
          selectedSourceDranefs.length > 0 &&
          !selectedSourceDranefs.includes(s.dranefSource)
        ) {
          continue;
        }
        const sourceNodeId =
          level === 'dranef'
            ? `src:${s.dranefSource}`
            : `src:${s.dranefSource}||${s.pepiniere}`;
        const targetNodeId =
          level === 'dranef'
            ? `tgt:${p.line.dranef}`
            : `tgt:${p.line.id}`;
        const flowId = `${sourceNodeId}=>${targetNodeId}`;
        rows.push({
          key: `${p.line.id}|${s.stockId}`,
          plan: p,
          step: s,
          sourceNodeId,
          targetNodeId,
          flowId,
        });
      }
    }
    return rows.sort((a, b) => b.step.qtyProposed - a.step.qtyProposed);
  }, [filteredPlans, selectedSourceDranefs, level]);

  // Synchronized Essence summary strip (shows balance per species at a glance)
  const essenceStrip = useMemo(() => {
    const byEss = new Map<
      string,
      { essence: string; deficit: number; covered: number; residual: number; stockDispo: number; nbPerims: number }
    >();

    // Compute available stock per species (from full stockLots)
    const stockByEss = new Map<string, number>();
    for (const lot of stockLots) {
      if (lot.stockRestant > 0) {
        const k = normKey(lot.essence);
        stockByEss.set(k, (stockByEss.get(k) || 0) + lot.stockRestant);
      }
    }

    for (const p of fullOptimization.plans) {
      if (selectedTargetDranefs.length > 0 && !selectedTargetDranefs.includes(p.line.dranef)) {
        continue;
      }
      const ess = p.line.essence || 'Non précisée';
      const cur = byEss.get(ess) || {
        essence: ess,
        deficit: 0,
        covered: 0,
        residual: 0,
        stockDispo: stockByEss.get(normKey(ess)) || 0,
        nbPerims: 0,
      };
      cur.deficit += p.deficit;
      cur.covered += p.qtyCovered;
      cur.residual += p.qtyResidual;
      cur.nbPerims += 1;
      byEss.set(ess, cur);
    }
    return Array.from(byEss.values()).sort((a, b) => b.deficit - a.deficit);
  }, [fullOptimization.plans, stockLots, selectedTargetDranefs]);

  // Build nodes & aggregated flows for the 3-column SVG diagram
  const diagram = useMemo(() => {
    const srcMap = new Map<
      string,
      {
        id: string;
        label: string;
        sublabel: string;
        volume: number;
        lotsSeen: Map<string, { before: number; used: number }>;
        essences: Set<string>;
      }
    >();

    const tgtMap = new Map<
      string,
      {
        id: string;
        label: string;
        sublabel: string;
        deficit: number;
        covered: number;
        residual: number;
        nbPerims: number;
        essences: Set<string>;
      }
    >();

    const flowMap = new Map<
      string,
      {
        id: string;
        sourceId: string;
        targetId: string;
        sourceLabel: string;
        targetLabel: string;
        qty: number;
        isInterDranef: boolean;
        distNum: number;
        distDen: number;
        essences: Set<string>;
        transfersCount: number;
        lotIds: Set<string>;
        planIds: Set<string>;
        sampleStep?: OptimizedAllocationStep;
        samplePlan?: OptimizedPerimeterPlan;
      }
    >();

    // Populate targets first (so even targets with 0 coverage appear clearly)
    for (const p of filteredPlans) {
      const targetId =
        level === 'dranef' ? `tgt:${p.line.dranef}` : `tgt:${p.line.id}`;
      const label =
        level === 'dranef'
          ? p.line.dranef
          : p.line.nomPerimetre || p.line.codeAction || 'Périmètre';
      const sublabel =
        level === 'dranef'
          ? ''
          : `${p.line.dranef} · ${p.line.dpanef || '-'} · ${p.line.essence}`;

      const t = tgtMap.get(targetId) || {
        id: targetId,
        label,
        sublabel,
        deficit: 0,
        covered: 0,
        residual: 0,
        nbPerims: 0,
        essences: new Set<string>(),
      };
      t.deficit += p.deficit;
      t.covered += p.qtyCovered;
      t.residual += p.qtyResidual;
      t.nbPerims += 1;
      t.essences.add(p.line.essence);
      tgtMap.set(targetId, t);
    }

    // Populate sources & flows from transfers
    for (const tr of allFilteredTransfers) {
      const { plan: p, step: s, sourceNodeId, targetNodeId, flowId } = tr;
      const srcLabel = level === 'dranef' ? s.dranefSource : s.pepiniere;
      const srcSub =
        level === 'dranef' ? '' : `${s.dranefSource} · ${s.essence}`;

      const src = srcMap.get(sourceNodeId) || {
        id: sourceNodeId,
        label: srcLabel,
        sublabel: srcSub,
        volume: 0,
        lotsSeen: new Map<string, { before: number; used: number }>(),
        essences: new Set<string>(),
      };
      src.volume += s.qtyProposed;
      src.essences.add(s.essence);
      const prevLot = src.lotsSeen.get(s.stockId);
      if (!prevLot) {
        src.lotsSeen.set(s.stockId, { before: s.lotStockRestantAvant, used: s.qtyProposed });
      } else {
        prevLot.before = Math.max(prevLot.before, s.lotStockRestantAvant);
        prevLot.used += s.qtyProposed;
      }
      srcMap.set(sourceNodeId, src);

      const tgtLabel = level === 'dranef' ? p.line.dranef : p.line.nomPerimetre;
      const fl = flowMap.get(flowId) || {
        id: flowId,
        sourceId: sourceNodeId,
        targetId: targetNodeId,
        sourceLabel: srcLabel,
        targetLabel: tgtLabel,
        qty: 0,
        isInterDranef: s.isInterDranef,
        distNum: 0,
        distDen: 0,
        essences: new Set<string>(),
        transfersCount: 0,
        lotIds: new Set<string>(),
        planIds: new Set<string>(),
        sampleStep: s,
        samplePlan: p,
      };
      fl.qty += s.qtyProposed;
      fl.isInterDranef = fl.isInterDranef || s.isInterDranef;
      if (s.distanceKm != null) {
        fl.distNum += s.distanceKm * s.qtyProposed;
        fl.distDen += s.qtyProposed;
      }
      fl.essences.add(s.essence);
      fl.transfersCount += 1;
      fl.lotIds.add(s.stockId);
      fl.planIds.add(p.line.id);
      flowMap.set(flowId, fl);
    }

    // Lookup total remaining stock per DRANEF or nursery from full stockLots
    const totalPoolBySrc = new Map<string, number>();
    for (const lot of stockLots) {
      if (lot.stockRestant <= 0) continue;
      if (selectedEssences.length > 0 && !selectedEssences.includes(lot.essence)) continue;
      const id =
        level === 'dranef'
          ? `src:${lot.dranefOwner}`
          : `src:${lot.dranefOwner}||${lot.pepiniere}`;
      totalPoolBySrc.set(id, (totalPoolBySrc.get(id) || 0) + lot.stockRestant);
    }

    const allSources: DiagramNode[] = Array.from(srcMap.values())
      .map((s) => {
        const capacity = Math.max(
          totalPoolBySrc.get(s.id) || 0,
          s.volume
        );
        const essList = Array.from(s.essences).slice(0, 2).join(', ');
        return {
          id: s.id,
          label: s.label,
          sublabel:
            level === 'dranef'
              ? `${s.lotsSeen.size} lot${s.lotsSeen.size > 1 ? 's' : ''} mobilisé${s.lotsSeen.size > 1 ? 's' : ''}`
              : s.sublabel,
          meta: `${essList}${s.essences.size > 2 ? ` +${s.essences.size - 2}` : ''}`,
          volume: s.volume,
          capacity,
          residual: Math.max(0, capacity - s.volume),
          extraLines: [],
        };
      })
      .sort((a, b) => b.volume - a.volume);

    const allTargets: DiagramNode[] = Array.from(tgtMap.values())
      .map((t) => {
        const status: 'full' | 'partial' | 'none' =
          t.residual === 0 ? 'full' : t.covered > 0 ? 'partial' : 'none';
        const essList = Array.from(t.essences).slice(0, 2).join(', ');
        return {
          id: t.id,
          label: t.label,
          sublabel:
            level === 'dranef'
              ? `${t.nbPerims} périmètre${t.nbPerims > 1 ? 's' : ''}`
              : t.sublabel,
          meta: level === 'dranef' ? `${essList}${t.essences.size > 2 ? ` +${t.essences.size - 2}` : ''}` : '',
          volume: t.covered,
          capacity: t.deficit,
          residual: t.residual,
          status,
          extraLines: [],
        };
      })
      .sort((a, b) => b.capacity - a.capacity);

    // Cap visible nodes in detailed nursery->perimeter mode for calm readability
    const visibleSources = allSources.slice(0, MAX_NODES_PER_SIDE);
    const visibleTargets = allTargets.slice(0, MAX_NODES_PER_SIDE);
    const visibleSrcIds = new Set(visibleSources.map((s) => s.id));
    const visibleTgtIds = new Set(visibleTargets.map((t) => t.id));

    const flows: DiagramFlow[] = Array.from(flowMap.values())
      .filter((f) => visibleSrcIds.has(f.sourceId) && visibleTgtIds.has(f.targetId))
      .map((f) => {
        const tgt = tgtMap.get(f.targetId);
        const status: 'full' | 'partial' | 'none' =
          !tgt || tgt.residual === 0 ? 'full' : tgt.covered > 0 ? 'partial' : 'none';
        return {
          id: f.id,
          sourceId: f.sourceId,
          targetId: f.targetId,
          sourceLabel: f.sourceLabel,
          targetLabel: f.targetLabel,
          qty: f.qty,
          isInterDranef: f.isInterDranef,
          targetStatus: status,
          avgDistanceKm: f.distDen > 0 ? Math.round((f.distNum / f.distDen) * 10) / 10 : null,
          essences: Array.from(f.essences),
          transfersCount: f.transfersCount,
          lotIds: Array.from(f.lotIds),
          planIds: Array.from(f.planIds),
          sampleStep: f.sampleStep,
          samplePlan: f.samplePlan,
        };
      })
      .sort((a, b) => b.qty - a.qty);

    return {
      sources: visibleSources,
      targets: visibleTargets,
      flows,
      totalSourcesCount: allSources.length,
      totalTargetsCount: allTargets.length,
      hiddenSourcesCount: Math.max(0, allSources.length - visibleSources.length),
      hiddenTargetsCount: Math.max(0, allTargets.length - visibleTargets.length),
    };
  }, [filteredPlans, allFilteredTransfers, level, stockLots, selectedEssences]);

  // Clear stale focus when switching diagram level or filters invalidate it
  useEffect(() => {
    setFocus(null);
    setSelectedTransferKey(null);
  }, [level, scope, strategy]);

  // Synchronized transfers & plans respecting diagram focus
  const focusedTransfers = useMemo(() => {
    if (!focus) return allFilteredTransfers;
    if (focus.kind === 'source') {
      return allFilteredTransfers.filter((t) => t.sourceNodeId === focus.id);
    }
    if (focus.kind === 'target') {
      return allFilteredTransfers.filter((t) => t.targetNodeId === focus.id);
    }
    return allFilteredTransfers.filter((t) => t.flowId === focus.id);
  }, [allFilteredTransfers, focus]);

  const focusedPlans = useMemo(() => {
    if (!focus) return filteredPlans;
    if (focus.kind === 'target') {
      return filteredPlans.filter((p) => {
        const tid = level === 'dranef' ? `tgt:${p.line.dranef}` : `tgt:${p.line.id}`;
        return tid === focus.id;
      });
    }
    const matchingPlanIds = new Set(focusedTransfers.map((t) => t.plan.line.id));
    return filteredPlans.filter((p) => matchingPlanIds.has(p.line.id));
  }, [filteredPlans, focusedTransfers, focus, level]);

  // KPI strip synchronized with filters AND active diagram focus
  const kpis = useMemo(() => {
    const deficit = focusedPlans.reduce((s, p) => s + p.deficit, 0);
    const covered = focus
      ? focusedTransfers.reduce((s, t) => s + t.step.qtyProposed, 0)
      : focusedPlans.reduce((s, p) => s + p.qtyCovered, 0);
    const residual = Math.max(0, deficit - covered);
    const pct = deficit > 0 ? Math.round((covered / deficit) * 1000) / 10 : 0;
    const nbFull = focusedPlans.filter((p) => p.status === 'full').length;
    const nbPartial = focusedPlans.filter((p) => p.status === 'partial').length;
    const nbNone = focusedPlans.filter((p) => p.status === 'none').length;

    let distNum = 0;
    let distDen = 0;
    for (const tr of focusedTransfers) {
      if (tr.step.distanceKm != null) {
        distNum += tr.step.distanceKm * tr.step.qtyProposed;
        distDen += tr.step.qtyProposed;
      }
    }
    const avgDist = distDen > 0 ? Math.round((distNum / distDen) * 10) / 10 : null;

    return {
      deficit,
      covered,
      residual,
      pct,
      nbPerims: focusedPlans.length,
      nbFull,
      nbPartial,
      nbNone,
      nbTransfers: focusedTransfers.length,
      avgDist,
    };
  }, [focusedPlans, focusedTransfers, focus]);

  // Selected transfer record for inline decision card
  const selectedTransfer = useMemo(() => {
    if (!selectedTransferKey) return null;
    return allFilteredTransfers.find((t) => t.key === selectedTransferKey) || null;
  }, [allFilteredTransfers, selectedTransferKey]);

  // Compute SVG layout geometry (fixed coordinate space for crisp ribbon math)
  const SVG_W = 1080;
  const LEFT_X = 20;
  const RIGHT_X = 760;
  const NODE_W = 300;
  const RIBBON_START_X = LEFT_X + NODE_W;
  const RIBBON_END_X = RIGHT_X;
  const NODE_GAP = 14;
  const PAD_Y = 18;
  const MIN_NODE_H = 52;
  const MAX_NODE_H = 128;

  const layout = useMemo(() => {
    const computeColumn = (
      nodes: DiagramNode[],
      useCapacityAsSize: boolean
    ): {
      boxes: Map<string, { y: number; h: number; node: DiagramNode }>;
      totalH: number;
    } => {
      const weights = nodes.map((n) =>
        Math.max(1, useCapacityAsSize ? n.capacity : n.volume)
      );
      const maxWeight = Math.max(1, ...weights);
      // Use gentle square-root compression so small DRANEFs remain clickable & readable
      const scaled = weights.map((w) => Math.sqrt(w / maxWeight));
      const rawHeights = scaled.map((s) =>
        Math.round(MIN_NODE_H + s * (MAX_NODE_H - MIN_NODE_H))
      );

      let y = PAD_Y;
      const boxes = new Map<string, { y: number; h: number; node: DiagramNode }>();
      nodes.forEach((node, idx) => {
        const h = rawHeights[idx];
        boxes.set(node.id, { y, h, node });
        y += h + NODE_GAP;
      });
      return { boxes, totalH: Math.max(240, y - NODE_GAP + PAD_Y) };
    };

    const leftCol = computeColumn(diagram.sources, false);
    const rightCol = computeColumn(diagram.targets, true);
    const svgH = Math.max(leftCol.totalH, rightCol.totalH, 320);

    // Center shorter column vertically for calm visual symmetry
    const leftShift = Math.max(0, (svgH - leftCol.totalH) / 2);
    const rightShift = Math.max(0, (svgH - rightCol.totalH) / 2);

    const srcBoxes = new Map<string, { y: number; h: number; node: DiagramNode }>();
    leftCol.boxes.forEach((v, k) => srcBoxes.set(k, { ...v, y: v.y + leftShift }));

    const tgtBoxes = new Map<string, { y: number; h: number; node: DiagramNode }>();
    rightCol.boxes.forEach((v, k) => tgtBoxes.set(k, { ...v, y: v.y + rightShift }));

    // Track cumulative ribbon anchor offsets inside each node
    const srcTotals = new Map<string, number>();
    const tgtTotals = new Map<string, number>();
    for (const f of diagram.flows) {
      srcTotals.set(f.sourceId, (srcTotals.get(f.sourceId) || 0) + f.qty);
      tgtTotals.set(f.targetId, (tgtTotals.get(f.targetId) || 0) + f.qty);
    }

    const srcOffsets = new Map<string, number>();
    const tgtOffsets = new Map<string, number>();

    // Sort flows cleanly by source Y then target Y to minimize crossings
    const orderedFlows = [...diagram.flows].sort((a, b) => {
      const sa = srcBoxes.get(a.sourceId)?.y ?? 0;
      const sb = srcBoxes.get(b.sourceId)?.y ?? 0;
      if (sa !== sb) return sa - sb;
      const ta = tgtBoxes.get(a.targetId)?.y ?? 0;
      const tb = tgtBoxes.get(b.targetId)?.y ?? 0;
      return ta - tb;
    });

    const ribbons = orderedFlows.map((f) => {
      const sb = srcBoxes.get(f.sourceId)!;
      const tb = tgtBoxes.get(f.targetId)!;
      const sPad = 6;
      const tPad = 6;
      const sAvail = Math.max(10, sb.h - sPad * 2);
      const tAvail = Math.max(10, tb.h - tPad * 2);
      const sTotal = Math.max(1, srcTotals.get(f.sourceId) || 1);
      const tTotal = Math.max(1, tgtTotals.get(f.targetId) || 1);

      const sThick = Math.max(3, (f.qty / sTotal) * sAvail);
      const tThick = Math.max(3, (f.qty / tTotal) * tAvail);

      const sStart = srcOffsets.get(f.sourceId) || 0;
      const tStart = tgtOffsets.get(f.targetId) || 0;
      srcOffsets.set(f.sourceId, sStart + sThick);
      tgtOffsets.set(f.targetId, tStart + tThick);

      const sy0 = sb.y + sPad + sStart;
      const sy1 = sy0 + sThick;
      const ty0 = tb.y + tPad + tStart;
      const ty1 = ty0 + tThick;

      const cx = (RIBBON_START_X + RIBBON_END_X) / 2;
      const d = [
        `M ${RIBBON_START_X} ${sy0}`,
        `C ${cx} ${sy0}, ${cx} ${ty0}, ${RIBBON_END_X} ${ty0}`,
        `L ${RIBBON_END_X} ${ty1}`,
        `C ${cx} ${ty1}, ${cx} ${sy1}, ${RIBBON_START_X} ${sy1}`,
        'Z',
      ].join(' ');

      return {
        flow: f,
        d,
        midY: (sy0 + sy1 + ty0 + ty1) / 4,
      };
    });

    return { svgH, srcBoxes, tgtBoxes, ribbons };
  }, [diagram]);

  // Determine active highlight state (hover takes transient precedence, otherwise locked focus)
  const activeHint = hoveredId || focus;

  const isFlowActive = (f: DiagramFlow): boolean => {
    if (!activeHint) return true;
    if (activeHint.kind === 'flow') return f.id === activeHint.id;
    if (activeHint.kind === 'source') return f.sourceId === activeHint.id;
    return f.targetId === activeHint.id;
  };

  const isSourceActive = (id: string): boolean => {
    if (!activeHint) return true;
    if (activeHint.kind === 'source') return id === activeHint.id;
    if (activeHint.kind === 'flow') {
      return diagram.flows.some((f) => f.id === activeHint.id && f.sourceId === id);
    }
    return diagram.flows.some((f) => f.targetId === activeHint.id && f.sourceId === id);
  };

  const isTargetActive = (id: string): boolean => {
    if (!activeHint) return true;
    if (activeHint.kind === 'target') return id === activeHint.id;
    if (activeHint.kind === 'flow') {
      return diagram.flows.some((f) => f.id === activeHint.id && f.targetId === id);
    }
    return diagram.flows.some((f) => f.sourceId === activeHint.id && f.targetId === id);
  };

  const toggleFocus = (kind: 'source' | 'target' | 'flow', id: string, label: string) => {
    setSelectedTransferKey(null);
    setFocus((prev) => (prev && prev.kind === kind && prev.id === id ? null : { kind, id, label }));
  };

  const toggleEssenceChip = (essence: string) => {
    setFocus(null);
    setSelectedEssences((prev) =>
      prev.includes(essence) ? prev.filter((e) => e !== essence) : [...prev, essence]
    );
  };

  const resetAllFilters = () => {
    setSelectedCampagnes(['2026']);
    setSelectedEssences([]);
    setSelectedTargetDranefs([]);
    setSelectedSourceDranefs([]);
    setSelectedStatuses([]);
    setSearchQuery('');
    setFocus(null);
    setSelectedTransferKey(null);
  };

  const activeFiltersCount =
    selectedEssences.length +
    selectedTargetDranefs.length +
    selectedSourceDranefs.length +
    selectedStatuses.length +
    (searchQuery.trim() ? 1 : 0) +
    (selectedCampagnes.length !== 1 || selectedCampagnes[0] !== '2026' ? 1 : 0);

  const exportPlanExcel = () => {
    const wb = XLSX.utils.book_new();
    const transferRows = focusedTransfers.map((tr) => ({
      'DRANEF Source': tr.step.dranefSource,
      'Pépinière Source': tr.step.pepiniere,
      'Identifiant Stock': tr.step.identifiantStock,
      'Marché Source': tr.step.marche,
      'Essence': tr.step.essence,
      'Qté Proposée': Math.round(tr.step.qtyProposed),
      'Stock Restant Avant': Math.round(tr.step.lotStockRestantAvant),
      'Stock Restant Après': Math.round(
        Math.max(0, tr.step.lotStockRestantAvant - tr.step.qtyProposed)
      ),
      'Distance (km)': tr.step.distanceKm ?? '',
      'Type Transfert': tr.step.isInterDranef ? 'Inter-DRANEF' : 'Intra-DRANEF',
      'DRANEF Demandeur': tr.plan.line.dranef,
      'DPANEF': tr.plan.line.dpanef,
      'Périmètre': tr.plan.line.nomPerimetre,
      'N° Marché Périmètre': tr.plan.line.numMarche,
      'Déficit Périmètre': Math.round(tr.plan.deficit),
      'Statut après Plan':
        tr.plan.status === 'full'
          ? 'Couvert'
          : tr.plan.status === 'partial'
          ? 'Partiel'
          : 'Sans stock',
    }));

    const ws1 = XLSX.utils.json_to_sheet(transferRows);
    XLSX.utils.book_append_sheet(wb, ws1, 'Ordres_Transfert');

    const perimRows = focusedPlans.map((p) => ({
      DRANEF: p.line.dranef,
      DPANEF: p.line.dpanef,
      Périmètre: p.line.nomPerimetre,
      Essence: p.line.essence,
      Campagne: p.line.campagne,
      Déficit: Math.round(p.deficit),
      'Couvert par le plan': Math.round(p.qtyCovered),
      'Reliquat final': Math.round(p.qtyResidual),
      '% Couverture': p.coveragePct,
      Statut:
        p.status === 'full'
          ? 'Couvert'
          : p.status === 'partial'
          ? 'Partiel'
          : 'Sans stock',
      'Sources recommandées': p.steps
        .map((s) => `${s.pepiniere} (${s.dranefSource}) : ${fmt(s.qtyProposed)}`)
        .join(' | '),
    }));
    const ws2 = XLSX.utils.json_to_sheet(perimRows);
    XLSX.utils.book_append_sheet(wb, ws2, 'Bilan_Perimetres');

    const tag = focus ? `_${normKey(focus.label).replace(/\s+/g, '_')}` : '';
    XLSX.writeFile(wb, `Schema_Optimisation_Perequation${tag}.xlsx`);
  };

  if (loading && lines.length === 0) {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-24 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 h-24 animate-pulse" />
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-[420px] animate-pulse" />
      </div>
    );
  }

  if (error && lines.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto" />
        <p className="text-sm font-semibold text-slate-900">
          Impossible de charger le schéma d’optimisation
        </p>
        <p className="text-xs text-slate-500 max-w-md mx-auto">{error}</p>
        <button
          type="button"
          onClick={() => fetchAll(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Réessayer
        </button>
      </div>
    );
  }

  const flowColor = (f: DiagramFlow): string => {
    if (f.targetStatus === 'full') return '#0f766e'; // Deep calm teal
    if (f.isInterDranef) return '#0369a1'; // Clear slate blue
    return '#b45309'; // Calm amber for partial
  };

  return (
    <div className="space-y-5">
      {/* Calm Header & Primary Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Schéma d’Optimisation de la Péréquation
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
            Visualisez en un coup d’œil d’où prélever les plants restants pour combler les déficits.
            Cliquez sur une source, un flux ou une destination pour synchroniser tout le plan.
          </p>
          {lastUpdated && (
            <p className="text-[11px] text-slate-400">
              Données synchronisées le{' '}
              {new Date(lastUpdated).toLocaleString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportPlanExcel}
            disabled={focusedTransfers.length === 0 && focusedPlans.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Exporter le plan (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => fetchAll(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Actualisation...' : 'Recalculer'}
          </button>
        </div>
      </div>

      {/* Synchronized Control Bar: Scenario + Multi-Select Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented View Level */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setLevel('dranef')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  level === 'dranef'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GitFork className="w-3.5 h-3.5" />
                Vue DRANEF → DRANEF
              </button>
              <button
                type="button"
                onClick={() => setLevel('pepiniere')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  level === 'pepiniere'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Vue Pépinières → Périmètres
              </button>
            </div>

            {/* Scope */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setScope('inter_dranef')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  scope === 'inter_dranef'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inter-DRANEF
              </button>
              <button
                type="button"
                onClick={() => setScope('all_dranefs')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  scope === 'all_dranefs'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Toutes DRANEF
              </button>
            </div>

            {/* Priority Strategy */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setStrategy('nearest')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  strategy === 'nearest'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapPin className="w-3 h-3" />
                Plus proche (km)
              </button>
              <button
                type="button"
                onClick={() => setStrategy('largest')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  strategy === 'largest'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Plus grand stock
              </button>
            </div>
          </div>

          {(activeFiltersCount > 0 || focus) && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser
            </button>
          )}
        </div>

        {/* Multi-Select Filter Row */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          <div className="relative flex-1 min-w-[190px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher périmètre, pépinière, essence..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-colors"
            />
          </div>

          <MultiSelectFilter
            label="Campagne"
            allLabel="Toutes"
            options={campagneOptions}
            selected={selectedCampagnes}
            onChange={(next) => {
              setSelectedCampagnes(next);
              setFocus(null);
            }}
          />

          <MultiSelectFilter
            label="Essence"
            allLabel="Toutes"
            options={essenceOptions}
            selected={selectedEssences}
            onChange={(next) => {
              setSelectedEssences(next);
              setFocus(null);
            }}
          />

          <MultiSelectFilter
            label="DRANEF source"
            allLabel="Toutes"
            options={sourceDranefOptions}
            selected={selectedSourceDranefs}
            onChange={(next) => {
              setSelectedSourceDranefs(next);
              setFocus(null);
            }}
          />

          <MultiSelectFilter
            label="DRANEF demandeur"
            allLabel="Toutes"
            options={targetDranefOptions}
            selected={selectedTargetDranefs}
            onChange={(next) => {
              setSelectedTargetDranefs(next);
              setFocus(null);
            }}
          />

          <MultiSelectFilter
            label="Couverture"
            allLabel="Toutes"
            options={statusOptions}
            selected={selectedStatuses}
            onChange={(next) => {
              setSelectedStatuses(next);
              setFocus(null);
            }}
          />
        </div>
      </div>

      {/* Synchronized KPI Strip (4 flat, airy metrics) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-slate-500">
            {focus ? `Déficit ciblé` : 'Déficit initial à couvrir'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {fmt(kpis.deficit)}
          </div>
          <div className="text-xs text-slate-500">
            {kpis.nbPerims} périmètre{kpis.nbPerims > 1 ? 's' : ''}
            <span className="mx-1.5" aria-hidden="true">·</span>
            plants manquants
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-teal-800">
            Récupérable par le schéma
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-800">
            {fmt(kpis.covered)}
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-teal-800">{fmtPct(kpis.pct)}</span> couvert
            <span className="mx-1.5" aria-hidden="true">·</span>
            {kpis.nbFull} soldé{kpis.nbFull > 1 ? 's' : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-amber-800">
            Reliquat non couvert
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-800">
            {fmt(kpis.residual)}
          </div>
          <div className="text-xs text-slate-500">
            {kpis.nbPartial} partiel{kpis.nbPartial > 1 ? 's' : ''}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {kpis.nbNone} sans stock
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-slate-500">
            Ordres de transfert
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {kpis.nbTransfers}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {kpis.avgDist != null ? `${kpis.avgDist} km moy.` : 'Distance non géocodée'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {scope === 'inter_dranef' ? 'Inter-DRANEF' : 'Toutes sources'}
          </div>
        </div>
      </div>

      {/* Calm Before / After Impact Bar */}
      {kpis.deficit > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-4">
          <div className="md:w-44 shrink-0">
            <div className="text-xs font-semibold text-slate-900">Impact global du plan</div>
            <div className="text-[11px] text-slate-500">Avant vs après réallocation</div>
          </div>
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-3 text-xs">
              <span className="w-20 shrink-0 text-slate-500">Avant</span>
              <div className="flex-1 h-2.5 bg-rose-100 rounded-full overflow-hidden">
                <div className="h-full w-full bg-rose-500/80" />
              </div>
              <span className="w-32 text-right font-mono tabular-nums text-rose-700 font-semibold shrink-0">
                -{fmt(kpis.deficit)} pl.
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="w-20 shrink-0 text-slate-700 font-medium">Après</span>
              <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                <div
                  className="h-full bg-teal-700 transition-all duration-300"
                  style={{ width: `${Math.min(100, kpis.pct)}%` }}
                />
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${Math.max(0, 100 - kpis.pct)}%` }}
                />
              </div>
              <span className="w-32 text-right font-mono tabular-nums text-teal-800 font-semibold shrink-0">
                {fmtPct(kpis.pct)} résorbé
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Synchronized Quick Essence Selector Strip */}
      {essenceStrip.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0 pr-1">
            Filtrer par essence :
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedEssences([]);
              setFocus(null);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap shrink-0 ${
              selectedEssences.length === 0
                ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Toutes ({essenceStrip.length})
          </button>
          {essenceStrip.slice(0, 14).map((e) => {
            const active = selectedEssences.includes(e.essence);
            const full = e.residual === 0;
            const none = e.covered === 0;
            return (
              <button
                key={e.essence}
                type="button"
                onClick={() => toggleEssenceChip(e.essence)}
                className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-teal-800 text-white border-teal-800 font-semibold'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="italic">{e.essence}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active
                      ? 'text-teal-100'
                      : full
                      ? 'text-teal-700'
                      : none
                      ? 'text-rose-700'
                      : 'text-amber-700'
                  }`}
                >
                  {fmt(e.deficit)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Interactive Synchronized Flow Diagram */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-slate-900">
              {level === 'dranef'
                ? 'Schéma des flux recommandés : DRANEF sources → DRANEF déficitaires'
                : 'Schéma opérationnel : Pépinières sources → Périmètres à satisfaire'}
            </h2>
            <p className="text-xs text-slate-500">
              {diagram.flows.length} flux représenté{diagram.flows.length > 1 ? 's' : ''}
              <span className="mx-1.5" aria-hidden="true">·</span>
              Survolez pour explorer, cliquez pour verrouiller et filtrer le plan d’action en dessous.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3 h-2 rounded-xs bg-teal-700 inline-block" />
              Couvert
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3 h-2 rounded-xs bg-sky-700 inline-block" />
              Inter-DRANEF
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3 h-2 rounded-xs bg-amber-600 inline-block" />
              Partiel
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3 h-2 rounded-xs bg-rose-200 border border-rose-400 inline-block" />
              Sans stock
            </span>
          </div>
        </div>

        {/* Active Focus Banner */}
        {focus && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div className="flex items-center gap-2 text-slate-800">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              <span>
                Vue synchronisée sur{' '}
                <strong>
                  {focus.kind === 'source'
                    ? 'la source'
                    : focus.kind === 'target'
                    ? 'la destination'
                    : 'le flux'}
                </strong>{' '}
                : <strong className="text-slate-900">{focus.label}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFocus(null);
                setSelectedTransferKey(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold transition-colors whitespace-nowrap"
            >
              <X className="w-3 h-3" />
              Voir tout le schéma
            </button>
          </div>
        )}

        {/* Column Titles */}
        <div className="hidden md:grid grid-cols-[300px_1fr_300px] gap-4 text-[11px] font-semibold text-slate-500 px-1">
          <div>
            {level === 'dranef'
              ? '1. Sources excédentaires (stock restant)'
              : '1. Pépinières sources (stock disponible)'}
          </div>
          <div className="text-center">2. Transferts proposés par l’algorithme</div>
          <div className="text-right">
            {level === 'dranef'
              ? '3. DRANEF à approvisionner (déficit)'
              : '3. Périmètres non satisfaits'}
          </div>
        </div>

        {/* SVG Flow Diagram Canvas */}
        {diagram.targets.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-teal-700 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              Aucun périmètre non satisfait pour ces critères
            </p>
            <p className="text-xs text-slate-500">
              Ajustez les filtres ci-dessus ou réinitialisez la vue pour afficher le schéma complet.
            </p>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser les filtres
              </button>
            )}
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${SVG_W} ${layout.svgH}`}
              className="w-full min-w-[820px] h-auto select-none"
              role="img"
              aria-label="Schéma des transferts d'optimisation de la péréquation"
            >
              {/* Ribbons (rendered behind node boxes) */}
              <g>
                {layout.ribbons.map(({ flow, d }) => {
                  const active = isFlowActive(flow);
                  const isFocused =
                    focus?.kind === 'flow' && focus.id === flow.id;
                  const isSelectedByRow =
                    selectedTransfer != null && selectedTransfer.flowId === flow.id;
                  const color = flowColor(flow);
                  return (
                    <path
                      key={flow.id}
                      d={d}
                      fill={color}
                      fillOpacity={
                        isFocused || isSelectedByRow
                          ? 0.72
                          : active
                          ? activeHint
                            ? 0.58
                            : 0.32
                          : 0.05
                      }
                      stroke={isFocused || isSelectedByRow ? '#0f172a' : color}
                      strokeWidth={isFocused || isSelectedByRow ? 1.5 : active && activeHint ? 0.8 : 0}
                      strokeOpacity={isFocused || isSelectedByRow ? 0.9 : 0.45}
                      className="cursor-pointer transition-opacity duration-150"
                      onMouseEnter={() => setHoveredId({ kind: 'flow', id: flow.id })}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() =>
                        toggleFocus(
                          'flow',
                          flow.id,
                          `${flow.sourceLabel} → ${flow.targetLabel}`
                        )
                      }
                    >
                      <title>
                        {`${flow.sourceLabel} → ${flow.targetLabel} : ${fmt(flow.qty)} plants` +
                          (flow.avgDistanceKm != null ? ` · ~${flow.avgDistanceKm} km` : '') +
                          ` · ${flow.essences.join(', ')}`}
                      </title>
                    </path>
                  );
                })}
              </g>

              {/* Empty-state hint in center if there are targets but 0 matching stock flows */}
              {diagram.flows.length === 0 && (
                <text
                  x={SVG_W / 2}
                  y={layout.svgH / 2}
                  textAnchor="middle"
                  className="fill-slate-400 text-[13px] font-medium"
                >
                  Aucun stock restant compatible disponible pour ces essences
                </text>
              )}

              {/* Left Column: Sources */}
              <g>
                {Array.from(layout.srcBoxes.values()).map(({ y, h, node }) => {
                  const active = isSourceActive(node.id);
                  const isLocked = focus?.kind === 'source' && focus.id === node.id;
                  const usedRatio =
                    node.capacity > 0 ? Math.min(1, node.volume / node.capacity) : 0;
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${LEFT_X}, ${y})`}
                      className="cursor-pointer transition-opacity duration-150"
                      style={{ opacity: active ? 1 : 0.25 }}
                      onMouseEnter={() => setHoveredId({ kind: 'source', id: node.id })}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => toggleFocus('source', node.id, node.label)}
                    >
                      <rect
                        width={NODE_W}
                        height={h}
                        rx={8}
                        fill={isLocked ? '#f0fdfa' : '#ffffff'}
                        stroke={isLocked ? '#0f766e' : active && activeHint ? '#64748b' : '#cbd5e1'}
                        strokeWidth={isLocked ? 2 : 1}
                      />
                      {/* Thin vertical mobilization indicator bar on right edge touching ribbon */}
                      <rect
                        x={NODE_W - 5}
                        y={4}
                        width={4}
                        height={Math.max(4, h - 8)}
                        rx={2}
                        fill="#e2e8f0"
                      />
                      <rect
                        x={NODE_W - 5}
                        y={4 + (h - 8) * (1 - usedRatio)}
                        width={4}
                        height={Math.max(4, (h - 8) * usedRatio)}
                        rx={2}
                        fill="#0f766e"
                      />

                      <text
                        x={12}
                        y={19}
                        className="fill-slate-900 text-[12px] font-bold"
                      >
                        {node.label.length > 30 ? `${node.label.slice(0, 29)}…` : node.label}
                      </text>
                      <text
                        x={12}
                        y={34}
                        className="fill-slate-500 text-[10.5px]"
                      >
                        {node.sublabel}
                        {node.meta ? ` · ${node.meta}` : ''}
                      </text>
                      <text
                        x={12}
                        y={h - 9}
                        className="fill-teal-800 text-[10.5px] font-mono font-semibold"
                      >
                        -{fmt(node.volume)} pl. proposés
                      </text>
                      <text
                        x={NODE_W - 14}
                        y={h - 9}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        reste {fmt(node.residual)}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Right Column: Targets */}
              <g>
                {Array.from(layout.tgtBoxes.values()).map(({ y, h, node }) => {
                  const active = isTargetActive(node.id);
                  const isLocked = focus?.kind === 'target' && focus.id === node.id;
                  const covRatio =
                    node.capacity > 0 ? Math.min(1, node.volume / node.capacity) : 0;
                  const strokeBase =
                    isLocked
                      ? '#0f172a'
                      : node.status === 'none'
                      ? '#fca5a5'
                      : active && activeHint
                      ? '#64748b'
                      : '#cbd5e1';
                  const fillBase = isLocked
                    ? '#f8fafc'
                    : node.status === 'none'
                    ? '#fff1f2'
                    : '#ffffff';
                  const barColor =
                    node.status === 'full'
                      ? '#0f766e'
                      : node.status === 'partial'
                      ? '#d97706'
                      : '#e11d48';

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${RIGHT_X}, ${y})`}
                      className="cursor-pointer transition-opacity duration-150"
                      style={{ opacity: active ? 1 : 0.25 }}
                      onMouseEnter={() => setHoveredId({ kind: 'target', id: node.id })}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => toggleFocus('target', node.id, node.label)}
                    >
                      <rect
                        width={NODE_W}
                        height={h}
                        rx={8}
                        fill={fillBase}
                        stroke={strokeBase}
                        strokeWidth={isLocked ? 2 : 1}
                      />
                      {/* Thin coverage bar on left edge touching ribbon */}
                      <rect
                        x={1}
                        y={4}
                        width={4}
                        height={Math.max(4, h - 8)}
                        rx={2}
                        fill="#e2e8f0"
                      />
                      <rect
                        x={1}
                        y={4 + (h - 8) * (1 - covRatio)}
                        width={4}
                        height={Math.max(4, (h - 8) * covRatio)}
                        rx={2}
                        fill={barColor}
                      />

                      <text
                        x={14}
                        y={19}
                        className="fill-slate-900 text-[12px] font-bold"
                      >
                        {node.label.length > 30 ? `${node.label.slice(0, 29)}…` : node.label}
                      </text>
                      <text
                        x={14}
                        y={34}
                        className="fill-slate-500 text-[10.5px]"
                      >
                        {node.sublabel.length > 38 ? `${node.sublabel.slice(0, 37)}…` : node.sublabel}
                      </text>
                      <text
                        x={14}
                        y={h - 9}
                        className={`text-[10.5px] font-mono font-semibold ${
                          node.status === 'full'
                            ? 'fill-teal-800'
                            : node.status === 'partial'
                            ? 'fill-amber-800'
                            : 'fill-rose-700'
                        }`}
                      >
                        +{fmt(node.volume)} / {fmt(node.capacity)}
                      </text>
                      <text
                        x={NODE_W - 12}
                        y={h - 9}
                        textAnchor="end"
                        className={`text-[10px] font-semibold ${
                          node.status === 'full'
                            ? 'fill-teal-700'
                            : node.status === 'partial'
                            ? 'fill-amber-700'
                            : 'fill-rose-700'
                        }`}
                      >
                        {node.status === 'full'
                          ? 'Couvert'
                          : node.status === 'partial'
                          ? `-${fmt(node.residual)}`
                          : 'Sans stock'}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        )}

        {(diagram.hiddenSourcesCount > 0 || diagram.hiddenTargetsCount > 0) && (
          <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            <Info className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span>
              Pour garder le schéma lisible, les {MAX_NODES_PER_SIDE} plus grands volumes sont affichés de chaque côté
              ({diagram.hiddenSourcesCount} source{diagram.hiddenSourcesCount > 1 ? 's' : ''} et{' '}
              {diagram.hiddenTargetsCount} cible{diagram.hiddenTargetsCount > 1 ? 's' : ''} supplémentaires dans le tableau ci-dessous — filtrez par DRANEF ou essence pour les isoler).
            </span>
          </div>
        )}
      </div>

      {/* Inline Decision Card when a user clicks a specific row */}
      {selectedTransfer && (
        <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-teal-300">
              Ordre de transfert sélectionné · {selectedTransfer.step.isInterDranef ? 'Transfert inter-DRANEF' : 'Transfert intra-DRANEF'}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base font-bold">
              <span>{selectedTransfer.step.pepiniere}</span>
              <span className="text-slate-400 font-normal text-xs">({selectedTransfer.step.dranefSource})</span>
              <ArrowRight className="w-4 h-4 text-teal-300 shrink-0" />
              <span>{selectedTransfer.plan.line.nomPerimetre}</span>
              <span className="text-slate-400 font-normal text-xs">({selectedTransfer.plan.line.dranef})</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 font-mono tabular-nums">
              <span>Essence : <strong className="text-white font-sans italic">{selectedTransfer.step.essence}</strong></span>
              <span>Qté proposée : <strong className="text-teal-300">{fmt(selectedTransfer.step.qtyProposed)} pl.</strong></span>
              <span>Stock lot avant → après : <strong className="text-white">{fmt(selectedTransfer.step.lotStockRestantAvant)} → {fmt(Math.max(0, selectedTransfer.step.lotStockRestantAvant - selectedTransfer.step.qtyProposed))}</strong></span>
              {selectedTransfer.step.distanceKm != null && (
                <span>Distance : <strong className="text-white">{selectedTransfer.step.distanceKm} km</strong></span>
              )}
              <span>Lot : <strong className="text-white">{selectedTransfer.step.identifiantStock}</strong></span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedTransferKey(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start lg:self-center"
          >
            <X className="w-3.5 h-3.5" />
            Fermer
          </button>
        </div>
      )}

      {/* Synchronized Action Plan Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setDetailTab('transfers')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                detailTab === 'transfers'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ordres de transfert ({focusedTransfers.length})
            </button>
            <button
              type="button"
              onClick={() => setDetailTab('unsatisfied')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                detailTab === 'unsatisfied'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bilan par périmètre ({focusedPlans.length})
            </button>
          </div>
          <div className="text-xs text-slate-500">
            Synchronisé en temps réel avec le schéma ci-dessus
          </div>
        </div>

        {detailTab === 'transfers' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4 whitespace-nowrap">Source (DRANEF / Pépinière)</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Essence</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Destination (DRANEF / Périmètre)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Qté proposée</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Stock lot après</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Distance</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Nature</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {focusedTransfers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Aucun ordre de transfert ne correspond à cette sélection.
                    </td>
                  </tr>
                ) : (
                  focusedTransfers.slice(0, 120).map((tr) => {
                    const isSelected = selectedTransferKey === tr.key;
                    const after = Math.max(
                      0,
                      tr.step.lotStockRestantAvant - tr.step.qtyProposed
                    );
                    return (
                      <tr
                        key={tr.key}
                        onClick={() =>
                          setSelectedTransferKey(isSelected ? null : tr.key)
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-teal-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {tr.step.pepiniere}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {tr.step.dranefSource}
                            <span className="mx-1" aria-hidden="true">·</span>
                            {tr.step.identifiantStock}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 italic text-slate-800 whitespace-nowrap">
                          {tr.step.essence}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">
                            {tr.plan.line.nomPerimetre}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {tr.plan.line.dranef}
                            <span className="mx-1" aria-hidden="true">·</span>
                            {tr.plan.line.dpanef || '-'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-teal-800 whitespace-nowrap">
                          +{fmt(tr.step.qtyProposed)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {fmt(after)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {tr.step.distanceKm != null ? `${tr.step.distanceKm} km` : '—'}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-700 font-medium">
                          {tr.step.isInterDranef ? 'Inter-DRANEF' : 'Intra-DRANEF'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            {focusedTransfers.length > 120 && (
              <div className="px-4 py-2.5 text-[11px] text-slate-500 border-t border-slate-100 bg-slate-50">
                Affichage limité aux 120 premiers transferts sur {focusedTransfers.length}. Utilisez l’export Excel pour la liste intégrale.
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4 whitespace-nowrap">Périmètre (DRANEF / DPANEF)</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Essence</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Déficit</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Couvert</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Reliquat</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">État après plan</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Sources recommandées</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {focusedPlans.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Aucun périmètre ne correspond à cette sélection.
                    </td>
                  </tr>
                ) : (
                  focusedPlans.slice(0, 120).map((p) => (
                    <tr
                      key={p.line.id}
                      onClick={() => {
                        if (level === 'pepiniere') {
                          toggleFocus('target', `tgt:${p.line.id}`, p.line.nomPerimetre);
                        } else {
                          toggleFocus('target', `tgt:${p.line.dranef}`, p.line.dranef);
                        }
                      }}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {p.line.nomPerimetre}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.line.dranef}
                          <span className="mx-1" aria-hidden="true">·</span>
                          {p.line.dpanef || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 italic text-slate-800 whitespace-nowrap">
                        {p.line.essence}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {fmt(p.deficit)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap">
                        {fmt(p.qtyCovered)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-amber-800 whitespace-nowrap">
                        {fmt(p.qtyResidual)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={
                            p.status === 'full'
                              ? 'text-teal-800'
                              : p.status === 'partial'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }
                        >
                          {p.status === 'full'
                            ? 'Couvert'
                            : p.status === 'partial'
                            ? `Partiel (${fmtPct(p.coveragePct)})`
                            : 'Sans stock'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {p.steps.length === 0 ? (
                          <span className="text-slate-400">Aucune source compatible</span>
                        ) : (
                          p.steps
                            .slice(0, 2)
                            .map((s) => `${s.pepiniere} (${fmt(s.qtyProposed)})`)
                            .join(' · ') + (p.steps.length > 2 ? ` +${p.steps.length - 2}` : '')
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {focusedPlans.length > 120 && (
              <div className="px-4 py-2.5 text-[11px] text-slate-500 border-t border-slate-100 bg-slate-50">
                Affichage limité aux 120 premiers périmètres sur {focusedPlans.length}. Utilisez l’export Excel pour le bilan intégral.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
