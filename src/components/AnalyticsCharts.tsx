import React, { useState } from 'react';
import { DranefRecord, DashboardSummary } from '../types/dashboard';
import { formatNumber } from '../utils/exportUtils';
import { BarChart3, PieChart, TrendingUp, AlertCircle, ArrowUpRight } from 'lucide-react';

interface AnalyticsChartsProps {
  records: DranefRecord[];
  summary: DashboardSummary;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ records, summary }) => {
  const [selectedYear, setSelectedYear] = useState<string>('2026');

  const filteredRecords = records.filter((r) => r.annee === selectedYear);
  const years = Array.from(new Set(records.map((r) => r.annee))).sort().reverse();

  // Max value for scaling bars
  const maxVal = Math.max(...filteredRecords.map((r) => Math.max(r.besoinAjuste, r.qteReceptionnee, r.besoinInitial)), 1);

  return (
    <div className="space-y-6">
      {/* Year Selector */}
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Analyse Stratégique Régionale — Campagne {selectedYear}
          </h2>
          <p className="text-xs text-slate-500">
            Comparatif des performances d'exécution des 12 Directions Régionales ANEF
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          {years.map((y) => (
            <button
              key={y}
              onClick={() => setSelectedYear(y)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                selectedYear === y ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Bar Comparisons + Distribution Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Comparative Volume by DRANEF (2 cols) */}
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-800" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Volume par DRANEF : Besoin Ajusté vs Réceptionné vs Distribué
              </h3>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-slate-300 rounded-xs" />
                <span>Besoin ajusté</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-blue-500 rounded-xs" />
                <span>Réceptionné</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-emerald-700 rounded-xs" />
                <span>Distribué</span>
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            {filteredRecords.map((r) => {
              const distribueTotal = (r.qteDistribueeRegulier || 0) + (r.qteDistribueeSubvention || 0);
              const wBesoin = (r.besoinAjuste / maxVal) * 100;
              const wRecep = (r.qteReceptionnee / maxVal) * 100;
              const wDist = (distribueTotal / maxVal) * 100;
              const tauxDist = r.qteReceptionnee > 0 ? (distribueTotal / r.qteReceptionnee) * 100 : 0;

              return (
                <div key={r.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{r.dranef}</span>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-slate-500">
                        Distribué : <strong className="text-slate-900">{formatNumber(distribueTotal)}</strong>
                      </span>
                      <span className="text-emerald-800 font-semibold">
                        ({tauxDist.toFixed(0)}%)
                      </span>
                    </div>
                  </div>

                  {/* Multi-tier bar */}
                  <div className="h-4 bg-slate-100 rounded-xs overflow-hidden flex flex-col justify-center space-y-0.5 p-0.5">
                    <div
                      style={{ width: `${Math.min(100, Math.max(2, wBesoin))}%` }}
                      className="h-1 bg-slate-400 rounded-xs"
                      title={`Besoin ajusté: ${formatNumber(r.besoinAjuste)}`}
                    />
                    <div
                      style={{ width: `${Math.min(100, Math.max(2, wRecep))}%` }}
                      className="h-1 bg-blue-500 rounded-xs"
                      title={`Réceptionné: ${formatNumber(r.qteReceptionnee)}`}
                    />
                    <div
                      style={{ width: `${Math.min(100, Math.max(2, wDist))}%` }}
                      className="h-1 bg-emerald-700 rounded-xs"
                      title={`Distribué: ${formatNumber(distribueTotal)}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Key Breakdown Cards */}
        <div className="space-y-6">
          {/* Programme Régulier vs Subvention Breakdown */}
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 mb-3">
              <PieChart className="w-4 h-4 text-emerald-800" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Distribution par Programme
              </h3>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-800">Programme Régulier (Domaines ANEF)</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {formatNumber(summary.totalQteDistribueeRegulier)}
                  </span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${summary.pourcentageRegulier}%` }}
                    className="h-full bg-emerald-800 rounded-full"
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
                  <span>Reboisements étatiques & périmètres protégés</span>
                  <span className="font-semibold text-emerald-800">{summary.pourcentageRegulier.toFixed(1)}%</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-800">Programme Subvention (Partenaires & Agriculteurs)</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {formatNumber(summary.totalQteDistribueeSubvention)}
                  </span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${summary.pourcentageSubvention}%` }}
                    className="h-full bg-amber-600 rounded-full"
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
                  <span>Agroforesterie, subvention conventions</span>
                  <span className="font-semibold text-amber-700">{summary.pourcentageSubvention.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Reliquat Alert Card */}
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-amber-800" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Reliquats en Pépinière
              </h3>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Stock de plants réceptionnés non encore enlevés par les chantiers ou les bénéficiaires de subvention :
            </p>
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-amber-900">Volume restant total</div>
                <div className="text-lg font-bold font-mono text-amber-950">
                  {formatNumber(summary.totalQteRestante)} plants
                </div>
              </div>
              <div className="text-right text-xs text-amber-800 font-semibold">
                {summary.totalQteReceptionnee > 0
                  ? `${((summary.totalQteRestante / summary.totalQteReceptionnee) * 100).toFixed(1)}% du total`
                  : '0%'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
