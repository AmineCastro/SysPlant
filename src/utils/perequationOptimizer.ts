import { PerequationLigne, PepiniereGeo } from '../types/perequation';
import { StockLotRow } from '../types/stockPerequation';

export type OptimizationScope = 'inter_dranef' | 'all_dranefs';
export type OptimizationStrategy = 'nearest' | 'largest';

export function normKey(value: string | null | undefined): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normDranef(value: string | null | undefined): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\s-]+/g, '')
    .replace(/^l(?=oriental)/, '')
    .replace(/^eddakhla/, 'dakhla');
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function isUnsatisfiedLine(l: PerequationLigne): boolean {
  if ((Number(l.qteManquante) || 0) > 0) return true;
  const st = normKey(l.etat);
  return st.includes('insatisfait') || st.includes('partiel');
}

export function buildPepiniereGeoLookup(
  pepinieresGeo: PepiniereGeo[]
): Map<string, PepiniereGeo> {
  const map = new Map<string, PepiniereGeo>();
  for (const p of pepinieresGeo) {
    if (!p.name) continue;
    const key = normKey(p.name);
    const prev = map.get(key);
    if (!prev || (prev.lat == null && p.lat != null)) {
      map.set(key, p);
    }
    const stripped = normKey(p.name.replace(/^p[eé]pini[eè]re\s+/i, ''));
    if (stripped) {
      const prev2 = map.get(stripped);
      if (!prev2 || (prev2.lat == null && p.lat != null)) {
        map.set(stripped, p);
      }
    }
  }
  return map;
}

export function resolvePepiniereGeo(
  name: string | null | undefined,
  lookup: Map<string, PepiniereGeo>
): PepiniereGeo | null {
  if (!name) return null;
  const k = normKey(name);
  if (!k || k === '-') return null;
  const direct = lookup.get(k);
  if (direct) return direct;
  const stripped = normKey(name.replace(/^p[eé]pini[eè]re\s+/i, ''));
  if (stripped && lookup.has(stripped)) return lookup.get(stripped)!;
  for (const [key, val] of lookup.entries()) {
    if (val.lat == null || val.lng == null) continue;
    if (k.length >= 4 && (key.includes(k) || k.includes(key))) {
      return val;
    }
  }
  return null;
}

export interface OptimizedAllocationStep {
  stockId: string;
  identifiantStock: string;
  campagne: string;
  dranefSource: string;
  pepiniere: string;
  pepLat: number | null;
  pepLng: number | null;
  essence: string;
  marche: string;
  qtyProposed: number;
  lotStockRestantAvant: number;
  distanceKm: number | null;
  isInterDranef: boolean;
}

export interface OptimizedPerimeterPlan {
  line: PerequationLigne;
  deficit: number;
  qtyCovered: number;
  qtyResidual: number;
  coveragePct: number;
  status: 'full' | 'partial' | 'none';
  steps: OptimizedAllocationStep[];
  avgDistanceKm: number | null;
  alternativeLotsCount: number;
}

export interface OptimizedLotUsage {
  lot: StockLotRow;
  pepLat: number | null;
  pepLng: number | null;
  stockRestantInitial: number;
  qtyProposed: number;
  stockRestantApres: number;
  nbPerimetresServis: number;
  dranefsBeneficiaires: string[];
}

export interface OptimizedDranefSummary {
  dranef: string;
  nbUnsatisfied: number;
  nbFull: number;
  nbPartial: number;
  nbNone: number;
  deficitTotal: number;
  qtyCovered: number;
  qtyResidual: number;
  coveragePct: number;
  interDranefSources: string[];
}

export interface OptimizationResult {
  plans: OptimizedPerimeterPlan[];
  lotUsages: OptimizedLotUsage[];
  dranefSummaries: OptimizedDranefSummary[];
  totals: {
    nbUnsatisfied: number;
    nbFull: number;
    nbPartial: number;
    nbNone: number;
    deficitTotal: number;
    qtyCovered: number;
    qtyResidual: number;
    coveragePct: number;
    stockRestantInitial: number;
    stockRestantApres: number;
    nbTransfers: number;
  };
}

