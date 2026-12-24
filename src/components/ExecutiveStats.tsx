import React from 'react';
import { formatNumber } from '../utils/exportUtils';
import { DashboardSummary } from '../types/dashboard';

interface ExecutiveStatsProps {
  summary: DashboardSummary;
  selectedYear?: string;
}

export const ExecutiveStats: React.FC<ExecutiveStatsProps> = ({ summary, selectedYear = 'all' }) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <div className="text-xs font-semibold text-slate-600 flex items-center gap-2">
          <span>Indicateurs Clés de Performance (KPI)</span>
          <span className="text-slate-300">·</span>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
            {selectedYear === 'all' ? 'Toutes Campagnes Réunies' : `Campagne ${selectedYear}`}
          </span>
        </div>
        <div className="text-[11px] text-slate-400 font-medium">
          {summary.nombreDranefs} DRANEFs consolidées
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* 1. Besoin Initial */}
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Besoin Initial
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumber(summary.totalBesoinInitial)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Programme régional
          </div>
        </div>

        {/* 2. Besoin Ajusté */}
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Besoin Ajusté
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumber(summary.totalBesoinAjuste)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.totalBesoinInitial > 0
              ? `${(((summary.totalBesoinAjuste - summary.totalBesoinInitial) / summary.totalBesoinInitial) * 100).toFixed(1)}% vs initial`
              : 'N/A'}
          </div>
        </div>

        {/* 3. Notifié par OS */}
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Notifié par OS
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-blue-900">
            {formatNumber(summary.totalBesoinNotifie)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Taux notif.: <span className="font-semibold text-slate-700">{summary.tauxGlobalNotification.toFixed(1)}%</span>
          </div>
        </div>

        {/* 4. Réceptionné */}
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Réceptionné
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-900">
            {formatNumber(summary.totalQteReceptionnee)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Taux récep.: <span className="font-semibold text-slate-700">{summary.tauxGlobalReception.toFixed(1)}%</span>
          </div>
        </div>

        {/* 5. Distribué Total */}
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Distribué Total
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-800">
            {formatNumber(summary.totalQteDistribueeTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Rég.: {summary.pourcentageRegulier.toFixed(0)}% · Subv.: {summary.pourcentageSubvention.toFixed(0)}%
          </div>
        </div>

        {/* 6. Restant (Non Distribué) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Restant (En pépinière)
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-900">
            {formatNumber(summary.totalQteRestante)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Reliquat:{' '}
            <span className="font-semibold text-amber-700">
              {summary.totalQteReceptionnee > 0
                ? ((summary.totalQteRestante / summary.totalQteReceptionnee) * 100).toFixed(1)
                : 0}
              %
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
