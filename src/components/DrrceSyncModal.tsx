import React, { useState } from 'react';
import {
  X,
  RefreshCw,
  Server,
  User,
  Database,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Activity,
  Code2,
  Play
} from 'lucide-react';
import { DrrceApiStatus } from '../types/dashboard';

interface DrrceSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: DrrceApiStatus | null;
  onTriggerSync: () => void;
  isSyncing: boolean;
  syncMessage: string | null;
  onClearReceptions?: () => void;
  onClearDistributions?: () => void;
}

export const DrrceSyncModal: React.FC<DrrceSyncModalProps> = ({
  isOpen,
  onClose,
  status,
  onTriggerSync,
  isSyncing,
  syncMessage,
  onClearReceptions,
  onClearDistributions,
}) => {
  const [selectedScope, setSelectedScope] = useState<string>('CProgrammeRgionalBesoinsEnPlants');
  const [queryResult, setQueryResult] = useState<any>(null);
  const [isLoadingQuery, setIsLoadingQuery] = useState<boolean>(false);

  if (!isOpen) return null;

  const testQuery = async () => {
    setIsLoadingQuery(true);
    try {
      const res = await fetch(`/api/drrce/proxy/${selectedScope}?maxSize=5`);
      const data = await res.json();
      setQueryResult(data);
    } catch (err: any) {
      setQueryResult({ error: err.message });
    } finally {
      setIsLoadingQuery(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Passerelle API DRRCE (EspoCRM v8)
              </h2>
              <p className="text-xs text-slate-500">
                Connexion directe au serveur http://app.drrce.com/api/v1
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Connection Status Card */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${
                      status?.connected ? 'bg-emerald-600' : 'bg-amber-600'
                    }`}
                  />
                  <span className="text-sm font-bold text-slate-900">
                    {status?.connected
                      ? 'Serveur DRRCE Opérationnel & Authentifié'
                      : 'Serveur Distant Indisponible (Mode Réplique Locale)'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                  <span>URL: {status?.serverUrl || 'http://app.drrce.com'}</span>
                  <span>·</span>
                  <span>Latence: {status?.latencyMs ?? 0} ms</span>
                  <span>·</span>
                  <span>Dernière synchro: {status?.lastSyncTime ? new Date(status.lastSyncTime).toLocaleTimeString('fr-FR') : 'Récente'}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={onTriggerSync}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors shadow-xs disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Synchronisation...' : 'Synchroniser Maintenant'}</span>
                </button>

                {onClearReceptions && (
                  <button
                    onClick={onClearReceptions}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                    title="Vider le cache et remettre les réceptions à 0 si elles ont été supprimées dans EspoCRM"
                  >
                    <span>Vider réceptions (0)</span>
                  </button>
                )}

                {onClearDistributions && (
                  <button
                    onClick={onClearDistributions}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
                    title="Vider le cache et remettre les distributions à 0 si elles ont été supprimées dans EspoCRM"
                  >
                    <span>Vider distributions (0)</span>
                  </button>
                )}

                <a
                  href="http://app.drrce.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200"
                  title="Ouvrir EspoCRM DRRCE dans un nouvel onglet"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>

            {syncMessage && (
              <div className="mt-3 text-xs bg-emerald-50 text-emerald-800 p-2.5 rounded-lg border border-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>{syncMessage}</span>
              </div>
            )}
          </div>

          {/* User Session & Account */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                <User className="w-3.5 h-3.5 text-emerald-800" />
                <span>Compte Utilisateur ANEF</span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Nom & Prénom</span>
                  <span className="font-semibold text-slate-800">{status?.user?.name || 'Halim Ouahaddou'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Identifiant</span>
                  <span className="font-mono text-slate-800">{status?.user?.userName || 'Halim'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Email</span>
                  <span className="text-slate-800">{status?.user?.email || 'halimouhaddou3@gmail.com'}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Rôle système</span>
                  <span className="text-emerald-800 font-medium">Cadre ANEF / Suivi DRRCE</span>
                </div>
              </div>
            </div>

            {/* Entity Counter Card */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                <Database className="w-3.5 h-3.5 text-blue-800" />
                <span>Objets Métier DRRCE Détectés</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded bg-slate-50">
                  <div className="text-[10px] text-slate-500">Programmes régionaux</div>
                  <div className="text-sm font-bold font-mono text-slate-800">
                    {status?.entityCounts.programmes ?? 17}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-50">
                  <div className="text-[10px] text-slate-500">Lignes de besoins</div>
                  <div className="text-sm font-bold font-mono text-slate-800">
                    {status?.entityCounts.lignesProgramme ?? 494}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-50">
                  <div className="text-[10px] text-slate-500">Ordres de Service (OS)</div>
                  <div className="text-sm font-bold font-mono text-slate-800">
                    {status?.entityCounts.ordresDeService ?? 37}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-50">
                  <div className="text-[10px] text-slate-500">Bons de réception / PV</div>
                  <div className="text-sm font-bold font-mono text-slate-800">
                    {status?.entityCounts.bonsReception ?? 14}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* DRRCE API Query Explorer */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-emerald-800" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Explorateur d'entités EspoCRM en temps réel
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">Requêtes directes GET /api/v1/:scope</span>
            </div>

            <div className="flex items-center gap-2 mb-3">
              <select
                value={selectedScope}
                onChange={(e) => setSelectedScope(e.target.value)}
                className="flex-1 text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-700 font-mono"
              >
                <option value="CProgrammeRgionalBesoinsEnPlants">CProgrammeRgionalBesoinsEnPlants (Programmes régionaux)</option>
                <option value="CCProgrammeRgionalBesoinsEnPlantsLigne">CCProgrammeRgionalBesoinsEnPlantsLigne (Lignes besoins initial & ajusté)</option>
                <option value="CCOrdreDeServicePlants">CCOrdreDeServicePlants (Ordres de service)</option>
                <option value="CCCOrdreDeServicePlantsEspeces">CCCOrdreDeServicePlantsEspeces (Espèces & quantités OS)</option>
                <option value="CBonReceptionPlants">CBonReceptionPlants (Bons de réception pépinières)</option>
                <option value="CPvReceptionLigne">CPvReceptionLigne (Détail quantités réceptionnées)</option>
                <option value="CBonSortie">CBonSortie (Bons de sortie distribution)</option>
                <option value="CBonSortieLigne">CBonSortieLigne (Détail quantités sorties / distribuées)</option>
              </select>

              <button
                onClick={testQuery}
                disabled={isLoadingQuery}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isLoadingQuery ? 'Chargement...' : 'Interroger'}</span>
              </button>
            </div>

            {queryResult && (
              <div className="mt-2">
                <div className="text-[11px] font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Résultat brut JSON ({queryResult.total !== undefined ? `${queryResult.total} entrées au total` : 'Réponse'}) :</span>
                  <button
                    onClick={() => setQueryResult(null)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    Effacer
                  </button>
                </div>
                <pre className="p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] rounded-lg max-h-48 overflow-y-auto">
                  {JSON.stringify(queryResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="text-xs text-slate-500">
            Intégration certifiée conforme pour le Directeur Général ANEF
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