export function runPerequationOptimization(
  lines: PerequationLigne[],
  stockLots: StockLotRow[],
  pepinieresGeo: PepiniereGeo[],
  scope: OptimizationScope = 'inter_dranef',
  strategy: OptimizationStrategy = 'nearest'
): OptimizationResult {
  const pepLookup = buildPepiniereGeoLookup(pepinieresGeo);

  // Clone remaining stock pool per lot (only lots with remaining stock > 0)
  const availableLots = stockLots
    .filter((l) => l.stockRestant > 0)
    .map((lot) => {
      const geo = resolvePepiniereGeo(lot.pepiniere, pepLookup);
      return {
        lot,
        essKey: normKey(lot.essence),
        ownerKey: normDranef(lot.dranefOwner),
        pepLat: geo?.lat ?? null,
        pepLng: geo?.lng ?? null,
        remaining: lot.stockRestant,
        proposed: 0,
        servedIds: new Set<string>(),
        benefDranefs: new Set<string>(),
      };
    });

  // Group lots by species for O(1) lookup
  const lotsByEss = new Map<string, typeof availableLots>();
  for (const item of availableLots) {
    if (!lotsByEss.has(item.essKey)) lotsByEss.set(item.essKey, []);
    lotsByEss.get(item.essKey)!.push(item);
  }

  // Unsatisfied perimeters sorted by largest deficit first (prioritizes major shortages cleanly)
  const unsatisfied = lines
    .filter(isUnsatisfiedLine)
    .map((l) => {
      const missing =
        (Number(l.qteManquante) || 0) > 0
          ? Number(l.qteManquante)
          : Math.max(0, (Number(l.qteBesoinReel || l.besoinInitial) || 0) - (Number(l.qteAllouee) || 0));
      return { line: l, deficit: missing };
    })
    .filter((x) => x.deficit > 0)
    .sort((a, b) => b.deficit - a.deficit);

  const plans: OptimizedPerimeterPlan[] = [];
  let nbTransfers = 0;

  for (const { line, deficit } of unsatisfied) {
    const essKey = normKey(line.essence);
    const reqDranefKey = normDranef(line.dranef);
    const allEssLots = lotsByEss.get(essKey) || [];

    // Filter candidates by scope
    const candidates = allEssLots
      .filter((c) => {
        if (scope === 'inter_dranef' && c.ownerKey === reqDranefKey) return false;
        return true;
      })
      .map((c) => {
        const dist =
          line.centroidLat != null &&
          line.centroidLng != null &&
          c.pepLat != null &&
          c.pepLng != null
            ? haversineKm(line.centroidLat, line.centroidLng, c.pepLat, c.pepLng)
            : null;
        return { item: c, dist };
      });

    // Sort candidates according to strategy
    candidates.sort((a, b) => {
      if (strategy === 'nearest') {
        const da = a.dist ?? Number.POSITIVE_INFINITY;
        const db = b.dist ?? Number.POSITIVE_INFINITY;
        if (da !== db) return da - db;
        return b.item.remaining - a.item.remaining;
      }
      if (b.item.remaining !== a.item.remaining) return b.item.remaining - a.item.remaining;
      return (a.dist ?? Number.POSITIVE_INFINITY) - (b.dist ?? Number.POSITIVE_INFINITY);
    });

    const alternativeLotsCount = candidates.filter((c) => c.item.remaining > 0).length;
    let remainingNeed = deficit;
    const steps: OptimizedAllocationStep[] = [];

    for (const cand of candidates) {
      if (remainingNeed <= 0) break;
      if (cand.item.remaining <= 0) continue;

      const qtyTake = Math.min(remainingNeed, cand.item.remaining);
      const lotBefore = cand.item.remaining;
      cand.item.remaining -= qtyTake;
      cand.item.proposed += qtyTake;
      cand.item.servedIds.add(line.id);
      cand.item.benefDranefs.add(line.dranef);
      remainingNeed -= qtyTake;
      nbTransfers++;

      steps.push({
        stockId: cand.item.lot.id,
        identifiantStock: cand.item.lot.identifiantStock,
        campagne: cand.item.lot.campagne,
        dranefSource: cand.item.lot.dranefOwner,
        pepiniere: cand.item.lot.pepiniere,
        pepLat: cand.item.pepLat,
        pepLng: cand.item.pepLng,
        essence: cand.item.lot.essence,
        marche: cand.item.lot.marche,
        qtyProposed: qtyTake,
        lotStockRestantAvant: lotBefore,
        distanceKm: cand.dist,
        isInterDranef: cand.item.ownerKey !== reqDranefKey,
      });
    }

    const qtyCovered = deficit - remainingNeed;
    const qtyResidual = remainingNeed;
    const coveragePct = deficit > 0 ? Math.round((qtyCovered / deficit) * 1000) / 10 : 0;
    const status: 'full' | 'partial' | 'none' =
      qtyResidual === 0 ? 'full' : qtyCovered > 0 ? 'partial' : 'none';

    const distSteps = steps.filter((s) => s.distanceKm != null);
    const weightedDist =
      distSteps.length > 0
        ? Math.round(
            (distSteps.reduce((acc, s) => acc + (s.distanceKm || 0) * s.qtyProposed, 0) /
              distSteps.reduce((acc, s) => acc + s.qtyProposed, 0)) *
              10
          ) / 10
        : null;

    plans.push({
      line,
      deficit,
      qtyCovered,
      qtyResidual,
      coveragePct,
      status,
      steps,
      avgDistanceKm: weightedDist,
      alternativeLotsCount,
    });
  }

  const lotUsages: OptimizedLotUsage[] = availableLots
    .map((item) => ({
      lot: item.lot,
      pepLat: item.pepLat,
      pepLng: item.pepLng,
      stockRestantInitial: item.lot.stockRestant,
      qtyProposed: item.proposed,
      stockRestantApres: item.remaining,
      nbPerimetresServis: item.servedIds.size,
      dranefsBeneficiaires: Array.from(item.benefDranefs).sort(),
    }))
    .sort((a, b) => b.qtyProposed - a.qtyProposed || b.stockRestantInitial - a.stockRestantInitial);

  // Per-DRANEF summary
  const drMap = new Map<
    string,
    {
      dranef: string;
      nbUnsatisfied: number;
      nbFull: number;
      nbPartial: number;
      nbNone: number;
      deficitTotal: number;
      qtyCovered: number;
      qtyResidual: number;
      sources: Set<string>;
    }
  >();

  for (const p of plans) {
    const dr = p.line.dranef;
    if (!drMap.has(dr)) {
      drMap.set(dr, {
        dranef: dr,
        nbUnsatisfied: 0,
        nbFull: 0,
        nbPartial: 0,
        nbNone: 0,
        deficitTotal: 0,
        qtyCovered: 0,
        qtyResidual: 0,
        sources: new Set(),
      });
    }
    const row = drMap.get(dr)!;
    row.nbUnsatisfied++;
    if (p.status === 'full') row.nbFull++;
    else if (p.status === 'partial') row.nbPartial++;
    else row.nbNone++;
    row.deficitTotal += p.deficit;
    row.qtyCovered += p.qtyCovered;
    row.qtyResidual += p.qtyResidual;
    for (const s of p.steps) {
      if (s.isInterDranef) row.sources.add(s.dranefSource);
    }
  }

  const dranefSummaries: OptimizedDranefSummary[] = Array.from(drMap.values())
    .map((r) => ({
      dranef: r.dranef,
      nbUnsatisfied: r.nbUnsatisfied,
      nbFull: r.nbFull,
      nbPartial: r.nbPartial,
      nbNone: r.nbNone,
      deficitTotal: r.deficitTotal,
      qtyCovered: r.qtyCovered,
      qtyResidual: r.qtyResidual,
      coveragePct:
        r.deficitTotal > 0 ? Math.round((r.qtyCovered / r.deficitTotal) * 1000) / 10 : 0,
      interDranefSources: Array.from(r.sources).sort(),
    }))
    .sort((a, b) => b.deficitTotal - a.deficitTotal);

  const deficitTotal = plans.reduce((s, p) => s + p.deficit, 0);
  const qtyCovered = plans.reduce((s, p) => s + p.qtyCovered, 0);
  const qtyResidual = plans.reduce((s, p) => s + p.qtyResidual, 0);
  const stockRestantInitial = availableLots.reduce((s, i) => s + i.lot.stockRestant, 0);
  const stockRestantApres = availableLots.reduce((s, i) => s + i.remaining, 0);

  return {
    plans,
    lotUsages,
    dranefSummaries,
    totals: {
      nbUnsatisfied: plans.length,
      nbFull: plans.filter((p) => p.status === 'full').length,
      nbPartial: plans.filter((p) => p.status === 'partial').length,
      nbNone: plans.filter((p) => p.status === 'none').length,
      deficitTotal,
      qtyCovered,
      qtyResidual,
      coveragePct: deficitTotal > 0 ? Math.round((qtyCovered / deficitTotal) * 1000) / 10 : 0,
      stockRestantInitial,
      stockRestantApres,
      nbTransfers,
    },
  };
}
