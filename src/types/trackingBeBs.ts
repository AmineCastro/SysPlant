export type AttachmentSlot = 'pvReception' | 'pvReception2' | 'pieceJointe';

export interface TrackedAttachment {
  id: string;
  name: string;
  slot: AttachmentSlot;
  slotLabel: string;
  mimeType?: string | null;
  size?: number | null;
}

export interface TrackedBeLigne {
  id: string;
  code: string;
  essence: string;
  perimetre: string;
  dpanef: string;
  pepiniere: string;
  marche: string;
  marcheFourniture: string;
  identifiantStock: string;
  qteBesoin: number;
  qteReservee: number;
  qteAenlever: number;
}

export interface TrackedBonSortie {
  id: string;
  code: string;
  etat: string;
  date: string;
  pepiniere: string;
  responsable: string;
  typeProgramme: string;
  createdBy: string;
  bonEnlevementId: string;
  bonEnlevementCode: string;
  numBonEnlevement: string;
  dranef: string;
  dpanef: string;
  programme: string;
  hasPieceJointe: boolean;
  pieceJointe: TrackedAttachment | null;
  totalQteSortie: number;
  totalQteRecue: number;
  totalQteRestante: number;
  lignesCount: number;
  essences: string[];
  perimetres: string[];
  delaiApresBeJours: number | null;
}

export type AlertLevel = 'critique' | 'attention' | 'normal' | 'brouillon';

export interface TrackedBonEnlevement {
  id: string;
  code: string;
  etat: string;
  date: string;
  createdAt: string;
  dateDebutValidite: string;
  dateFinValidite: string;
  isExpired: boolean;
  numeroDepart: string;
  dateDepart: string;
  dranef: string;
  dranefEnlevement: string;
  dpanef: string;
  pepiniere: string;
  programme: string;
  typeProgramme: string;
  marche: string;
  subvention: string;
  enlevePar: string;
  createdBy: string;
  description: string;

  // Pièces jointes BE
  hasPvReception: boolean;
  hasPvReception2: boolean;
  hasPieceJointeMultiple: boolean;
  hasAnyAttachment: boolean;
  attachmentsCount: number;
  attachments: TrackedAttachment[];

  // Volumes & lignes
  totalQteBesoin: number;
  totalQteReservee: number;
  totalQteAenlever: number;
  totalQteSortie: number;
  totalQteRestanteAEnlever: number;
  tauxExecutionSortie: number;
  lignesCount: number;
  essences: string[];
  perimetres: string[];
  lignes: TrackedBeLigne[];

  // Lien Bons de Sortie
  hasBonSortie: boolean;
  bonsSortieCount: number;
  bonsSortieWithPjCount: number;
  bonsSortieWithoutPjCount: number;
  bonsSortie: TrackedBonSortie[];
  allBsHavePj: boolean;
  isDossierComplet: boolean;

  // Suivi délai sans BS
  joursSansBs: number | null;
  niveauAlerte: AlertLevel;
}

export interface TrackingDranefStat {
  dranef: string;
  beTotal: number;
  beWithPj: number;
  beWithoutPj: number;
  beSansBs: number;
  beAvecBs: number;
  plantsSansBs: number;
  bsTotal: number;
  bsWithPj: number;
  bsWithoutPj: number;
  tauxConformiteBe: number;
  tauxConformiteBs: number;
}

export interface TrackingBeBsSummary {
  totalBe: number;
  beValides: number;
  beDraft: number;
  beWithAnyPj: number;
  beWithoutPj: number;
  beWithPv1: number;
  beWithPv2: number;
  beWithPjMultiple: number;
  beWithBs: number;
  beWithoutBs: number;
  beWithoutBsValides: number;
  beWithoutBsCritique: number;
  beWithoutBsExpired: number;
  totalPlantsAenlever: number;
  totalPlantsSansBs: number;
  totalPlantsSortis: number;
  totalBs: number;
  bsWithPj: number;
  bsWithoutPj: number;
  bsOrphelins: number;
  dossiersComplets: number;
  dossiersIncomplets: number;
  dranefStats: TrackingDranefStat[];
}

export interface TrackingBeBsApiResponse {
  success: boolean;
  bonsEnlevement: TrackedBonEnlevement[];
  bonsSortie: TrackedBonSortie[];
  summary: TrackingBeBsSummary;
  lastUpdated: string;
  source: 'espo_live' | 'cache';
  message?: string;
}
