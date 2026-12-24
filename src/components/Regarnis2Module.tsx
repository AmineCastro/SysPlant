import React, { useState, useEffect, useMemo } from 'react';
import { Regarni2Ligne, Regarni2ApiResponse } from '../types/regarni2';
import * as XLSX from 'xlsx';
import {
  Sprout,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Search,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  Building2,
  Layers,
  Table as TableIcon,
  CalendarRange,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  GitBranch,
  TreePine
} from 'lucide-react';

interface Regarnis2ModuleProps {
  onBackToDashboard?: () => void;
  syncVersion?: number;
}

export const Regarnis2Module: React.FC<Regarnis2ModuleProps> = ({
  onBackToDashboard,
  syncVersion = 0,
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [data, setData] = useState<Regarni2ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // View & pagination
  const [viewMode, setViewMode] = useState<'details' | 'cp_matrix' | 'dranef_summary'>('details');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(100);
  const [selectedRow, setSelectedRow] = useState<Regarni2Ligne | null>(null);

  // Full filter suite (explicitly highlighting CP de la fiche d'origine)
  const [selectedCpOrigine, setSelectedCpOrigine] = useState<string>('all');
  const [selectedCpRegarni, setSelectedCpRegarni] = useState<string>('all');
  const [selectedDranef, setSelectedDranef] = useState<string>('all');
  const [selectedDpanef, setSelectedDpanef] = useState<string>('all');
  const [selectedFournisseur, setSelectedFournisseur] = useState<string>('all');
  const [selectedEtatFiche, setSelectedEtatFiche] = useState<string>('all');
  const [excludeCancelled, setExcludeCancelled] = useState<boolean>(false);
  const [selectedEssence, setSelectedEssence] = useState<string>('all');
  const [selectedGroupeEssence, setSelectedGroupeEssence] = useState<string>('all');
  const [selectedPepiniere, setSelectedPepiniere] = useState<string>('all');
  const [selectedNature, setSelectedNature] = useState<string>('all');
  const [selectedAvancement, setSelectedAvancement] = useState<string>('all');
  const [selectedReussite, setSelectedReussite] = useState<string>('all');
  const [selectedPerequation, setSelectedPerequation] = useState<string>('all');
  const [includeEmptyDrafts, setIncludeEmptyDrafts] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Sorting
  const [sortField, setSortField] = useState<keyof Regarni2Ligne>('codeBR');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const loadData = async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const url = forceRefresh
        ? '/api/drrce/regarnis-2eme-campagne?refresh=true'
        : '/api/drrce/regarnis-2eme-campagne';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Impossible de charger les fiches Regarnis 2ème Campagne');
      const json: Regarni2ApiResponse = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Erreur réseau');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(true);
  }, [syncVersion]);

  const handleSyncFresh = async () => {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch('/api/drrce/regarnis-2eme-campagne/sync', { method: 'POST' });
      if (!res.ok) throw new Error('Erreur lors de la synchronisation EspoCRM');
      const json: Regarni2ApiResponse = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Erreur de synchronisation');
    } finally {
      setSyncing(false);
    }
  };

  const rawLines = data?.lines || [];

  // Distinct dropdown options dynamically built from EspoCRM records
  const filterOptions = useMemo(() => {
    const cpOrigineCounts = new Map<string, number>();
    const cpRegarniSet = new Set<string>();
    const dranefSet = new Set<string>();
    const dpanefSet = new Set<string>();
    const etatSet = new Set<string>();
    const essenceSet = new Set<string>();
    const groupeSet = new Set<string>();
    const pepSet = new Set<string>();
    const natureSet = new Set<string>();
    const avancementSet = new Set<string>();

    rawLines.forEach((l) => {
      cpOrigineCounts.set(l.cpOrigine, (cpOrigineCounts.get(l.cpOrigine) || 0) + 1);
      if (l.cpRegarni) cpRegarniSet.add(l.cpRegarni);
      if (l.dranef) dranefSet.add(l.dranef);
      if (selectedDranef === 'all' || l.dranef === selectedDranef) {
        if (l.dpanef && l.dpanef !== '-') dpanefSet.add(l.dpanef);
      }
      if (l.etatFiche) etatSet.add(l.etatFiche);
      if (l.essence && l.essence !== 'Aucune ligne saisie') essenceSet.add(l.essence);
      if (l.groupeDessence && l.groupeDessence !== '-') groupeSet.add(l.groupeDessence);
      if (l.pepiniere && l.pepiniere !== '-') pepSet.add(l.pepiniere);
      if (l.natureJuridique && l.natureJuridique !== '-') natureSet.add(l.natureJuridique);
      if (l.etatAvancement && l.etatAvancement !== '-') avancementSet.add(l.etatAvancement);
    });

    const cpOrigineList = Array.from(cpOrigineCounts.entries())
      .map(([cp, count]) => ({ cp, count }))
      .sort((a, b) => b.cp.localeCompare(a.cp));

    return {
      cpOrigineList,
      cpRegarniList: Array.from(cpRegarniSet).sort((a, b) => b.localeCompare(a)),
      dranefList: Array.from(dranefSet).sort(),
      dpanefList: Array.from(dpanefSet).sort(),
      etatList: Array.from(etatSet).sort(),
      essenceList: Array.from(essenceSet).sort(),
      groupeList: Array.from(groupeSet).sort(),
      pepiniereList: Array.from(pepSet).sort(),
      natureList: Array.from(natureSet).sort(),
      avancementList: Array.from(avancementSet).sort(),
    };
  }, [rawLines, selectedDranef]);

  // Apply all filters
  const filteredLines = useMemo(() => {
    return rawLines.filter((l) => {
      if (!includeEmptyDrafts && !l.hasDetailLine) return false;
      if (selectedCpOrigine !== 'all' && l.cpOrigine !== selectedCpOrigine) return false;
      if (selectedCpRegarni !== 'all' && l.cpRegarni !== selectedCpRegarni) return false;
      if (selectedDranef !== 'all' && l.dranef !== selectedDranef) return false;
      if (selectedDpanef !== 'all' && l.dpanef !== selectedDpanef) return false;
      if (selectedFournisseur !== 'all' && l.fournisseur !== selectedFournisseur) return false;
      if (selectedEtatFiche !== 'all' && l.etatFiche !== selectedEtatFiche) return false;
      if (
        excludeCancelled &&
        (l.isCancelledDpDr || l.etatFiche.toLowerCase().includes('rejet'))
      ) {
        return false;
      }
      if (selectedEssence !== 'all' && l.essence !== selectedEssence) return false;
      if (selectedGroupeEssence !== 'all' && l.groupeDessence !== selectedGroupeEssence) return false;
      if (selectedPepiniere !== 'all' && l.pepiniere !== selectedPepiniere) return false;
      if (selectedNature !== 'all' && l.natureJuridique !== selectedNature) return false;
      if (selectedAvancement !== 'all' && l.etatAvancement !== selectedAvancement) return false;

      if (selectedPerequation === 'yes' && !l.dansPerequation) return false;
      if (selectedPerequation === 'no' && l.dansPerequation) return false;

      if (selectedReussite !== 'all') {
        if (selectedReussite === 'none' && l.tauxReussite !== null) return false;
        if (selectedReussite === 'lt25' && (l.tauxReussite === null || l.tauxReussite >= 25)) return false;
        if (
          selectedReussite === '25_50' &&
          (l.tauxReussite === null || l.tauxReussite < 25 || l.tauxReussite >= 50)
        ) {
          return false;
        }
        if (
          selectedReussite === '50_75' &&
          (l.tauxReussite === null || l.tauxReussite < 50 || l.tauxReussite >= 75)
        ) {
          return false;
        }
        if (selectedReussite === 'gte75' && (l.tauxReussite === null || l.tauxReussite < 75)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          l.codeBR.toLowerCase().includes(q) ||
          l.codeFicheOrigine.toLowerCase().includes(q) ||
          l.cpOrigine.toLowerCase().includes(q) ||
          l.cpRegarni.toLowerCase().includes(q) ||
          l.nomPerimetre.toLowerCase().includes(q) ||
          l.dranef.toLowerCase().includes(q) ||
          l.dpanef.toLowerCase().includes(q) ||
          l.essence.toLowerCase().includes(q) ||
          l.pepiniere.toLowerCase().includes(q) ||
          l.foret.toLowerCase().includes(q) ||
          l.projet.toLowerCase().includes(q) ||
          l.secteur.toLowerCase().includes(q) ||
          l.zdf.toLowerCase().includes(q) ||
          l.numMarche.toLowerCase().includes(q) ||
          l.dossierPerequation.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [
    rawLines,
    includeEmptyDrafts,
    selectedCpOrigine,
    selectedCpRegarni,
    selectedDranef,
    selectedDpanef,
    selectedFournisseur,
    selectedEtatFiche,
    excludeCancelled,
    selectedEssence,
    selectedGroupeEssence,
    selectedPepiniere,
    selectedNature,
    selectedAvancement,
    selectedReussite,
    selectedPerequation,
    searchQuery,
  ]);

  // Reset pagination on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [
    includeEmptyDrafts,
    selectedCpOrigine,
    selectedCpRegarni,
    selectedDranef,
    selectedDpanef,
    selectedFournisseur,
    selectedEtatFiche,
    excludeCancelled,
    selectedEssence,
    selectedGroupeEssence,
    selectedPepiniere,
    selectedNature,
    selectedAvancement,
    selectedReussite,
    selectedPerequation,
    searchQuery,
  ]);

  // Sorting
  const sortedLines = useMemo(() => {
    return [...filteredLines].sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];
      if (aVal === null || aVal === undefined) {
        aVal = typeof bVal === 'number' ? -1 : '';
      }
      if (bVal === null || bVal === undefined) {
        bVal = typeof aVal === 'number' ? -1 : '';
      }
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredLines, sortField, sortDirection]);

  const paginatedLines = useMemo(() => {
    if (pageSize === -1) return sortedLines;
    const start = (currentPage - 1) * pageSize;
    return sortedLines.slice(start, start + pageSize);
  }, [sortedLines, currentPage, pageSize]);

  const totalPages = pageSize === -1 ? 1 : Math.max(1, Math.ceil(sortedLines.length / pageSize));

  // Dynamic KPIs
  const dynamicKPIs = useMemo(() => {
    const fichesSet = new Set<string>();
    const fichesApproved = new Set<string>();
    const fichesCancelled = new Set<string>();
    const reussites: number[] = [];

    let totalPlants = 0;
    let totalAnef = 0;
    let totalEntreprise = 0;
    let totalSup = 0;
    let totalAllouePereq = 0;

    filteredLines.forEach((l) => {
      if (!fichesSet.has(l.besoinPlantRegarniId)) {
        fichesSet.add(l.besoinPlantRegarniId);
        if (l.etatFiche.toLowerCase().includes('approuv')) fichesApproved.add(l.besoinPlantRegarniId);
        if (l.isCancelledDpDr) fichesCancelled.add(l.besoinPlantRegarniId);
        if (l.tauxReussite !== null) reussites.push(l.tauxReussite);
      }
      if (l.hasDetailLine) {
        totalPlants += l.nombreDePlants;
        if (l.fournisseur === 'Entreprise') totalEntreprise += l.nombreDePlants;
        else totalAnef += l.nombreDePlants;
        totalSup += l.supConcernee;
        totalAllouePereq += l.qteAlloueePerequation;
      }
    });

    const tauxReussiteMoy =
      reussites.length > 0
        ? Math.round((reussites.reduce((s, v) => s + v, 0) / reussites.length) * 10) / 10
        : null;

    return {
      fichesCount: fichesSet.size,
      lignesCount: filteredLines.length,
      totalPlants,
      totalAnef,
      totalEntreprise,
      totalSup: Math.round(totalSup * 10) / 10,
      totalAllouePereq,
      fichesApproved: fichesApproved.size,
      fichesCancelled: fichesCancelled.size,
      tauxReussiteMoy,
    };
  }, [filteredLines]);

  // Matrix: CP de la fiche d'origine × CP Regarnis
  const cpCrossMatrix = useMemo(() => {
    const map = new Map<
      string,
      {
        cpOrigine: string;
        cpRegarni: string;
        fiches: Set<string>;
        lignesCount: number;
        plantsAnef: number;
        plantsEntreprise: number;
        plantsTotal: number;
        superficie: number;
        reussites: number[];
      }
    >();

    filteredLines.forEach((l) => {
      const key = `${l.cpOrigine}|||${l.cpRegarni}`;
      if (!map.has(key)) {
        map.set(key, {
          cpOrigine: l.cpOrigine,
          cpRegarni: l.cpRegarni,
          fiches: new Set<string>(),
          lignesCount: 0,
          plantsAnef: 0,
          plantsEntreprise: 0,
          plantsTotal: 0,
          superficie: 0,
          reussites: [],
        });
      }
      const entry = map.get(key)!;
      if (!entry.fiches.has(l.besoinPlantRegarniId)) {
        entry.fiches.add(l.besoinPlantRegarniId);
        if (l.tauxReussite !== null) entry.reussites.push(l.tauxReussite);
      }
      entry.lignesCount++;
      if (l.hasDetailLine) {
        entry.plantsTotal += l.nombreDePlants;
        if (l.fournisseur === 'Entreprise') entry.plantsEntreprise += l.nombreDePlants;
        else entry.plantsAnef += l.nombreDePlants;
        entry.superficie += l.supConcernee;
      }
    });

    return Array.from(map.values())
      .map((x) => ({
        cpOrigine: x.cpOrigine,
        cpRegarni: x.cpRegarni,
        fichesCount: x.fiches.size,
        lignesCount: x.lignesCount,
        plantsAnef: x.plantsAnef,
        plantsEntreprise: x.plantsEntreprise,
        plantsTotal: x.plantsTotal,
        superficie: Math.round(x.superficie * 10) / 10,
        tauxReussiteMoy:
          x.reussites.length > 0
            ? Math.round((x.reussites.reduce((s, v) => s + v, 0) / x.reussites.length) * 10) / 10
            : null,
      }))
      .sort(
        (a, b) =>
          b.cpOrigine.localeCompare(a.cpOrigine) || b.cpRegarni.localeCompare(a.cpRegarni)
      );
  }, [filteredLines]);

  // DRANEF Breakdown
  const dranefBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        dranef: string;
        fiches: Set<string>;
        approuvees: Set<string>;
        annulees: Set<string>;
        lignesCount: number;
        plantsAnef: number;
        plantsEntreprise: number;
        plantsTotal: number;
        superficie: number;
        reussites: number[];
      }
    >();

    filteredLines.forEach((l) => {
      if (!map.has(l.dranef)) {
        map.set(l.dranef, {
          dranef: l.dranef,
          fiches: new Set<string>(),
          approuvees: new Set<string>(),
          annulees: new Set<string>(),
          lignesCount: 0,
          plantsAnef: 0,
          plantsEntreprise: 0,
          plantsTotal: 0,
          superficie: 0,
          reussites: [],
        });
      }
      const d = map.get(l.dranef)!;
      if (!d.fiches.has(l.besoinPlantRegarniId)) {
        d.fiches.add(l.besoinPlantRegarniId);
        if (l.etatFiche.toLowerCase().includes('approuv')) d.approuvees.add(l.besoinPlantRegarniId);
        if (l.isCancelledDpDr) d.annulees.add(l.besoinPlantRegarniId);
        if (l.tauxReussite !== null) d.reussites.push(l.tauxReussite);
      }
      d.lignesCount++;
      if (l.hasDetailLine) {
        d.plantsTotal += l.nombreDePlants;
        if (l.fournisseur === 'Entreprise') d.plantsEntreprise += l.nombreDePlants;
        else d.plantsAnef += l.nombreDePlants;
        d.superficie += l.supConcernee;
      }
    });

    return Array.from(map.values())
      .map((d) => ({
        dranef: d.dranef,
        fichesCount: d.fiches.size,
        approuveesCount: d.approuvees.size,
        annuleesCount: d.annulees.size,
        lignesCount: d.lignesCount,
        plantsAnef: d.plantsAnef,
        plantsEntreprise: d.plantsEntreprise,
        plantsTotal: d.plantsTotal,
        superficie: Math.round(d.superficie * 10) / 10,
        tauxReussiteMoy:
          d.reussites.length > 0
            ? Math.round((d.reussites.reduce((s, v) => s + v, 0) / d.reussites.length) * 10) / 10
            : null,
      }))
      .sort((a, b) => b.plantsTotal - a.plantsTotal);
  }, [filteredLines]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCpOrigine !== 'all') count++;
    if (selectedCpRegarni !== 'all') count++;
    if (selectedDranef !== 'all') count++;
    if (selectedDpanef !== 'all') count++;
    if (selectedFournisseur !== 'all') count++;
    if (selectedEtatFiche !== 'all') count++;
    if (excludeCancelled) count++;
    if (selectedEssence !== 'all') count++;
    if (selectedGroupeEssence !== 'all') count++;
    if (selectedPepiniere !== 'all') count++;
    if (selectedNature !== 'all') count++;
    if (selectedAvancement !== 'all') count++;
    if (selectedReussite !== 'all') count++;
    if (selectedPerequation !== 'all') count++;
    if (!includeEmptyDrafts) count++;
    if (searchQuery.trim()) count++;
    return count;
  }, [
    selectedCpOrigine,
    selectedCpRegarni,
    selectedDranef,
    selectedDpanef,
    selectedFournisseur,
    selectedEtatFiche,
    excludeCancelled,
    selectedEssence,
    selectedGroupeEssence,
    selectedPepiniere,
    selectedNature,
    selectedAvancement,
    selectedReussite,
    selectedPerequation,
    includeEmptyDrafts,
    searchQuery,
  ]);

  const resetAllFilters = () => {
    setSelectedCpOrigine('all');
    setSelectedCpRegarni('all');
    setSelectedDranef('all');
    setSelectedDpanef('all');
    setSelectedFournisseur('all');
    setSelectedEtatFiche('all');
    setExcludeCancelled(false);
    setSelectedEssence('all');
    setSelectedGroupeEssence('all');
    setSelectedPepiniere('all');
    setSelectedNature('all');
    setSelectedAvancement('all');
    setSelectedReussite('all');
    setSelectedPerequation('all');
    setIncludeEmptyDrafts(true);
    setSearchQuery('');
  };

  const handleSort = (field: keyof Regarni2Ligne) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleExportExcel = () => {
    if (!filteredLines.length) return;
    const detailSheet = filteredLines.map((l) => ({
      'CP Fiche Origine': l.cpOrigine,
      'CP Regarnis 2e Camp.': l.cpRegarni,
      'Code Fiche Regarnis (BR)': l.codeBR,
      'Code Fiche Origine (FP)': l.codeFicheOrigine,
      'DRANEF': l.dranef,
      'DPANEF': l.dpanef,
      'Périmètre': l.nomPerimetre,
      'Forêt': l.foret,
      'Secteur': l.secteur,
      'ZDF': l.zdf,
      'Nature Juridique': l.natureJuridique,
      'N° Marché / Réf.': l.numMarche,
      'Essence': l.essence,
      'Groupe Essence': l.groupeDessence,
      'Fournisseur': l.fournisseurRaw,
      'Pépinière': l.pepiniere,
      'Superficie Concer. (Ha)': l.supConcernee,
      'Taux Réussite (%)': l.tauxReussite ?? '',
      'Taux Mortalité (%)': l.tauxMortalite ?? '',
      'Nombre de Plants': l.nombreDePlants,
      'État Fiche Regarnis': l.etatFiche,
      'État Avancement': l.etatAvancement,
      'Dans Péréquation': l.dansPerequation ? 'Oui' : 'Non',
      'Dossier Péréquation': l.dossierPerequation || '-',
      'Qté Allouée Péréquation': l.qteAlloueePerequation,
    }));

    const matrixSheet = cpCrossMatrix.map((m) => ({
      'CP Fiche Origine': m.cpOrigine,
      'CP Regarnis': m.cpRegarni,
      'Nb Fiches BR': m.fichesCount,
      'Nb Lignes Essences': m.lignesCount,
      'Superficie (Ha)': m.superficie,
      'Plants ANEF': m.plantsAnef,
      'Plants Entreprise': m.plantsEntreprise,
      'Total Plants': m.plantsTotal,
      'Taux Réussite Moyen (%)': m.tauxReussiteMoy ?? '',
    }));

    const dranefSheet = dranefBreakdown.map((d) => ({
      DRANEF: d.dranef,
      'Nb Fiches BR': d.fichesCount,
      'Fiches Approuvées DR': d.approuveesCount,
      'Fiches Annulées DP/DR': d.annuleesCount,
      'Nb Lignes Essences': d.lignesCount,
      'Superficie (Ha)': d.superficie,
      'Plants ANEF': d.plantsAnef,
      'Plants Entreprise': d.plantsEntreprise,
      'Total Plants': d.plantsTotal,
      'Taux Réussite Moyen (%)': d.tauxReussiteMoy ?? '',
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailSheet), 'Regarnis 2e Campagne');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(matrixSheet), 'CP Origine x CP Regarni');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dranefSheet), 'Synthèse DRANEF');
    XLSX.writeFile(wb, `ANEF_Regarnis_2eme_Campagne_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportCSV = () => {
    if (!filteredLines.length) return;
    const headers = [
      'CP Origine',
      'CP Regarni',
      'Code BR',
      'Code Fiche Origine',
      'DRANEF',
      'DPANEF',
      'Périmètre',
      'Essence',
      'Fournisseur',
      'Pépinière',
      'Superficie (Ha)',
      'Taux Réussite (%)',
      'Nombre de Plants',
      'État Fiche',
      'Dossier Péréquation',
    ];
    const rows = filteredLines.map((l) => [
      `"${l.cpOrigine}"`,
      `"${l.cpRegarni}"`,
      `"${l.codeBR}"`,
      `"${l.codeFicheOrigine}"`,
      `"${l.dranef}"`,
      `"${l.dpanef}"`,
      `"${l.nomPerimetre.replace(/"/g, '""')}"`,
      `"${l.essence}"`,
      `"${l.fournisseurRaw}"`,
      `"${l.pepiniere}"`,
      l.supConcernee,
      l.tauxReussite ?? '',
      l.nombreDePlants,
      `"${l.etatFiche}"`,
      `"${l.dossierPerequation || '-'}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ANEF_Regarnis_2eme_Campagne_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderEtatText = (etat: string, isCancelled: boolean) => {
    if (isCancelled || etat.toLowerCase().includes('rejet')) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{etat}</span>
        </span>
      );
    }
    if (etat.toLowerCase().includes('approuv')) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{etat}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>{etat}</span>
      </span>
    );
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Container */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span className="font-bold text-amber-800 uppercase tracking-wide">
                ANEF · DRRCE
              </span>
              <span aria-hidden="true">·</span>
              <span>Fiches BesoinPlantRegarni (BR) reliées aux Fiches Actions d&apos;origine (FP)</span>
              {data?.lastUpdated && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    MAJ {new Date(data.lastUpdated).toLocaleDateString('fr-FR')}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <Sprout className="w-6 h-6 text-amber-700 shrink-0" />
              <span>Module Regarnis Deuxième Campagne</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onBackToDashboard && (
              <button
                onClick={onBackToDashboard}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                ← Retour au Tableau Officiel
              </button>
            )}

            <button
              onClick={handleSyncFresh}
              disabled={syncing}
              className="px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Synchronisation...' : 'Actualiser EspoCRM'}</span>
            </button>

            <button
              onClick={handleExportExcel}
              disabled={!filteredLines.length}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
              <span>Exporter Excel</span>
            </button>

            <button
              onClick={handleExportCSV}
              disabled={!filteredLines.length}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Dedicated CP de la fiche d'origine Quick Filter Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mr-1">
            <GitBranch className="w-3.5 h-3.5 text-amber-700" />
            <span>CP de la fiche d&apos;origine :</span>
          </span>

          <button
            onClick={() => setSelectedCpOrigine('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border whitespace-nowrap shrink-0 ${
              selectedCpOrigine === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Tous les CP d&apos;origine ({rawLines.length.toLocaleString('fr-FR')})
          </button>

          {filterOptions.cpOrigineList.map((item) => (
            <button
              key={item.cp}
              onClick={() =>
                setSelectedCpOrigine(selectedCpOrigine === item.cp ? 'all' : item.cp)
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border whitespace-nowrap shrink-0 font-mono tabular-nums ${
                selectedCpOrigine === item.cp
                  ? 'bg-amber-700 text-white border-amber-700'
                  : 'bg-amber-50/70 text-amber-950 border-amber-200 hover:bg-amber-100'
              }`}
            >
              {item.cp} ({item.count.toLocaleString('fr-FR')})
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => loadData(true)}
            className="underline font-bold hover:text-red-950"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Fiches BR</span>
            <Layers className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {dynamicKPIs.fichesCount.toLocaleString('fr-FR')}
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {dynamicKPIs.lignesCount.toLocaleString('fr-FR')} lignes essences
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Superficie Regarni</span>
            <TreePine className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {dynamicKPIs.totalSup.toLocaleString('fr-FR')} <span className="text-xs font-normal text-slate-500">Ha</span>
          </div>
          <span className="text-[11px] text-slate-500">
            Superficie concernée lignes
          </span>
        </div>

        <div className="bg-amber-50/50 p-3.5 rounded-xl border border-amber-200">
          <div className="flex items-center justify-between text-amber-900 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Plants Regarnis</span>
            <Sprout className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-xl font-black text-amber-950 font-mono tabular-nums">
            {dynamicKPIs.totalPlants.toLocaleString('fr-FR')}
          </div>
          <span className="text-[11px] text-amber-800 font-mono tabular-nums">
            ANEF : {dynamicKPIs.totalAnef.toLocaleString('fr-FR')}
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Charge Entreprise</span>
            <Building2 className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {dynamicKPIs.totalEntreprise.toLocaleString('fr-FR')}
          </div>
          <span className="text-[11px] text-slate-500">
            Plants hors péréquation ANEF
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Réussite Moyenne</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {dynamicKPIs.tauxReussiteMoy !== null ? `${dynamicKPIs.tauxReussiteMoy}%` : '—'}
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {dynamicKPIs.fichesApproved} fiches approuvées DR
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Alloué Péréquation</span>
            <CalendarRange className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {dynamicKPIs.totalAllouePereq.toLocaleString('fr-FR')}
          </div>
          <span className="text-[11px] text-red-700 font-mono tabular-nums">
            {dynamicKPIs.fichesCancelled} annulée(s) DP/DR
          </span>
        </div>
      </div>

      {/* Multi-View Switcher + Search + Exhaustive Filter Matrix */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* View Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode('details')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'details'
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5 text-amber-700" />
              <span>Registre Détaillé ({filteredLines.length.toLocaleString('fr-FR')})</span>
            </button>

            <button
              onClick={() => setViewMode('cp_matrix')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'cp_matrix'
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5 text-amber-700" />
              <span>Matrice CP Origine × CP Regarni ({cpCrossMatrix.length})</span>
            </button>

            <button
              onClick={() => setViewMode('dranef_summary')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'dranef_summary'
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-amber-700" />
              <span>Synthèse par DRANEF ({dranefBreakdown.length})</span>
            </button>
          </div>

          {/* Global Search Input */}
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher code BR, FP origine, CP origine, périmètre, forêt, marché, essence..."
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium placeholder-slate-400 focus:bg-white focus:outline-hidden focus:border-amber-600 focus:ring-1 focus:ring-amber-600 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Exhaustive Filter Grid */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-amber-700" />
              <span>Tous les Filtres ({activeFiltersCount} actif{activeFiltersCount > 1 ? 's' : ''})</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setExcludeCancelled((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 ${
                  excludeCancelled
                    ? 'bg-amber-700 text-white border-amber-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {excludeCancelled ? 'Annulées DP/DR & rejetées masquées' : 'Masquer annulées DP/DR & rejetées'}
              </button>

              <button
                onClick={() => setIncludeEmptyDrafts((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 ${
                  !includeEmptyDrafts
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {includeEmptyDrafts ? 'Inclut fiches BR sans ligne (brouillons)' : 'Fiches avec lignes uniquement'}
              </button>

              {activeFiltersCount > 0 && (
                <button
                  onClick={resetAllFilters}
                  className="text-xs font-bold text-red-700 hover:text-red-900 underline px-2 py-1"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 text-xs">
            {/* 1. CP Fiche Origine */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                CP de la fiche d&apos;origine
              </span>
              <select
                value={selectedCpOrigine}
                onChange={(e) => setSelectedCpOrigine(e.target.value)}
                className="px-2.5 py-1.5 bg-amber-50/70 border border-amber-300 rounded-lg text-xs font-bold text-amber-950 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Tous les CP d&apos;origine ({filterOptions.cpOrigineList.length})</option>
                {filterOptions.cpOrigineList.map((o) => (
                  <option key={o.cp} value={o.cp}>
                    {o.cp} ({o.count})
                  </option>
                ))}
              </select>
            </label>

            {/* 2. CP Regarnis */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                CP Campagne Regarnis
              </span>
              <select
                value={selectedCpRegarni}
                onChange={(e) => setSelectedCpRegarni(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Tous les CP Regarnis ({filterOptions.cpRegarniList.length})</option>
                {filterOptions.cpRegarniList.map((cp) => (
                  <option key={cp} value={cp}>
                    {cp}
                  </option>
                ))}
              </select>
            </label>

            {/* 3. DRANEF */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                DRANEF
              </span>
              <select
                value={selectedDranef}
                onChange={(e) => {
                  setSelectedDranef(e.target.value);
                  setSelectedDpanef('all');
                }}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Toutes DRANEF ({filterOptions.dranefList.length})</option>
                {filterOptions.dranefList.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            {/* 4. DPANEF */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                DPANEF
              </span>
              <select
                value={selectedDpanef}
                onChange={(e) => setSelectedDpanef(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Toutes DPANEF ({filterOptions.dpanefList.length})</option>
                {filterOptions.dpanefList.map((dp) => (
                  <option key={dp} value={dp}>
                    {dp}
                  </option>
                ))}
              </select>
            </label>

            {/* 5. Fournisseur */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Fournisseur de plants
              </span>
              <select
                value={selectedFournisseur}
                onChange={(e) => setSelectedFournisseur(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Tous (ANEF &amp; Entreprise)</option>
                <option value="ANEF">ANEF uniquement</option>
                <option value="Entreprise">À la charge de l&apos;entreprise</option>
              </select>
            </label>

            {/* 6. État Fiche */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                État de la Fiche Regarnis
              </span>
              <select
                value={selectedEtatFiche}
                onChange={(e) => setSelectedEtatFiche(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Tous les états ({filterOptions.etatList.length})</option>
                {filterOptions.etatList.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </label>

            {/* 7. Essence */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Essence Forestière
              </span>
              <select
                value={selectedEssence}
                onChange={(e) => setSelectedEssence(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Toutes essences ({filterOptions.essenceList.length})</option>
                {filterOptions.essenceList.map((es) => (
                  <option key={es} value={es}>
                    {es}
                  </option>
                ))}
              </select>
            </label>

            {/* 8. Groupe d'Essence */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Groupe d&apos;Essence
              </span>
              <select
                value={selectedGroupeEssence}
                onChange={(e) => setSelectedGroupeEssence(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Tous groupes ({filterOptions.groupeList.length})</option>
                {filterOptions.groupeList.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>

            {/* 9. Pépinière */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Pépinière
              </span>
              <select
                value={selectedPepiniere}
                onChange={(e) => setSelectedPepiniere(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Toutes pépinières ({filterOptions.pepiniereList.length})</option>
                {filterOptions.pepiniereList.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            {/* 10. Nature Juridique */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Nature Juridique Terrain
              </span>
              <select
                value={selectedNature}
                onChange={(e) => setSelectedNature(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Toutes natures ({filterOptions.natureList.length})</option>
                {filterOptions.natureList.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            {/* 11. État Avancement */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                État d&apos;Avancement
              </span>
              <select
                value={selectedAvancement}
                onChange={(e) => setSelectedAvancement(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Tous avancements ({filterOptions.avancementList.length})</option>
                {filterOptions.avancementList.map((av) => (
                  <option key={av} value={av}>
                    {av}
                  </option>
                ))}
              </select>
            </label>

            {/* 12. Tranche Taux de Réussite */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Taux de Réussite Constaté
              </span>
              <select
                value={selectedReussite}
                onChange={(e) => setSelectedReussite(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Tous les taux</option>
                <option value="lt25">Inférieur à 25% (Critique)</option>
                <option value="25_50">Entre 25% et 50% (Faible)</option>
                <option value="50_75">Entre 50% et 75% (Moyen)</option>
                <option value="gte75">75% et plus (Satisfaisant)</option>
                <option value="none">Non évalué</option>
              </select>
            </label>

            {/* 13. Statut Péréquation */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Péréquation Définitive
              </span>
              <select
                value={selectedPerequation}
                onChange={(e) => setSelectedPerequation(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-amber-600"
              >
                <option value="all">Toutes (Dans / Hors Péréquation)</option>
                <option value="yes">Intégrées en Péréquation</option>
                <option value="no">Hors Péréquation</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && !data ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-3">
          <div className="h-5 w-64 bg-slate-200 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
        </div>
      ) : (
        <>
          {/* VUE 1 : REGISTRE DÉTAILLÉ */}
          {viewMode === 'details' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <TableIcon className="w-4 h-4 text-amber-400" />
                  <span>
                    Registre National Regarnis 2ème Campagne · {filteredLines.length.toLocaleString('fr-FR')} lignes ({dynamicKPIs.fichesCount.toLocaleString('fr-FR')} fiches BR)
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Lignes / page :</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs font-bold text-white"
                  >
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={250}>250</option>
                    <option value={-1}>Tout afficher</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[700px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-[11px] whitespace-nowrap">
                  <thead className="sticky top-0 z-20 bg-slate-100 shadow-xs">
                    <tr className="border-b border-slate-300 text-slate-800 font-black uppercase tracking-wider text-[10px]">
                      <th
                        onClick={() => handleSort('cpOrigine')}
                        className="py-3 px-3 cursor-pointer hover:bg-amber-200/70 bg-amber-100/80 text-amber-950"
                      >
                        <div className="flex items-center gap-1">
                          <span>CP Origine</span>
                          <ArrowUpDown className="w-3 h-3 text-amber-700" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('cpRegarni')}
                        className="py-3 px-2.5 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>CP Regarnis</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('codeBR')}
                        className="py-3 px-2.5 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>Code BR</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('codeFicheOrigine')}
                        className="py-3 px-2.5 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>Fiche Origine</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('dranef')}
                        className="py-3 px-3 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>DRANEF</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('dpanef')}
                        className="py-3 px-2.5 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>DPANEF</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('nomPerimetre')}
                        className="py-3 px-3 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>Périmètre</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('essence')}
                        className="py-3 px-3 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>Essence</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('fournisseur')}
                        className="py-3 px-2.5 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>Fournisseur</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('pepiniere')}
                        className="py-3 px-2.5 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>Pépinière</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('supConcernee')}
                        className="py-3 px-2.5 text-right cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center justify-end gap-1">
                          <span>Sup. (Ha)</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('tauxReussite')}
                        className="py-3 px-2.5 text-right cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center justify-end gap-1">
                          <span>Réussite %</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('nombreDePlants')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-amber-200/60 bg-amber-50 text-amber-950 font-black"
                      >
                        <div className="flex items-center justify-end gap-1">
                          <span>Plants Regarnis</span>
                          <ArrowUpDown className="w-3 h-3 text-amber-700" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('etatFiche')}
                        className="py-3 px-3 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>État Fiche</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th
                        onClick={() => handleSort('dansPerequation')}
                        className="py-3 px-2.5 cursor-pointer hover:bg-slate-200/80"
                      >
                        <div className="flex items-center gap-1">
                          <span>Péréquation</span>
                          <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        </div>
                      </th>
                      <th className="py-3 px-2 text-center text-slate-500">Détail</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-200 bg-white">
                    {paginatedLines.length === 0 ? (
                      <tr>
                        <td colSpan={16} className="py-14 text-center text-slate-500">
                          <div className="max-w-md mx-auto space-y-2">
                            <AlertTriangle className="w-7 h-7 text-amber-600 mx-auto" />
                            <p className="font-bold text-slate-800">
                              Aucune ligne ne correspond aux filtres sélectionnés
                            </p>
                            <button
                              onClick={resetAllFilters}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                            >
                              Réinitialiser les filtres
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedLines.map((l) => (
                        <tr
                          key={l.id}
                          className={`hover:bg-amber-50/40 transition-colors ${
                            l.isCancelledDpDr ? 'bg-red-50/20' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono font-black text-amber-900 bg-amber-50/40">
                            {l.cpOrigine}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono font-bold text-slate-700">
                            {l.cpRegarni}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono font-semibold text-slate-900">
                            {l.codeBR}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-slate-600">
                            {l.codeFicheOrigine}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {l.dranef}
                          </td>
                          <td className="py-2.5 px-2.5 text-slate-700">{l.dpanef}</td>
                          <td
                            className="py-2.5 px-3 font-bold text-slate-900 max-w-[210px] truncate"
                            title={l.nomPerimetre}
                          >
                            {l.nomPerimetre}
                          </td>
                          <td className="py-2.5 px-3 italic font-semibold text-slate-800">
                            {l.essence}
                          </td>
                          <td className="py-2.5 px-2.5">
                            <span
                              className={`font-bold ${
                                l.fournisseur === 'Entreprise'
                                  ? 'text-amber-800'
                                  : 'text-emerald-800'
                              }`}
                            >
                              {l.fournisseurRaw}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 text-slate-700">{l.pepiniere}</td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-800">
                            {l.supConcernee ? l.supConcernee.toLocaleString('fr-FR') : '—'}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold">
                            {l.tauxReussite !== null ? (
                              <span
                                className={
                                  l.tauxReussite < 25
                                    ? 'text-red-700 font-bold'
                                    : l.tauxReussite >= 75
                                    ? 'text-emerald-700 font-bold'
                                    : 'text-slate-800'
                                }
                              >
                                {l.tauxReussite}%
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-black text-amber-950 bg-amber-50/30">
                            {l.hasDetailLine ? l.nombreDePlants.toLocaleString('fr-FR') : '0'}
                          </td>
                          <td className="py-2.5 px-3">
                            {renderEtatText(l.etatFiche, l.isCancelledDpDr)}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[10px]">
                            {l.dansPerequation ? (
                              <span className="text-slate-800 font-bold">
                                {l.dossierPerequation} · {l.qteAlloueePerequation.toLocaleString('fr-FR')}
                              </span>
                            ) : (
                              <span className="text-slate-400">Non</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <button
                              onClick={() => setSelectedRow(l)}
                              className="p-1 rounded text-slate-400 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                              title="Voir fiche complète"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>

                  <tfoot className="sticky bottom-0 z-20 bg-slate-900 text-white font-extrabold text-[11px] border-t-2 border-slate-700">
                    <tr>
                      <td className="py-3 px-3 uppercase tracking-wider" colSpan={10}>
                        TOTAL FILTRÉ ({dynamicKPIs.fichesCount.toLocaleString('fr-FR')} Fiches BR · {dynamicKPIs.lignesCount.toLocaleString('fr-FR')} Lignes)
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-200">
                        {dynamicKPIs.totalSup.toLocaleString('fr-FR')} Ha
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-emerald-300">
                        {dynamicKPIs.tauxReussiteMoy !== null ? `${dynamicKPIs.tauxReussiteMoy}%` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-black text-amber-300 bg-slate-800">
                        {dynamicKPIs.totalPlants.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-3 px-3 text-slate-300 font-normal" colSpan={3}>
                        Alloué Péréquation : {dynamicKPIs.totalAllouePereq.toLocaleString('fr-FR')} plants
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {pageSize !== -1 && totalPages > 1 && (
                <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500 font-medium font-mono tabular-nums">
                    Page {currentPage} / {totalPages} · {filteredLines.length.toLocaleString('fr-FR')} lignes filtrées
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 font-semibold disabled:opacity-40 flex items-center gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Précédent</span>
                    </button>
                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 font-semibold disabled:opacity-40 flex items-center gap-1"
                    >
                      <span>Suivant</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VUE 2 : MATRICE CP ORIGINE × CP REGARNIS */}
          {viewMode === 'cp_matrix' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <GitBranch className="w-4 h-4 text-amber-400" />
                  <span>Croisement CP de la Fiche d&apos;Origine × Campagne Regarnis 2ème Campagne</span>
                </div>
                <span className="text-xs text-slate-400">{cpCrossMatrix.length} combinaisons</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-4 bg-amber-100/70 text-amber-950">CP de la Fiche d&apos;Origine</th>
                      <th className="py-3 px-4">CP Campagne Regarnis</th>
                      <th className="py-3 px-3 text-right">Fiches BR</th>
                      <th className="py-3 px-3 text-right">Lignes Essences</th>
                      <th className="py-3 px-3 text-right">Superficie (Ha)</th>
                      <th className="py-3 px-3 text-right">Plants ANEF</th>
                      <th className="py-3 px-3 text-right">Plants Entreprise</th>
                      <th className="py-3 px-4 text-right bg-amber-50 text-amber-950 font-black">Total Plants</th>
                      <th className="py-3 px-3 text-right">Réussite Moy.</th>
                      <th className="py-3 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {cpCrossMatrix.map((m) => (
                      <tr key={`${m.cpOrigine}-${m.cpRegarni}`} className="hover:bg-amber-50/30">
                        <td className="py-2.5 px-4 font-mono font-black text-amber-950 bg-amber-50/30">
                          {m.cpOrigine}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-800">{m.cpRegarni}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                          {m.fichesCount.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {m.lignesCount.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {m.superficie.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800 font-semibold">
                          {m.plantsAnef.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-800 font-semibold">
                          {m.plantsEntreprise.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-black text-slate-900 bg-amber-50/20">
                          {m.plantsTotal.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                          {m.tauxReussiteMoy !== null ? `${m.tauxReussiteMoy}%` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => {
                              setSelectedCpOrigine(m.cpOrigine);
                              setSelectedCpRegarni(m.cpRegarni);
                              setViewMode('details');
                            }}
                            className="text-xs font-bold text-amber-800 hover:text-amber-950 px-2 py-1 rounded hover:bg-amber-50"
                          >
                            Filtrer →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VUE 3 : SYNTHÈSE PAR DRANEF */}
          {viewMode === 'dranef_summary' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <Building2 className="w-4 h-4 text-amber-400" />
                  <span>Synthèse Régionale Regarnis 2ème Campagne par DRANEF</span>
                </div>
                <span className="text-xs text-slate-400">{dranefBreakdown.length} DRANEFs</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-4">DRANEF</th>
                      <th className="py-3 px-3 text-right">Fiches BR</th>
                      <th className="py-3 px-3 text-right">Approuvées DR</th>
                      <th className="py-3 px-3 text-right">Annulées DP/DR</th>
                      <th className="py-3 px-3 text-right">Lignes</th>
                      <th className="py-3 px-3 text-right">Superficie (Ha)</th>
                      <th className="py-3 px-3 text-right">Plants ANEF</th>
                      <th className="py-3 px-3 text-right">Plants Entreprise</th>
                      <th className="py-3 px-4 text-right bg-amber-50 text-amber-950 font-black">Total Plants</th>
                      <th className="py-3 px-3 text-right">Réussite Moy.</th>
                      <th className="py-3 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {dranefBreakdown.map((d) => (
                      <tr key={d.dranef} className="hover:bg-amber-50/30">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{d.dranef}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                          {d.fichesCount.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-bold">
                          {d.approuveesCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700 font-bold">
                          {d.annuleesCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {d.lignesCount.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {d.superficie.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800 font-semibold">
                          {d.plantsAnef.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-800 font-semibold">
                          {d.plantsEntreprise.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-black text-slate-900 bg-amber-50/20">
                          {d.plantsTotal.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                          {d.tauxReussiteMoy !== null ? `${d.tauxReussiteMoy}%` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => {
                              setSelectedDranef(d.dranef);
                              setSelectedDpanef('all');
                              setViewMode('details');
                            }}
                            className="text-xs font-bold text-amber-800 hover:text-amber-950 px-2 py-1 rounded hover:bg-amber-50"
                          >
                            Voir lignes →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Detail Modal */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 font-mono">
                  <span className="font-bold text-amber-300">{selectedRow.codeBR}</span>
                  <span>·</span>
                  <span>Origine {selectedRow.codeFicheOrigine} ({selectedRow.cpOrigine})</span>
                  <span>·</span>
                  <span>Regarnis {selectedRow.cpRegarni}</span>
                </div>
                <h3 className="text-base font-extrabold text-white mt-0.5">
                  {selectedRow.nomPerimetre}
                </h3>
              </div>
              <button
                onClick={() => setSelectedRow(null)}
                className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs text-slate-800 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                    Fiche d&apos;Origine (Plantation Initiale)
                  </span>
                  <div className="flex justify-between">
                    <span className="text-slate-500">CP de la fiche d&apos;origine :</span>
                    <span className="font-mono font-black text-amber-900">{selectedRow.cpOrigine}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Code Fiche Action :</span>
                    <span className="font-mono font-bold">{selectedRow.codeFicheOrigine}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">N° Marché / Contrat :</span>
                    <span className="font-mono font-semibold">{selectedRow.numMarche}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Forêt / Nature :</span>
                    <span className="font-semibold">{selectedRow.foret} · {selectedRow.natureJuridique}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Projet :</span>
                    <span className="font-medium text-right">{selectedRow.projet}</span>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                    Fiche Regarnis 2ème Campagne
                  </span>
                  <div className="flex justify-between">
                    <span className="text-slate-500">CP Regarnis :</span>
                    <span className="font-mono font-bold">{selectedRow.cpRegarni}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Territorialité :</span>
                    <span className="font-bold">{selectedRow.dranef} / {selectedRow.dpanef}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Secteur / ZDF :</span>
                    <span className="font-medium">{selectedRow.secteur} · {selectedRow.zdf}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Taux Réussite / Mortalité :</span>
                    <span className="font-mono font-bold">
                      {selectedRow.tauxReussite !== null
                        ? `${selectedRow.tauxReussite}% réussite (${selectedRow.tauxMortalite}% mortalité)`
                        : 'Non renseigné'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">État Fiche :</span>
                    {renderEtatText(selectedRow.etatFiche, selectedRow.isCancelledDpDr)}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Essence</span>
                  <span className="font-bold italic text-slate-900">{selectedRow.essence}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Fournisseur</span>
                  <span className="font-bold text-slate-900">{selectedRow.fournisseurRaw}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Pépinière</span>
                  <span className="font-bold text-slate-900">{selectedRow.pepiniere}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Plants Regarnis</span>
                  <span className="font-mono font-black text-amber-900 text-sm">
                    {selectedRow.nombreDePlants.toLocaleString('fr-FR')}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-between text-[11px]">
                <span className="text-slate-600">
                  Intégration Péréquation Définitive :{' '}
                  <strong className="text-slate-900">
                    {selectedRow.dansPerequation
                      ? `Oui (${selectedRow.dossierPerequation} · Alloué : ${selectedRow.qteAlloueePerequation.toLocaleString('fr-FR')} plants)`
                      : 'Non intégrée en péréquation'}
                  </strong>
                </span>
                <span className="font-mono text-slate-500">Ref. dépense : {selectedRow.refDepense}</span>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedRow(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
