export interface Regarni2Ligne {
  id: string;
  besoinPlantRegarniId: string;
  codeBR: string;
  codeBesoin: string;
  hasDetailLine: boolean;

  // Origine (FicheAction)
  ficheActionId: string;
  codeFicheOrigine: string;
  cpOrigine: string;
  nomPerimetre: string;
  foret: string;
  projet: string;
  natureJuridique: string;
  actionOrigine: string;
  numMarche: string;

  // Campagne Regarnis 2ème Campagne
  cpRegarni: string;
  campagneRegarni: string;
  refDepense: string;
  niveau: string;

  // Localisation
  dranef: string;
  dpanef: string;
  secteur: string;
  zdf: string;

  // Statuts & Évaluation
  etatFiche: string;
  etatLigne: string;
  etatAvancement: string;
  isCancelledDpDr: boolean;
  tauxReussite: number | null;
  tauxMortalite: number | null;
  dateEvaluationReussite: string;

  // Essences, Surfaces & Volumes
  essence: string;
  groupeDessence: string;
  fournisseur: 'ANEF' | 'Entreprise';
  fournisseurRaw: string;
  pepiniere: string;
  superficieTotaleFiche: number;
  supNet: number;
  supConcernee: number;
  nombreDePlants: number;
  nombreTotalPlantsFiche: number;
  nombrePlantsHR: number;
  categorie: string;
  plantation: string;

  // Croisement Péréquation Définitive
  dansPerequation: boolean;
  dossierPerequation: string;
  qteAlloueePerequation: number;
  qteManquantePerequation: number;
  etatPerequation: string;
}

export interface Regarni2Summary {
  totalFiches: number;
  totalLignes: number;
  totalPlants: number;
  totalPlantsAnef: number;
  totalPlantsEntreprise: number;
  totalSuperficieConcernee: number;
  fichesApprouvees: number;
  fichesAnnuleesDpDr: number;
  tauxReussiteMoyen: number | null;
  cpOrigineStats: {
    cpOrigine: string;
    fichesCount: number;
    lignesCount: number;
    plantsTotal: number;
    plantsAnef: number;
    plantsEntreprise: number;
  }[];
  cpRegarniStats: {
    cpRegarni: string;
    fichesCount: number;
    lignesCount: number;
    plantsTotal: number;
  }[];
}

export interface Regarni2ApiResponse {
  success: boolean;
  lines: Regarni2Ligne[];
  summary: Regarni2Summary;
  lastUpdated: string;
  source: 'espo_live' | 'cache';
  message?: string;
}
