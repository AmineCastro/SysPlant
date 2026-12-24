import React from 'react';
import { RefreshCw, FileSpreadsheet, Table, Scale } from 'lucide-react';
import { DrrceApiStatus } from '../types/dashboard';

interface HeaderProps {
  activeTab: 'table' | 'perequation' | 'stock_pereq' | 'regarnis2' | 'tracking_be_bs' | 'cadence_trends' | 'analytics' | 'sync' | 'spec' | 'audit';
  setActiveTab: (tab: 'table' | 'perequation' | 'stock_pereq' | 'regarnis2' | 'tracking_be_bs' | 'cadence_trends' | 'analytics' | 'sync' | 'spec' | 'audit') => void;
  onExportExcel: () => void;
  drrceStatus: DrrceApiStatus | null;
  onRefreshSync: () => void;
  isSyncing: boolean;
  onOpenAudit: () => void;
  onOpenDistributionAudit?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onExportExcel,
  drrceStatus,
  onRefreshSync,
  isSyncing,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Zone 1: ANEF - Agence Nationale des Eaux et Forêts */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-800 text-white font-extrabold flex items-center justify-center text-sm shadow-xs tracking-wider">
              ANEF
            </div>
            <div className="flex flex-col">
              <span className="text-base font-extrabold tracking-tight text-slate-900 leading-tight">
                ANEF
              </span>
              <span className="text-[11px] font-medium text-slate-500 leading-tight">
                Agence Nationale des Eaux et Forêts
              </span>
            </div>
          </div>

          {/* Zone 2: DRRCE en gras centré - DIRECTION REFORESTATION RISQUES CLIMATIQUES ET ENVIRONNEMENTAUX */}
          <div className="hidden md:flex flex-col items-center justify-center text-center px-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-black text-emerald-800 tracking-wider">
                DRRCE
              </span>
              <span className="text-slate-300 font-normal">|</span>
              <span className="text-xs font-black tracking-wide text-slate-800 uppercase">
                DIRECTION REFORESTATION, RISQUES CLIMATIQUES ET ENVIRONNEMENTAUX
              </span>
            </div>
            <span className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">
              Direction Générale · Suivi Stratégique des Plants Forestiers
            </span>
          </div>

          {/* Zone 3: Navigation Principale + Actions essentielles */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setActiveTab('table')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                activeTab === 'table'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Tableau Officiel</span>
            </button>

            <button
              onClick={() => setActiveTab('perequation')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                activeTab === 'perequation'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5 text-emerald-600 group-hover:text-emerald-800" />
              <span>Péréquation Définitive</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                National
              </span>
            </button>

            <button
              onClick={onRefreshSync}
              disabled={isSyncing}
              title={`Synchroniser DRRCE (${drrceStatus?.connected ? 'Connecté' : 'Hors-ligne'})`}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 relative"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-700' : ''}`} />
              <span
                className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                  drrceStatus?.connected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
            </button>

            <button
              onClick={onExportExcel}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Exporter Excel</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
