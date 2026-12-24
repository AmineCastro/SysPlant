export interface DranefRecord {
  id: string;
  annee: string; // e.g. "2026", "2025", "2024"
  dranef: string; // Regional Directorate name
  besoinInitial: number; // Besoin en plants initial au niveau du Programme régional
  besoinAjuste: number; // Besoin en plants ajusté au niveau du Programme régional
  besoinNotifie: number; // Quantité notifiée par OS
  qteReceptionnee: number; // Quantité réceptionnée
  qteDistribueeRegulier: number; // Quantité distribuée (Programme régulier)
  qteDistribueeSubvention: number; // Quantité distribuée (Programme subvention)
  qteRestante: number; // Quantité restante (Non distribuée) = qteReceptionnee - (qteDistribueeRegulier + qteDistribueeSubvention)
  tauxRealisation?: number; // % qteReceptionnee / besoinNotifie
  tauxDistribution?: number; // % (distribReg + distribSub) / qteReceptionnee
  status?: 'conforme' | 'alerte_reliquat' | 'reception_partielle' | 'en_cours';
  notes?: string;
  essencesDetails?: {
    nom: string;
    besoinInitial: number;
    besoinAjuste: number;
    receptionnee: number;
    distribuee: number;
  }[];
  pepinieres?: string[];
  source?: 'drrce_live' | 'programme_regional' | 'ajustement_dg';
  lastUpdated?: string;
}

export interface DashboardSummary {
  totalBesoinInitial: number;
  totalBesoinAjuste: number;
  totalBesoinNotifie: number;
  totalQteReceptionnee: number;
  totalQteDistribueeRegulier: number;
  totalQteDistribueeSubvention: number;
  totalQteDistribueeTotal: number;
  totalQteRestante: number;
  tauxGlobalNotification: number; // % notifie / ajuste
  tauxGlobalReception: number; // % receptionnee / notifie
  tauxGlobalDistribution: number; // % distribue / receptionnee
  pourcentageRegulier: number;
  pourcentageSubvention: number;
  nombreDranefs: number;
  nombreAnnees: number;
}

export interface DrrceApiStatus {
  connected: boolean;
  user: {
    name: string;
    userName: string;
    email: string;
    title?: string;
    anefType?: string;
  } | null;
  serverUrl: string;
  latencyMs: number;
  lastSyncTime: string;
  entityCounts: {
    programmes: number;
    lignesProgramme: number;
    ordresDeService: number;
    especesOS: number;
    bonsReception: number;
    lignesReception: number;
    bonsSortie: number;
    lignesSortie: number;
  };
  liveSyncAvailable: boolean;
  message?: string;
}
