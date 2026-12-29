export type ScoringLevel = 'exemplaire' | 'satisfaisant' | 'a_ameliorer' | 'critique';

export type SequentialCheckStatus = 'ok' | 'missing_prev_pj' | 'late_prev_pj';

export interface NurseryBsAuditItem {
  id: string;
  code: string;
  etat: string;
  date: string;
  createdAt: string;
  modifiedAt: string;
  bonEnlevementId: string;
  bonEnlevementCode: string;
  dranefOwner: string;
  dranefDestinataire: string;
  dpanefDestinataire: string;
  pepiniere: string;
  responsable: string;
  createdBy: string;
  isInterDranef: boolean;
  rankInBe: number;
  totalInBe: number;
  hasPieceJointe: boolean;
  pieceJointeId: string | null;
  pieceJointeName: string | null;
  pieceJointeCreatedAt: string | null;
  totalQteSortie: number;
  totalQteRecue: number;
  lignesTotal: number;
  lignesQteSortieRenseignee: number;
  lignesQteRecueRenseignee: number;
  hasQteSortie: boolean;
  hasQteRecue: boolean;
  sequentialStatus: 'na_first' | SequentialCheckStatus;
  prevBsCode: string | null;
  prevBsHasPj: boolean | null;
  prevBsPjUploadedAt: string | null;
}

export interface SequentialPairCheck {
  beId: string;
  beCode: string;
  dranefDestinataire: string;
  prevBsId: string;
  prevBsCode: string;
  prevBsPepiniere: string;
  prevBsDranefOwner: string;
  prevBsResponsable: string;
  prevBsCreatedAt: string;
  prevBsHasPj: boolean;
  prevBsPjCreatedAt: string | null;
  currBsId: string;
  currBsCode: string;
  currBsPepiniere: string;
  currBsDranefOwner: string;
  currBsResponsable: string;
  currBsCreatedAt: string;
  isCrossNursery: boolean;
  status: SequentialCheckStatus;
  delayHoursAfterCurrCreation: number | null;
  diagnostic: string;
}

export interface NurseryScoringRow {
  key: string;
  dranef: string;
  pepiniere: string;
  responsables: string[];
  bsTotal: number;
  bsWithPj: number;
  bsWithoutPj: number;
  tauxPj: number;
  seqPairsTotal: number;
  seqPairsOk: number;
  seqViolationsMissingPj: number;
  seqViolationsLatePj: number;
  seqViolationsTotal: number;
  tauxSequentiel: number | null;
  bsWithQteSortie: number;
  bsWithoutQteSortie: number;
  bsWithQteRecue: number;
  bsWithoutQteRecue: number;
  tauxQteSortie: number;
  tauxQteRecue: number;
  tauxQteComposite: number;
  totalQteSortie: number;
  totalQteRecue: number;
  scorePj: number;
  scoreSeq: number | null;
  scoreQte: number;
  scoreTotal: number;
  level: ScoringLevel;
  beCount: number;
  lastBsDate: string | null;
  bonsSortie: NurseryBsAuditItem[];
  violations: SequentialPairCheck[];
}

export interface DranefScoringSummary {
  dranef: string;
  nbPepinieres: number;
  nbCritiques: number;
  nbAameliorer: number;
  nbSatisfaisants: number;
  nbExemplaires: number;
  bsTotal: number;
  bsWithPj: number;
  bsWithoutPj: number;
  tauxPj: number;
  seqPairsTotal: number;
  seqPairsOk: number;
  seqViolationsMissingPj: number;
  seqViolationsLatePj: number;
  seqViolationsTotal: number;
  tauxSequentiel: number | null;
  bsWithQteSortie: number;
  bsWithQteRecue: number;
  tauxQteSortie: number;
  tauxQteRecue: number;
  totalQteSortie: number;
  totalQteRecue: number;
  scoreMoyen: number;
  level: ScoringLevel;
  pepinieres: NurseryScoringRow[];
}

export interface NurseryScoringApiResponse {
  success: boolean;
  source: 'drrce_live' | 'cache';
  lastUpdated: string;
  summary: {
    totalDranefs: number;
    totalPepinieres: number;
    totalBs: number;
    bsWithPj: number;
    bsWithoutPj: number;
    tauxPjGlobal: number;
    seqPairsTotal: number;
    seqPairsOk: number;
    seqViolationsMissingPj: number;
    seqViolationsLatePj: number;
    seqViolationsTotal: number;
    tauxSequentielGlobal: number | null;
    bsWithQteSortie: number;
    bsWithQteRecue: number;
    tauxQteSortieGlobal: number;
    tauxQteRecueGlobal: number;
    totalQteSortie: number;
    totalQteRecue: number;
    scoreMoyenGlobal: number;
    nbCritiques: number;
    nbAameliorer: number;
    nbSatisfaisants: number;
    nbExemplaires: number;
    nbMultiBsBes: number;
  };
  dranefs: DranefScoringSummary[];
  pepinieres: NurseryScoringRow[];
  sequentialChecks: SequentialPairCheck[];
}
