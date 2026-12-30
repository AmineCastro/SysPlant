import React, { useState, useEffect } from 'react';
import { DrrceSyncModal } from './components/DrrceSyncModal';
import { ReceptionAuditModal } from './components/ReceptionAuditModal';
import { DistributionAuditModal } from './components/DistributionAuditModal';
import { PerequationModule } from './components/PerequationModule';
import { StockPerequationModule } from './components/StockPerequationModule';
import { Regarnis2Module } from './components/Regarnis2Module';
import { TrackingBeBsModule } from './components/TrackingBeBsModule';
import { TcdEssencesModule } from './components/TcdEssencesModule';
import { NurseryScoringModule } from './components/NurseryScoringModule';
import { SchemaOptimisationModule } from './components/SchemaOptimisationModule';
import { DrrceApiStatus } from './types/dashboard';
import {
  RefreshCw,
  CheckCircle2,
  Scale,
  Sprout,
  Paperclip,
  Layers,
  FileCheck2,
  Truck,
  Server,
  TableProperties,
  Award,
  Menu,
  X,
  GitFork,
} from 'lucide-react';

type AppTab =
  | 'perequation'
  | 'schema_optimisation'
  | 'stock_pereq'
  | 'tcd_essences'
  | 'nursery_scoring'
  | 'regarnis2'
  | 'tracking_be_bs';

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  activeIconClass: string;
  inactiveIconClass: string;
}[] = [
  {
    id: 'tracking_be_bs',
    label: 'Pièces Jointes & BE sans BS',
    Icon: Paperclip,
    activeClass: 'bg-slate-900 text-white border-slate-900 font-semibold',
    activeIconClass: 'text-slate-200',
    inactiveIconClass: 'text-slate-500',
  },
  {
    id: 'nursery_scoring',
    label: 'Scoring Pépinières',
    Icon: Award,
    activeClass: 'bg-indigo-50 text-indigo-900 border-indigo-200 font-semibold',
    activeIconClass: 'text-indigo-700',
    inactiveIconClass: 'text-indigo-600',
  },
  {
    id: 'perequation',
    label: 'Péréquation Définitive',
    Icon: Scale,
    activeClass: 'bg-rose-50 text-rose-800 border-rose-200 font-semibold',
    activeIconClass: 'text-rose-600',
    inactiveIconClass: 'text-rose-500',
  },
  {
    id: 'schema_optimisation',
    label: 'Schéma Optimisation',
    Icon: GitFork,
    activeClass: 'bg-teal-50 text-teal-900 border-teal-200 font-semibold',
    activeIconClass: 'text-teal-700',
    inactiveIconClass: 'text-teal-600',
  },
  {
    id: 'stock_pereq',
    label: 'Diagnostic de la péréquation',
    Icon: Layers,
    activeClass: 'bg-slate-900 text-white border-slate-900 font-semibold',
    activeIconClass: 'text-emerald-300',
    inactiveIconClass: 'text-slate-500',
  },
  {
    id: 'tcd_essences',
    label: 'TDC Essences',
    Icon: TableProperties,
    activeClass: 'bg-teal-50 text-teal-900 border-teal-200 font-semibold',
    activeIconClass: 'text-teal-700',
    inactiveIconClass: 'text-teal-600',
  },
  {
    id: 'regarnis2',
    label: 'Regarnis 2ème Campagne',
    Icon: Sprout,
    activeClass: 'bg-amber-50 text-amber-900 border-amber-200 font-semibold',
    activeIconClass: 'text-amber-700',
    inactiveIconClass: 'text-amber-600',
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('tracking_be_bs');
  const [drrceStatus, setDrrceStatus] = useState<DrrceApiStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncVersion, setSyncVersion] = useState<number>(0);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'info' | 'error';
  } | null>(null);

  // Utility modals
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isDistributionAuditModalOpen, setIsDistributionAuditModalOpen] = useState(false);

  const showToast = (
    message: string,
    type: 'success' | 'info' | 'error' = 'success'
  ) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadStatus = async () => {
    try {
      const statusRes = await fetch('/api/drrce/status');
      if (statusRes.ok) {
        setDrrceStatus(await statusRes.json());
      }
    } catch (_err) {
      // Ignore silent status failures
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleTriggerSync = async () => {
    setIsSyncing(true);
    setSyncMessage('Synchronisation avec http://app.drrce.com/api/v1 en cours...');
    try {
      const res = await fetch('/api/drrce/sync', { method: 'POST' });
      const data = await res.json();
      setSyncMessage(data.message || 'Synchronisation achevée');
      if (data.success) {
        setSyncVersion((v) => v + 1);
        showToast('Synchronisation réussie avec EspoCRM !', 'success');
      } else {
        showToast(data.message || 'Synchronisation partielle', 'info');
      }
      await loadStatus();
    } catch (_e) {
      setSyncMessage('Erreur de communication avec le serveur DRRCE');
      showToast('Erreur lors de la synchronisation', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearReceptions = async () => {
    try {
      await fetch('/api/drrce/clear-receptions', { method: 'POST' });
      showToast('Réceptions remises à 0', 'info');
      await loadStatus();
    } catch (_e) {
      showToast('Erreur lors de la réinitialisation des réceptions', 'error');
    }
  };

  const handleClearDistributions = async () => {
    try {
      await fetch('/api/drrce/clear-distributions', { method: 'POST' });
      showToast('Distributions remises à 0', 'info');
      await loadStatus();
    } catch (_e) {
      showToast('Erreur lors de la réinitialisation des distributions', 'error');
    }
  };

  const selectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-lg bg-slate-900 text-white border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Horizontal Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-7 h-7 rounded-md bg-emerald-800 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
              AN
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              ANEF · DRRCE
            </span>
          </div>

          {/* Desktop Horizontal Nav Tabs */}
          <nav className="hidden lg:flex items-center gap-1.5 min-w-0 overflow-x-auto py-1">
            {NAV_ITEMS.map(({ id, label, Icon, activeClass, activeIconClass, inactiveIconClass }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTab(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? activeClass
                      : 'bg-transparent border-transparent text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? activeIconClass : inactiveIconClass
                    }`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsAuditModalOpen(true)}
              title="Audit Réceptions (PV)"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-slate-400" />
              <span>PV</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDistributionAuditModalOpen(true)}
              title="Audit Distributions (BS/BE)"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Truck className="w-3.5 h-3.5 text-slate-400" />
              <span>BS/BE</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSyncModalOpen(true)}
              title="Passerelle DRRCE"
              className="hidden sm:inline-flex items-center justify-center p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Passerelle DRRCE"
            >
              <Server className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleTriggerSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">
                {isSyncing ? 'Synchro...' : 'Actualiser'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0"
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {NAV_ITEMS.map(({ id, label, Icon, activeClass, activeIconClass, inactiveIconClass }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTab(id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs border transition-colors text-left whitespace-nowrap ${
                    isActive
                      ? activeClass
                      : 'bg-transparent border-transparent text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? activeIconClass : inactiveIconClass
                    }`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
            <div className="pt-2 mt-2 border-t border-slate-200 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsAuditModalOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 whitespace-nowrap"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Audit PV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsDistributionAuditModalOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 whitespace-nowrap"
              >
                <Truck className="w-3.5 h-3.5 text-slate-400" />
                <span>Audit BS/BE</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSyncModalOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 whitespace-nowrap"
              >
                <Server className="w-3.5 h-3.5 text-slate-400" />
                <span>Passerelle</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-5">
        {activeTab === 'perequation' && (
          <PerequationModule syncVersion={syncVersion} />
        )}

        {activeTab === 'schema_optimisation' && (
          <SchemaOptimisationModule syncVersion={syncVersion} />
        )}

        {activeTab === 'stock_pereq' && (
          <StockPerequationModule syncVersion={syncVersion} />
        )}

        {activeTab === 'tcd_essences' && (
          <TcdEssencesModule syncVersion={syncVersion} />
        )}

        {activeTab === 'nursery_scoring' && (
          <NurseryScoringModule syncVersion={syncVersion} />
        )}

        {activeTab === 'regarnis2' && (
          <Regarnis2Module syncVersion={syncVersion} />
        )}

        {activeTab === 'tracking_be_bs' && (
          <TrackingBeBsModule syncVersion={syncVersion} />
        )}
      </main>

      {/* Utility Modals */}
      <DrrceSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        status={drrceStatus}
        onTriggerSync={handleTriggerSync}
        isSyncing={isSyncing}
        syncMessage={syncMessage}
        onClearReceptions={handleClearReceptions}
        onClearDistributions={handleClearDistributions}
      />

      <ReceptionAuditModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
      />

      <DistributionAuditModal
        isOpen={isDistributionAuditModalOpen}
        onClose={() => setIsDistributionAuditModalOpen(false)}
      />
    </div>
  );
}
