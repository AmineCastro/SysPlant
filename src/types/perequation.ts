export interface PerequationDossier {
  id: string;
  code: string;
  campagne: string;
  programmeName: string;
  dranef: string;
  etat: string;
  autoriserComblementManques?: boolean;
  createdByName?: string;
  createdAt?: string;
  lignesCount: number;
  totalBesoin: number;
  totalAlloue: number;
  totalManquant: number;
  tauxCouverture: number;
}

export interface PerequationLigne {
  id: string;
  dossierId: string;
  dossierCode: string;
  campagne: string;

  // 19 exact columns from official template:
  dranef: string;                      // 1. DRANEF
  dpanef: string;                      // 2. DPANEF
  numMarche: string;                   // 3. N° Marché
  etatMarche: string;                  // 4. État marché
  nomPerimetre: string;                // 5. Nom périmètre
  codeAction: string;                  // 6. Code action
  supConcernee: number;                // 7. Superficie concer (Ha)
  etatAvancement: string;              // 8. État avancement
  essence: string;                     // 9. Essence
  type: string;                        // 10. Type (Nouvelle Plantation, Regarni 2ème campagne, Marchés ajournés...)
  pepinierePrevue: string;             // 11. Pépinière prévue
  pepiniereEnlevement: string;         // 12. Pépinière d’enlèvement (Système officiel EspoCRM DRRCE)
  pepiniereApprovisionnement?: string; // Alias pour compatibilité
  identifiantStock: string;            // 13. Identifiant stock
  besoinInitial: number;               // 14. Besoin initial (reflète exactement le % calculé pour les regarnis)
  qteAllouee: number;                  // 15. Qté allouée
  qteAenlever?: number;                // Qté à enlever (CLigneEnlevement liée)
  qteEnlevee: number;                  // 16. Qté enlevée (CBonSortieLigne liée)
  qteRecuperee: number;                // 17. Qté récupérée
  qteManquante: number;                // 18. Qté manquant
  etat: 'Satisfait' | 'Partiellement satisfait' | 'Insatisfait' | string; // 19. État

  // Métadonnées d'arbitrage
  fournisseur: 'ANEF' | string;        // Fournisseur des plants : Exclusivement ANEF (exclusion stricte des plants à la charge de l'entreprise)

  // Aliases for compatibility
  typeTravaux?: string;
  pepiniereProposee?: string;
  qteBesoinInitial: number;
  qteBesoinReel: number;
  tauxSatisfaction: number;
  wkt?: string;
  motif?: string;
  order?: number;
  // Geospatial Centroid & Nursery Distance (SIG Paramètres EspoCRM)
  centroidLat?: number | null;
  centroidLng?: number | null;
  epsgCode?: string | null;
  pepiniereLat?: number | null;
  pepiniereLng?: number | null;
  pepiniereMatchedName?: string | null;
  distanceKm?: number | null;
  nearestPepiniere?: string | null;
  nearestPepiniereDranef?: string | null;
  nearestDistanceKm?: number | null;
}

export interface PepiniereGeo {
  id: string;
  name: string;
  dranef: string;
  dpanef?: string;
  type?: string;
  lat: number | null;
  lng: number | null;
}

export interface SupplyMarketRow {
  dranef: string;
  marche: string;
  titulaire: string;
  pepiniere: string;
  essence: string;
  qteNotifiee: number;
  isResilie?: boolean;
  statut?: string;
}

export interface ConfrontationEssenceRow {
  key: string;
  dranef: string;
  essence: string;
  besoinTotal: number;
  qteAllouee: number;
  qteNotifiee: number;
  solde: number; // qteNotifiee - besoinTotal (+ excédent, - déficit)
  tauxCouverture: number;
  marches: string[];
  titulaires: string[];
  pepinieres: string[];
  lignesCount: number;
}

export interface DranefPerequationStat {
  dranef: string;
  codeDossier: string;
  campagne: string;
  lignesCount: number;
  besoinInitial: number;
  besoinReel: number;
  alloue: number;
  manquant: number;
  superficie: number;
  tauxSatisfaction: number;
  statut: string;
}

export interface EssencePerequationStat {
  essence: string;
  lignesCount: number;
  besoinTotal: number;
  alloueTotal: number;
  manquantTotal: number;
  tauxSatisfaction: number;
}

export interface PerequationNationalSummary {
  totalDossiers: number;
  totalLignes: number;
  totalBesoins: number;
  totalAlloue: number;
  totalManquant: number;
  totalSuperficie: number;
  tauxSatisfactionGlobal: number;
  dranefStats: DranefPerequationStat[];
  essenceStats: EssencePerequationStat[];
  campagneStats: {
    campagne: string;
    dossiersCount: number;
    lignesCount: number;
    besoinTotal: number;
    alloueTotal: number;
    manquantTotal: number;
  }[];
}

export interface PerequationApiResponse {
  success: boolean;
  dossiers: PerequationDossier[];
  lines: PerequationLigne[];
  pepinieresGeo?: PepiniereGeo[];
  summary: PerequationNationalSummary;
  lastUpdated: string;
  source: 'espo_live' | 'cache' | 'local_seed';
  message?: string;
}
