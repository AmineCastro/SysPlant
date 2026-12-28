import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Search,
  FileSpreadsheet,
  Download,
  MapPin,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import { PerequationLigne, PepiniereGeo } from '../types/perequation';
import { StockLotRow } from '../types/stockPerequation';
import {
  OptimizationScope,
  OptimizationStrategy,
  runPerequationOptimization,
  OptimizedPerimeterPlan,
} from '../utils/perequationOptimizer';

interface UnsatisfiedOptimizationViewProps {
  lines: PerequationLigne[];
  stockLots: StockLotRow[];
  pepinieresGeo: PepiniereGeo[];
  loadingStock: boolean;
  onRefreshStock: () => void;
  onFocusOnMap?: (lineId: string) => void;
}

type SubView = 'plans' | 'lots' | 'dranefs';
type CoverageFilter = 'all' | 'full' | 'partial' | 'none';

function fmt(n: number | null | undefined): string {
  return (Number(n) || 0).toLocaleString('fr-FR');
}

export const UnsatisfiedOptimizationView: React.FC<UnsatisfiedOptimizationViewProps> = ({
  lines,
  stockLots,
  pepinieresGeo,
  loadingStock,
  onRefreshStock,
  onFocusOnMap,
}) => {
  const [scope, setScope] = useState<OptimizationScope>('inter_dranef');
  const [strategy, setStrategy] = useState<OptimizationStrategy>('nearest');
  const [subView, setSubView] = useState<SubView>('plans');
  const [coverageFilter, setCoverageFilter] = useState<CoverageFilter>('all');
  const [etatFilter, setEtatFilter] = useState<'all' | 'insatisfait' | 'partiel'>('all');
  const [dranefFilter, setDranefFilter] = useState<string>('all');
  const [essenceFilter, setEssenceFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [lotOnlyUsed, setLotOnlyUsed] = useState<boolean>(false);

  const result = useMemo(
    () => runPerequationOptimization(lines, stockLots, pepinieresGeo, scope, strategy),
    [lines, stockLots, pepinieresGeo, scope, strategy]
  );

  const dranefOptions = useMemo(
    () => Array.from(new Set(result.plans.map((p) => p.line.dranef))).sort(),
    [result.plans]
  );
  const essenceOptions = useMemo(
    () => Array.from(new Set(result.plans.map((p) => p.line.essence))).sort(),
    [result.plans]
  );

  const filteredPlans = useMemo(() => {
    return result.plans.filter((p) => {
      if (coverageFilter !== 'all' && p.status !== coverageFilter) return false;
      if (etatFilter === 'insatisfait' && !/insatisfait/i.test(p.line.etat || '')) return false;
      if (etatFilter === 'partiel' && !/partiel/i.test(p.line.etat || '')) return false;
      if (dranefFilter !== 'all' && p.line.dranef !== dranefFilter) return false;
      if (essenceFilter !== 'all' && p.line.essence !== essenceFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hitStep = p.steps.some(
          (s) =>
            s.pepiniere.toLowerCase().includes(q) ||
            s.dranefSource.toLowerCase().includes(q) ||
            s.identifiantStock.toLowerCase().includes(q)
        );
        return (
          hitStep ||
          p.line.nomPerimetre.toLowerCase().includes(q) ||
          p.line.dpanef.toLowerCase().includes(q) ||
          p.line.dranef.toLowerCase().includes(q) ||
          p.line.essence.toLowerCase().includes(q) ||
          p.line.codeAction.toLowerCase().includes(q) ||
          p.line.numMarche.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [result.plans, coverageFilter, etatFilter, dranefFilter, essenceFilter, search]);

  const filteredTotals = useMemo(() => {
    const deficit = filteredPlans.reduce((s, p) => s + p.deficit, 0);
    const covered = filteredPlans.reduce((s, p) => s + p.qtyCovered, 0);
    const residual = filteredPlans.reduce((s, p) => s + p.qtyResidual, 0);
    return {
      deficit,
      covered,
      residual,
      pct: deficit > 0 ? Math.round((covered / deficit) * 1000) / 10 : 0,
    };
  }, [filteredPlans]);

  const filteredLotUsages = useMemo(() => {
    return result.lotUsages.filter((u) => {
      if (lotOnlyUsed && u.qtyProposed <= 0) return false;
      if (essenceFilter !== 'all' && u.lot.essence !== essenceFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          u.lot.identifiantStock.toLowerCase().includes(q) ||
          u.lot.pepiniere.toLowerCase().includes(q) ||
          u.lot.dranefOwner.toLowerCase().includes(q) ||
          u.lot.essence.toLowerCase().includes(q) ||
          u.dranefsBeneficiaires.some((b) => b.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [result.lotUsages, lotOnlyUsed, essenceFilter, search]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const planSheet = filteredPlans.map((p) => ({
      'DRANEF demandeur': p.line.dranef,
      DPANEF: p.line.dpanef,
      'N° Marché': p.line.numMarche,
      Périmètre: p.line.nomPerimetre,
      'Code Action': p.line.codeAction,
      Essence: p.line.essence,
      'État initial': p.line.etat,
      Déficit: p.deficit,
      'Couvert (optimisation)': p.qtyCovered,
      'Reliquat non couvert': p.qtyResidual,
      'Couverture (%)': p.coveragePct,
      'Distance moy. (km)': p.avgDistanceKm ?? '-',
      'Sources recommandées': p.steps
        .map(
          (s) =>
            `${s.pepiniere} (${s.dranefSource}, CP-${s.campagne}): ${s.qtyProposed}${
              s.distanceKm != null ? ` [${s.distanceKm} km]` : ''
            }`
        )
        .join(' | '),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(planSheet), 'Plan Optimisation');

    const transferRows: any[] = [];
    for (const p of filteredPlans) {
      for (const s of p.steps) {
        transferRows.push({
          'DRANEF demandeur': p.line.dranef,
          DPANEF: p.line.dpanef,
          Périmètre: p.line.nomPerimetre,
          'Code Action': p.line.codeAction,
          Essence: p.line.essence,
          'DRANEF source': s.dranefSource,
          'Pépinière source': s.pepiniere,
          'Lot stock': s.identifiantStock,
          Campagne: `CP-${s.campagne}`,
          'Quantité proposée': s.qtyProposed,
          'Distance (km)': s.distanceKm ?? '-',
          'Inter-DRANEF': s.isInterDranef ? 'Oui' : 'Non',
        });
      }
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(transferRows), 'Détail Transferts');

    const stockSheet = result.lotUsages.map((u) => ({
      'Lot stock': u.lot.identifiantStock,
      Campagne: `CP-${u.lot.campagne}`,
      'DRANEF propriétaire': u.lot.dranefOwner,
      Pépinière: u.lot.pepiniere,
      Essence: u.lot.essence,
      'Stock restant initial': u.stockRestantInitial,
      'Proposé optimisation': u.qtyProposed,
      'Restant après opt.': u.stockRestantApres,
      'Périmètres servis': u.nbPerimetresServis,
      'DRANEFs bénéficiaires': u.dranefsBeneficiaires.join(', ') || '-',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockSheet), 'Stock Restant Utilisé');

    XLSX.writeFile(
      wb,
      `optimisation_non_satisfaits_${scope}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  const handleExportCSV = () => {
    const header = [
      'DRANEF demandeur',
      'DPANEF',
      'Périmètre',
      'Code Action',
      'Essence',
      'État',
      'Déficit',
      'Couvert opt.',
      'Reliquat',
      '% Couv.',
      'Sources recommandées',
    ];
    const rows = filteredPlans.map((p) => [
      p.line.dranef,
      p.line.dpanef,
      p.line.nomPerimetre,
      p.line.codeAction,
      p.line.essence,
      p.line.etat,
      p.deficit,
      p.qtyCovered,
      p.qtyResidual,
      `${p.coveragePct}%`,
      p.steps
        .map(
          (s) =>
            `${s.pepiniere} (${s.dranefSource}): ${s.qtyProposed} pl.${
              s.distanceKm != null ? ` · ${s.distanceKm} km` : ''
            }`
        )
        .join(' / '),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optimisation_non_satisfaits_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Control Strip */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setScope('inter_dranef')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === 'inter_dranef'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Stock autres DRANEFs (inter-DRANEF)
            </button>
            <button
              type="button"
              onClick={() => setScope('all_dranefs')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === 'all_dranefs'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Toutes DRANEFs (propre + autres)
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setStrategy('nearest')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                strategy === 'nearest'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Optimiser par distance (km)
            </button>
            <button
              type="button"
              onClick={() => setStrategy('largest')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                strategy === 'largest'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Plus grand lot dispo
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefreshStock}
            disabled={loadingStock}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStock ? 'animate-spin' : ''}`} />
            {loadingStock ? 'Stock...' : 'Actualiser stock'}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-white hover:bg-rose-600 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Périmètres non satisfaits</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700">
            {result.totals.nbUnsatisfied}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {result.totals.nbFull} couverts · {result.totals.nbPartial} partiels ·{' '}
            {result.totals.nbNone} sans stock
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Déficit total (plants)</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {fmt(result.totals.deficitTotal)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Manquant cumulé en péréquation
          </div>
        </div>

        <div className="bg-white rounded-xl border border-rose-200 p-4">
          <div className="text-xs font-medium text-rose-800">Couvrable par optimisation</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-800">
            {fmt(result.totals.qtyCovered)}
          </div>
          <div className="mt-1 text-[11px] text-slate-600 font-mono tabular-nums">
            {result.totals.coveragePct.toFixed(1)}% · {result.totals.nbTransfers} affectations
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Reliquat sans stock</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700">
            {fmt(result.totals.qtyResidual)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Déficit restant même après arbitrage
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Stock restant après opt.</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-800">
            {fmt(result.totals.stockRestantApres)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            sur {fmt(result.totals.stockRestantInitial)} init. (sans double compte)
          </div>
        </div>
      </div>

      {loadingStock && stockLots.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-xs text-slate-500 text-center">
          Chargement du stock restant EspoCRM (CStockEssence)...
        </div>
      )}

      {/* Sub-view switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setSubView('plans')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subView === 'plans'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Plan par périmètre ({filteredPlans.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('dranefs')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subView === 'dranefs'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Synthèse par DRANEF ({result.dranefSummaries.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('lots')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subView === 'lots'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stock restant mobilisable ({filteredLotUsages.length})
          </button>
        </div>

        <div className="text-[11px] text-slate-500">
          Algorithme glouton sans double comptage · même essence stricte
        </div>
      </div>

      {/* Filters (Plans & Lots) */}
      {subView !== 'dranefs' && (
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Périmètre, DPANEF, essence, pépinière, lot..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-rose-400 w-60"
            />
          </div>

          {subView === 'plans' && (
            <>
              <select
                value={dranefFilter}
                onChange={(e) => setDranefFilter(e.target.value)}
                className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="all">DRANEF demandeur : Toutes</option>
                {dranefOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={etatFilter}
                onChange={(e) => setEtatFilter(e.target.value as any)}
                className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="all">État initial : Tous</option>
                <option value="insatisfait">Insatisfait uniquement</option>
                <option value="partiel">Satisfait partiellement</option>
              </select>

              <select
                value={coverageFilter}
                onChange={(e) => setCoverageFilter(e.target.value as CoverageFilter)}
                className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="all">Optimisation : Tous</option>
                <option value="full">Couvert 100% ({result.totals.nbFull})</option>
                <option value="partial">Couverture partielle ({result.totals.nbPartial})</option>
                <option value="none">Sans stock dispo ({result.totals.nbNone})</option>
              </select>
            </>
          )}

          <select
            value={essenceFilter}
            onChange={(e) => setEssenceFilter(e.target.value)}
            className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 max-w-[200px]"
          >
            <option value="all">Essence : Toutes</option>
            {essenceOptions.map((es) => (
              <option key={es} value={es}>
                {es}
              </option>
            ))}
          </select>

          {subView === 'lots' && (
            <button
              type="button"
              onClick={() => setLotOnlyUsed((v) => !v)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                lotOnlyUsed
                  ? 'bg-rose-500 text-white border-rose-500'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Lots mobilisés seulement
            </button>
          )}
        </div>
      )}

      {/* SUBVIEW 1: PLAN PAR PERIMETRE */}
      {subView === 'plans' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-800 text-white">
                <tr className="divide-x divide-slate-700/60 font-semibold">
                  <th className="py-3 px-3 min-w-[160px]">DRANEF / DPANEF</th>
                  <th className="py-3 px-3 min-w-[210px]">Périmètre &amp; Marché</th>
                  <th className="py-3 px-3">Essence</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Déficit</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Couvert opt.</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Reliquat</th>
                  <th className="py-3 px-3 min-w-[125px]">Résultat</th>
                  <th className="py-3 px-3 min-w-[290px]">
                    Où prendre les plants (stock restant optimisé)
                  </th>
                  <th className="py-3 px-2 text-center whitespace-nowrap">Carte</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredPlans.map((p: OptimizedPerimeterPlan, idx) => (
                  <tr
                    key={p.line.id}
                    className={`hover:bg-rose-50/30 transition-colors ${
                      idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'
                    }`}
                  >
                    <td className="py-2.5 px-3 align-top">
                      <div className="font-semibold text-slate-900">{p.line.dranef}</div>
                      <div className="text-[11px] text-slate-500">{p.line.dpanef || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <div
                        className="font-medium text-slate-900 max-w-[240px] truncate"
                        title={p.line.nomPerimetre}
                      >
                        {p.line.nomPerimetre}
                      </div>
                      <div className="text-[10.5px] text-slate-500 mt-0.5 font-mono">
                        {p.line.codeAction} · {p.line.numMarche}
                      </div>
                      <div className="text-[10.5px] text-slate-500">
                        {p.line.etat} · Alloué : {fmt(p.line.qteAllouee)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 align-top italic text-slate-800 whitespace-nowrap">
                      {p.line.essence}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums font-bold text-rose-700">
                      {fmt(p.deficit)}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums font-semibold text-emerald-800">
                      {fmt(p.qtyCovered)}
                      {p.avgDistanceKm != null && (
                        <div className="text-[10px] font-normal text-slate-500">
                          ~{p.avgDistanceKm} km
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums text-slate-700">
                      {fmt(p.qtyResidual)}
                    </td>
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      {p.status === 'full' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          Couvert 100%
                        </span>
                      ) : p.status === 'partial' ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Partiel ({p.coveragePct}%)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                          Aucun stock
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      {p.steps.length === 0 ? (
                        <span className="text-slate-400">
                          Aucun stock restant compatible ({scope === 'inter_dranef' ? 'autres DRANEFs' : 'toutes DRANEFs'})
                        </span>
                      ) : (
                        <div className="space-y-1">
                          {p.steps.map((s) => (
                            <div
                              key={`${p.line.id}-${s.stockId}`}
                              className="text-[11px] leading-snug text-slate-800"
                            >
                              <span className="font-semibold text-slate-900">{s.pepiniere}</span>
                              <span className="text-slate-500">
                                {' '}
                                ({s.dranefSource} · CP-{s.campagne})
                              </span>
                              <span className="mx-1 text-slate-300">→</span>
                              <span className="font-mono tabular-nums font-bold text-emerald-800">
                                {fmt(s.qtyProposed)}
                              </span>
                              {s.distanceKm != null && (
                                <span className="text-slate-500 font-mono tabular-nums">
                                  {' '}
                                  · {s.distanceKm} km
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 align-top text-center">
                      {onFocusOnMap && p.line.centroidLat != null ? (
                        <button
                          type="button"
                          onClick={() => onFocusOnMap(p.line.id)}
                          title="Localiser sur la carte"
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <MapPin className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredPlans.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500">
                      Aucun périmètre non satisfait ne correspond aux filtres.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="sticky bottom-0 bg-slate-800 text-white font-semibold">
                <tr className="divide-x divide-slate-700/60">
                  <td colSpan={3} className="py-3 px-3">
                    Total ({filteredPlans.length} périmètres)
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-300">
                    {fmt(filteredTotals.deficit)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-200">
                    {fmt(filteredTotals.covered)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {fmt(filteredTotals.residual)}
                  </td>
                  <td colSpan={3} className="py-3 px-3 font-mono tabular-nums text-[11px]">
                    {filteredTotals.pct.toFixed(1)}% du déficit filtré couvert
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: SYNTHESE PAR DRANEF */}
      {subView === 'dranefs' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-800 text-white divide-x divide-slate-700/60 font-semibold">
                  <th className="py-3 px-4">DRANEF demandeur</th>
                  <th className="py-3 px-3 text-right">Périmètres non sat.</th>
                  <th className="py-3 px-3 text-right">Couverts / Part. / Sans stock</th>
                  <th className="py-3 px-3 text-right">Déficit total</th>
                  <th className="py-3 px-3 text-right">Récupérable (opt.)</th>
                  <th className="py-3 px-3 text-right">Reliquat final</th>
                  <th className="py-3 px-3 text-right">% Couverture</th>
                  <th className="py-3 px-4">DRANEF(s) source recommandée(s)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {result.dranefSummaries.map((r, idx) => (
                  <tr
                    key={r.dranef}
                    onClick={() => {
                      setDranefFilter(r.dranef);
                      setSubView('plans');
                    }}
                    className={`cursor-pointer hover:bg-rose-50/40 ${
                      idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{r.dranef}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {r.nbUnsatisfied}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      <span className="text-emerald-800 font-semibold">{r.nbFull}</span>
                      <span className="mx-1 text-slate-300">/</span>
                      <span className="text-amber-700 font-semibold">{r.nbPartial}</span>
                      <span className="mx-1 text-slate-300">/</span>
                      <span className="text-rose-700 font-semibold">{r.nbNone}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700">
                      {fmt(r.deficitTotal)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-800">
                      {fmt(r.qtyCovered)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {fmt(r.qtyResidual)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {r.coveragePct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {r.interDranefSources.length > 0 ? (
                        <span className="inline-flex items-center gap-1 flex-wrap">
                          <ArrowRight className="w-3 h-3 text-rose-500 shrink-0" />
                          <span>{r.interDranefSources.join(', ')}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">Aucune source externe dispo</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: LOTS DE STOCK RESTANT MOBILISABLE */}
      {subView === 'lots' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-800 text-white">
                <tr className="divide-x divide-slate-700/60 font-semibold">
                  <th className="py-3 px-3 min-w-[210px]">Lot &amp; Campagne</th>
                  <th className="py-3 px-3">DRANEF propriétaire</th>
                  <th className="py-3 px-3">Pépinière</th>
                  <th className="py-3 px-3">Essence</th>
                  <th className="py-3 px-3 text-right">Stock restant avant</th>
                  <th className="py-3 px-3 text-right">Proposé opt.</th>
                  <th className="py-3 px-3 text-right">Restant après</th>
                  <th className="py-3 px-3">DRANEF(s) bénéficiaire(s)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredLotUsages.map((u, idx) => (
                  <tr
                    key={u.lot.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-mono text-[11px] font-medium text-slate-900">
                        {u.lot.identifiantStock}
                      </div>
                      <div className="text-[10.5px] text-slate-500">
                        CP-{u.lot.campagne} · {u.lot.marche}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-800 whitespace-nowrap">
                      {u.lot.dranefOwner}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      {u.lot.pepiniere}
                    </td>
                    <td className="py-2.5 px-3 italic text-slate-800">{u.lot.essence}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {fmt(u.stockRestantInitial)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-800">
                      {fmt(u.qtyProposed)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-900 bg-amber-50/40">
                      {fmt(u.stockRestantApres)}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-700">
                      {u.dranefsBeneficiaires.length > 0 ? (
                        <span>
                          {u.dranefsBeneficiaires.join(', ')} ({u.nbPerimetresServis} périm.)
                        </span>
                      ) : (
                        <span className="text-slate-400">Non mobilisé</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
