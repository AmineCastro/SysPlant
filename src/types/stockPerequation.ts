export type LotEpuisementStatus = 'epuise' | 'critique' | 'en_cours' | 'intact';

export type DranefWorkStatus =
  | 'actif_valide'
  | 'actif_en_cours'
  | 'demarrage_minimal'
  | 'non_demarre';

export interface StockLotRow {
  id: string;
  identifiantStock: string;
  campagne: string;
  type: string;
  dranefOwner: string;
  pepiniere: string;
  essence: string;
  marche: string;
  qteNotifiee: number;
  qteReceptionnee: number;
  qteAlloueePF: number;
  qteReserveeEspo: number;
  qteReserveeDefinitive: number;
  qteLivree: number;
  stockRestant: number;
  tauxConsommation: number;
  lotStatus: LotEpuisementStatus;
  nbLignesPF: number;
  beneficiaires: string[];
  isInterDranef: boolean;
  lastActivityAt: string | null;
}

export interface InterDranefFlow {
  stockId: string;
  identifiantStock: string;
  campagne: string;
  essence: string;
  pepiniere: string;
  dranefSource: string;
  dranefBeneficiaire: string;
  dossierCode: string;
  qteAllouee: number;
  qteReceptionneeLot: number;
  stockRestantLot: number;
  qteReserveeDefinitiveLot: number;
  nbLignes: number;
  lastActivityAt: string | null;
}

export interface DranefPereqActivity {
  dranef: string;
  dossierId: string | null;
  dossierCode: string | null;
  dossierEtat: string | null;
  campagne: string;
  workStatus: DranefWorkStatus;
  lignesTotal: number;
  lignesAllouees: number;
  besoinPF: number;
  qteManquantePF: number;
  tauxCouvertureBesoin: number;
  stockReceptionne: number;
  stockAllouePropre: number;
  stockAlloueInterRecu: number;
  stockAlloueInterCede: number;
  totalAllouePF: number;
  qteReserveeDefinitive: number;
  qteLivree: number;
  stockRestantAvantEpuisement: number;
  tauxConsommationStock: number;
  lotsTotal: number;
  lotsEpuises: number;
  lotsCritiques: number;
  lotsEnCours: number;
  lotsIntacts: number;
  lotsMobilisesAnterieurs: number;
  lastActivityAt: string | null;
}

export interface StockPerequationSummary {
  totalDranefs: number;
  dranefsActives: number;
  dranefsValidees: number;
  dranefsEnCours: number;
  dranefsMinimales: number;
  dranefsNonDemarrees: number;
  totalStockReceptionne: number;
  totalAllouePF: number;
  totalAlloueInterDranef: number;
  totalReserveeDefinitive: number;
  totalLivree: number;
  totalStockRestant: number;
  tauxConsommationGlobal: number;
  totalLots: number;
  lotsEpuises: number;
  lotsCritiques: number;
  lotsEnCours: number;
  lotsIntacts: number;
  campagnesDisponibles: string[];
}

export interface TcdLotRow {
  id: string;
  identifiantStock: string;
  campagne: string;
  type: string;
  dranefOwner: string;
  pepiniere: string;
  essence: string;
  marche: string;
  qteNotifiee: number;
  qteReceptionnee: number;
  qteAlloueePF: number;
  qteLivree: number;
  restePerequation: number;
  resteReception: number;
  sommeRestante: number;
  isResilie?: boolean;
  statutMarche?: string;
  nbLignesPF: number;
  lastActivityAt: string | null;
}

export interface TcdEssencesApiResponse {
  success: boolean;
  source: 'drrce_live' | 'cache';
  lastUpdated: string;
  tcdLots: TcdLotRow[];
}

export interface StockPerequationApiResponse {
  success: boolean;
  source: 'drrce_live' | 'cache';
  lastUpdated: string;
  dranefs: DranefPereqActivity[];
  lots: StockLotRow[];
  tcdLots?: TcdLotRow[];
  interDranefFlows: InterDranefFlow[];
  summary: StockPerequationSummary;
}
