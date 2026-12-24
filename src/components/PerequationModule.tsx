import React, { useState, useEffect, useMemo } from 'react';
import {
  PerequationLigne,
  PerequationApiResponse,
  DranefPerequationStat,
  EssencePerequationStat,
  ConfrontationEssenceRow
} from '../types/perequation';
import {
  SUPPLY_MARKETS_2026,
  canonicalDranefName,
  normalizeEssenceKey
} from '../data/supplyMarkets2026';
import { PerequationDetailModal } from './PerequationDetailModal';
import * as XLSX from 'xlsx';
import {
  Scale,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Layers,
  MapPin,
  Building2,
  TreePine,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Percent,
  Hash,
  Table as TableIcon,
  Sparkles,
  ArrowUpDown,
  Compass,
  Navigation,
  GitCompare
} from 'lucide-react';

interface PerequationModuleProps {
  onBackToDashboard?: () => void;
  syncVersion?: number;
}

export const PerequationModule: React.FC<PerequationModuleProps> = ({ onBackToDashboard, syncVersion = 0 }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [data, setData] = useState<PerequationApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filters state: default to official active campaign 2026 to prevent duplicate campaign mixing
  const [selectedCampagne, setSelectedCampagne] = useState<string>('2026');
  const [selectedDranef, setSelectedDranef] = useState<string>('all');
  const [selectedDpanef, setSelectedDpanef] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStatut, setSelectedStatut] = useState<string>('all');
  const [selectedEssence, setSelectedEssence] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Primary view mode: default is 'details' (The 19-column national table)
  const [viewMode, setViewMode] = useState<'details' | 'matrix' | 'essences' | 'confrontation' | 'distances'>('details');
  const [confrontationFilter, setConfrontationFilter] = useState<'all' | 'deficit' | 'surplus' | 'unmatched'>('all');
  const [distanceFilter, setDistanceFilter] = useState<'all' | 'gt100' | 'suboptimal' | 'georef'>('all');

  // Pagination for detailed view
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(100);

  // Selected row for detail modal
  const [selectedLigne, setSelectedLigne] = useState<PerequationLigne | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);

  // Sorting
  const [sortField, setSortField] = useState<keyof PerequationLigne>('dranef');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Load initial data (requests live EspoCRM refresh when opening module or after global sync)
  const loadPerequations = async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const url = forceRefresh ? '/api/drrce/perequations?refresh=true' : '/api/drrce/perequations';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Impossible de charger les données de péréquation');
      const json: PerequationApiResponse = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Erreur réseau');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPerequations(true);
  }, [syncVersion]);

  // Trigger fresh live sync from EspoCRM
  const handleSyncFresh = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/drrce/perequations/sync', { method: 'POST' });
      if (!res.ok) throw new Error('Erreur de synchronisation EspoCRM');
      const json: PerequationApiResponse = await res.json();
      setData(json);
    } catch (err: any) {
      alert('Erreur lors de la synchronisation : ' + err.message);
    } finally {
      setSyncing(false);
    }
  };

  // Distinct lists for filter dropdowns
  const availableDranefs = useMemo(() => {
    if (!data?.lines) return [];
    const source = selectedCampagne === 'all'
      ? data.lines
      : data.lines.filter((l) => l.campagne === selectedCampagne);
    const set = new Set(source.map((l) => l.dranef).filter(Boolean));
    return Array.from(set).sort();
  }, [data, selectedCampagne]);

  const availableDpanefs = useMemo(() => {
    if (!data?.lines) return [];
    let source = selectedCampagne === 'all'
      ? data.lines
      : data.lines.filter((l) => l.campagne === selectedCampagne);
    if (selectedDranef !== 'all') {
      source = source.filter((l) => l.dranef === selectedDranef);
    }
    const set = new Set(source.map((l) => l.dpanef).filter((d) => d && d !== '-'));
    return Array.from(set).sort();
  }, [data, selectedCampagne, selectedDranef]);

  const availableEssences = useMemo(() => {
    if (!data?.lines) return [];
    const source = selectedCampagne === 'all'
      ? data.lines
      : data.lines.filter((l) => l.campagne === selectedCampagne);
    const set = new Set(source.map((l) => l.essence).filter(Boolean));
    return Array.from(set).sort();
  }, [data, selectedCampagne]);

  const availableCampagnes = useMemo(() => {
    if (!data?.lines) return [];
    const set = new Set(data.lines.map((l) => l.campagne).filter(Boolean));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [data]);

  // Count by Type for quick chips (respecting selectedCampagne)
  const typeCounts = useMemo(() => {
    if (!data?.lines) return { all: 0, nouvelle: 0, regarni2: 0, ajourne: 0, regarni: 0 };
    const source = selectedCampagne === 'all'
      ? data.lines
      : data.lines.filter((l) => l.campagne === selectedCampagne);
    const counts = { all: source.length, nouvelle: 0, regarni2: 0, ajourne: 0, regarni: 0 };
    source.forEach((l) => {
      const t = (l.type || '').toLowerCase();
      if (t.includes('ajourn')) {
        counts.ajourne++;
      } else if (t.includes('deuxi') || t.includes('2')) {
        counts.regarni2++;
      } else if (t.includes('nouvelle')) {
        counts.nouvelle++;
      } else if (t.includes('regarni')) {
        counts.regarni++;
      }
    });
    return counts;
  }, [data, selectedCampagne]);

  // Filtered lines
  const filteredLines = useMemo(() => {
    if (!data?.lines) return [];
    return data.lines.filter((l) => {
      if (selectedCampagne !== 'all' && l.campagne !== selectedCampagne) return false;
      if (selectedDranef !== 'all' && l.dranef !== selectedDranef) return false;
      if (selectedDpanef !== 'all' && l.dpanef !== selectedDpanef) return false;
      if (selectedStatut !== 'all' && l.etat !== selectedStatut) return false;
      if (selectedEssence !== 'all' && l.essence !== selectedEssence) return false;

      // Strict exclusion of any contractor-supplied lines ("à la charge de l'entreprise")
      if ((l.fournisseur || 'ANEF').toLowerCase().includes('entreprise')) return false;

      // Filter by Type
      if (selectedType !== 'all') {
        const t = (l.type || '').toLowerCase();
        if (selectedType === 'nouvelle' && !t.includes('nouvelle plantation') && t.includes('ajourn')) return false;
        if (selectedType === 'nouvelle' && !t.includes('nouvelle') && !t.includes('ajourn')) return false;
        if (selectedType === 'nouvelle_pure' && (t.includes('ajourn') || !t.includes('nouvelle'))) return false;
        if (selectedType === 'regarni2' && !t.includes('deuxi') && !t.includes('2')) return false;
        if (selectedType === 'ajourne' && !t.includes('ajourn')) return false;
        if (selectedType === 'regarni' && (t !== 'regarni' && !t.includes('regarni simple'))) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          l.nomPerimetre.toLowerCase().includes(q) ||
          l.numMarche.toLowerCase().includes(q) ||
          l.codeAction.toLowerCase().includes(q) ||
          l.dossierCode.toLowerCase().includes(q) ||
          l.dpanef.toLowerCase().includes(q) ||
          l.dranef.toLowerCase().includes(q) ||
          (l.identifiantStock && l.identifiantStock.toLowerCase().includes(q)) ||
          (l.pepinierePrevue && l.pepinierePrevue.toLowerCase().includes(q)) ||
          ((l.pepiniereEnlevement || l.pepiniereApprovisionnement || '').toLowerCase().includes(q)) ||
          l.essence.toLowerCase().includes(q) ||
          l.type.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [data, selectedCampagne, selectedDranef, selectedDpanef, selectedType, selectedStatut, selectedEssence, searchQuery]);

  // Sorted lines
  const sortedLines = useMemo(() => {
    return [...filteredLines].sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];

      if (aVal === null || aVal === undefined) aVal = sortField === 'distanceKm' || sortField === 'nearestDistanceKm' ? -1 : '';
      if (bVal === null || bVal === undefined) bVal = sortField === 'distanceKm' || sortField === 'nearestDistanceKm' ? -1 : '';

      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredLines, sortField, sortDirection]);

  // Reset pagination when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCampagne, selectedDranef, selectedDpanef, selectedType, selectedStatut, selectedEssence, searchQuery]);

  // Paginated lines for detailed view
  const paginatedLines = useMemo(() => {
    if (pageSize === -1) return sortedLines;
    const start = (currentPage - 1) * pageSize;
    return sortedLines.slice(start, start + pageSize);
  }, [sortedLines, currentPage, pageSize]);

  const totalPages = pageSize === -1 ? 1 : Math.max(1, Math.ceil(sortedLines.length / pageSize));

  // Dynamic KPI calculations based on filtered lines
  const dynamicKPIs = useMemo(() => {
    const totalLines = filteredLines.length;
    const totalBesoins = filteredLines.reduce((s, l) => s + (l.besoinInitial || l.qteBesoinReel || 0), 0);
    const totalAlloue = filteredLines.reduce((s, l) => s + (l.qteAllouee || 0), 0);
    const totalEnlevee = filteredLines.reduce((s, l) => s + (l.qteEnlevee || 0), 0);
    const totalRecuperee = filteredLines.reduce((s, l) => s + (l.qteRecuperee || 0), 0);
    const totalManquant = filteredLines.reduce((s, l) => s + (l.qteManquante || 0), 0);
    const totalSuperficie = filteredLines.reduce((s, l) => s + (l.supConcernee || 0), 0);
    const tauxGlobal = totalBesoins > 0 ? (totalAlloue / totalBesoins) * 100 : 0;

    const countSatisfait = filteredLines.filter((l) => l.etat === 'Satisfait').length;
    const countPartiel = filteredLines.filter((l) => l.etat === 'Partiellement satisfait').length;
    const countInsatisfait = filteredLines.filter((l) => l.etat === 'Insatisfait').length;

    return {
      totalLines,
      totalBesoins,
      totalAlloue,
      totalEnlevee,
      totalRecuperee,
      totalManquant,
      totalSuperficie,
      tauxGlobal,
      countSatisfait,
      countPartiel,
      countInsatisfait,
    };
  }, [filteredLines]);

  // Aggregated DRANEF Matrix dynamically following filters
  const dranefMatrix = useMemo(() => {
    const map: Record<string, DranefPerequationStat> = {};
    filteredLines.forEach((l) => {
      if (!map[l.dranef]) {
        map[l.dranef] = {
          dranef: l.dranef,
          codeDossier: l.dossierCode,
          campagne: l.campagne,
          lignesCount: 0,
          besoinInitial: 0,
          besoinReel: 0,
          alloue: 0,
          manquant: 0,
          superficie: 0,
          tauxSatisfaction: 0,
          statut: 'Insatisfait',
        };
      }
      map[l.dranef].lignesCount++;
      map[l.dranef].besoinInitial += (l.besoinInitial || l.qteBesoinInitial || 0);
      map[l.dranef].besoinReel += (l.besoinInitial || l.qteBesoinReel || 0);
      map[l.dranef].alloue += (l.qteAllouee || 0);
      map[l.dranef].manquant += (l.qteManquante || 0);
      map[l.dranef].superficie += (l.supConcernee || 0);
    });

    const list = Object.values(map);
    list.forEach((d) => {
      d.tauxSatisfaction = d.besoinReel > 0 ? Math.round((d.alloue / d.besoinReel) * 1000) / 10 : 0;
      d.statut = d.tauxSatisfaction >= 100 ? 'Satisfait' : d.tauxSatisfaction > 0 ? 'Partiellement satisfait' : 'Insatisfait';
    });

    return list.sort((a, b) => b.besoinReel - a.besoinReel);
  }, [filteredLines]);

  // Aggregated Essence Matrix dynamically following filters
  const essenceMatrix = useMemo(() => {
    const map: Record<string, EssencePerequationStat> = {};
    filteredLines.forEach((l) => {
      if (!map[l.essence]) {
        map[l.essence] = {
          essence: l.essence,
          lignesCount: 0,
          besoinTotal: 0,
          alloueTotal: 0,
          manquantTotal: 0,
          tauxSatisfaction: 0,
        };
      }
      map[l.essence].lignesCount++;
      map[l.essence].besoinTotal += (l.besoinInitial || l.qteBesoinReel || 0);
      map[l.essence].alloueTotal += (l.qteAllouee || 0);
      map[l.essence].manquantTotal += (l.qteManquante || 0);
    });

    const list = Object.values(map);
    list.forEach((e) => {
      e.tauxSatisfaction = e.besoinTotal > 0 ? Math.round((e.alloueTotal / e.besoinTotal) * 1000) / 10 : 0;
    });

    return list.sort((a, b) => b.besoinTotal - a.besoinTotal);
  }, [filteredLines]);

  // Confrontation: Besoins Péréquation (DRANEF × Essence) vs Stocks Notifiés par Marché de Fourniture
  const confrontationData = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        dranef: string;
        essence: string;
        besoinTotal: number;
        qteAllouee: number;
        qteNotifiee: number;
        lignesCount: number;
        marchesSet: Set<string>;
        titulairesSet: Set<string>;
        pepinieresSet: Set<string>;
      }
    >();

    // 1. Aggregate needs from filtered péréquation lines
    filteredLines.forEach((l) => {
      const cDranef = canonicalDranefName(l.dranef);
      const eKey = normalizeEssenceKey(l.essence);
      if (!cDranef || !eKey) return;
      const key = `${cDranef}|||${eKey}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          dranef: cDranef,
          essence: l.essence,
          besoinTotal: 0,
          qteAllouee: 0,
          qteNotifiee: 0,
          lignesCount: 0,
          marchesSet: new Set<string>(),
          titulairesSet: new Set<string>(),
          pepinieresSet: new Set<string>(),
        });
      }
      const entry = map.get(key)!;
      entry.lignesCount++;
      entry.besoinTotal += l.besoinInitial || l.qteBesoinReel || 0;
      entry.qteAllouee += l.qteAllouee || 0;
    });

    // 2. Aggregate notified stock from 2026 Supply Markets (matching DRANEF/Essence/Search filters)
    if (selectedCampagne !== '2025') {
      SUPPLY_MARKETS_2026.forEach((s) => {
        const cDranef = canonicalDranefName(s.dranef);
        const eKey = normalizeEssenceKey(s.essence);

        if (selectedDranef !== 'all' && canonicalDranefName(selectedDranef) !== cDranef) return;
        if (selectedEssence !== 'all' && normalizeEssenceKey(selectedEssence) !== eKey) return;

        const key = `${cDranef}|||${eKey}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            dranef: cDranef,
            essence: s.essence,
            besoinTotal: 0,
            qteAllouee: 0,
            qteNotifiee: 0,
            lignesCount: 0,
            marchesSet: new Set<string>(),
            titulairesSet: new Set<string>(),
            pepinieresSet: new Set<string>(),
          });
        }
        const entry = map.get(key)!;
        entry.qteNotifiee += s.qteNotifiee || 0;
        entry.marchesSet.add(s.marche);
        entry.titulairesSet.add(s.titulaire);
        entry.pepinieresSet.add(s.pepiniere);
      });
    }

    let rows: ConfrontationEssenceRow[] = Array.from(map.values()).map((entry) => {
      const solde = entry.qteNotifiee - entry.besoinTotal;
      const tauxCouverture =
        entry.besoinTotal > 0
          ? Math.round((entry.qteNotifiee / entry.besoinTotal) * 1000) / 10
          : entry.qteNotifiee > 0
          ? 100
          : 0;
      return {
        key: entry.key,
        dranef: entry.dranef,
        essence: entry.essence,
        besoinTotal: entry.besoinTotal,
        qteAllouee: entry.qteAllouee,
        qteNotifiee: entry.qteNotifiee,
        solde,
        tauxCouverture,
        marches: Array.from(entry.marchesSet),
        titulaires: Array.from(entry.titulairesSet),
        pepinieres: Array.from(entry.pepinieresSet),
        lignesCount: entry.lignesCount,
      };
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.dranef.toLowerCase().includes(q) ||
          r.essence.toLowerCase().includes(q) ||
          r.marches.some((m) => m.toLowerCase().includes(q)) ||
          r.titulaires.some((t) => t.toLowerCase().includes(q)) ||
          r.pepinieres.some((p) => p.toLowerCase().includes(q))
      );
    }

    // DRANEF level summary
    const dranefAggMap = new Map<
      string,
      {
        dranef: string;
        besoinTotal: number;
        qteNotifiee: number;
        solde: number;
        tauxCouverture: number;
        essencesCount: number;
        deficitEssences: number;
        surplusEssences: number;
        marches: Set<string>;
      }
    >();

    let totalBesoin = 0;
    let totalNotifie = 0;
    let deficitTotal = 0;
    let surplusTotal = 0;
    let countDeficit = 0;
    let countSurplus = 0;
    let countNoMarket = 0;

    rows.forEach((r) => {
      totalBesoin += r.besoinTotal;
      totalNotifie += r.qteNotifiee;
      if (r.solde < 0) {
        deficitTotal += Math.abs(r.solde);
        countDeficit++;
      } else if (r.solde > 0) {
        surplusTotal += r.solde;
        countSurplus++;
      }
      if (r.besoinTotal > 0 && r.qteNotifiee === 0) {
        countNoMarket++;
      }

      if (!dranefAggMap.has(r.dranef)) {
        dranefAggMap.set(r.dranef, {
          dranef: r.dranef,
          besoinTotal: 0,
          qteNotifiee: 0,
          solde: 0,
          tauxCouverture: 0,
          essencesCount: 0,
          deficitEssences: 0,
          surplusEssences: 0,
          marches: new Set<string>(),
        });
      }
      const dEntry = dranefAggMap.get(r.dranef)!;
      dEntry.besoinTotal += r.besoinTotal;
      dEntry.qteNotifiee += r.qteNotifiee;
      dEntry.solde += r.solde;
      dEntry.essencesCount++;
      if (r.solde < 0) dEntry.deficitEssences++;
      if (r.solde > 0) dEntry.surplusEssences++;
      r.marches.forEach((m) => dEntry.marches.add(m));
    });

    const dranefSummary = Array.from(dranefAggMap.values())
      .map((d) => ({
        ...d,
        tauxCouverture:
          d.besoinTotal > 0
            ? Math.round((d.qteNotifiee / d.besoinTotal) * 1000) / 10
            : d.qteNotifiee > 0
            ? 100
            : 0,
        marchesList: Array.from(d.marches),
      }))
      .sort((a, b) => a.solde - b.solde);

    const visibleRows = rows
      .filter((r) => {
        if (confrontationFilter === 'deficit') return r.solde < 0;
        if (confrontationFilter === 'surplus') return r.solde > 0;
        if (confrontationFilter === 'unmatched') return r.besoinTotal > 0 && r.qteNotifiee === 0;
        return true;
      })
      .sort((a, b) => a.solde - b.solde);

    return {
      allRows: rows,
      visibleRows,
      dranefSummary,
      totalBesoin,
      totalNotifie,
      soldeGlobal: totalNotifie - totalBesoin,
      tauxCouvertureGlobal:
        totalBesoin > 0 ? Math.round((totalNotifie / totalBesoin) * 1000) / 10 : 0,
      deficitTotal,
      surplusTotal,
      countDeficit,
      countSurplus,
      countNoMarket,
    };
  }, [filteredLines, selectedCampagne, selectedDranef, selectedEssence, searchQuery, confrontationFilter]);

  // SIG Distances (Polygon Centroids <-> Paramètres Pépinières)
  const distancesAnalysis = useMemo(() => {
    const withCentroid = filteredLines.filter((l) => l.centroidLat != null && l.centroidLng != null);
    const withDist = filteredLines.filter((l) => l.distanceKm != null);
    const avgDist =
      withDist.length > 0
        ? Math.round((withDist.reduce((s, l) => s + (l.distanceKm || 0), 0) / withDist.length) * 10) / 10
        : 0;
    const maxLine = withDist.reduce<PerequationLigne | null>(
      (best, l) => (!best || (l.distanceKm || 0) > (best.distanceKm || 0) ? l : best),
      null
    );
    const countGt100 = withDist.filter((l) => (l.distanceKm || 0) > 100).length;
    const optimizableLines = withDist.filter(
      (l) => l.nearestDistanceKm != null && (l.distanceKm || 0) - l.nearestDistanceKm >= 15
    );

    const rows = filteredLines
      .filter((l) => {
        if (distanceFilter === 'gt100') return l.distanceKm != null && l.distanceKm > 100;
        if (distanceFilter === 'suboptimal')
          return (
            l.distanceKm != null &&
            l.nearestDistanceKm != null &&
            l.distanceKm - l.nearestDistanceKm >= 15
          );
        if (distanceFilter === 'georef') return l.centroidLat != null && l.distanceKm != null;
        return true;
      })
      .sort((a, b) => (b.distanceKm ?? -1) - (a.distanceKm ?? -1));

    return {
      rows,
      totalCount: filteredLines.length,
      withCentroidCount: withCentroid.length,
      withDistCount: withDist.length,
      avgDist,
      maxDist: maxLine?.distanceKm || 0,
      maxDistPerimetre: maxLine?.nomPerimetre || '-',
      countGt100,
      optimizableCount: optimizableLines.length,
    };
  }, [filteredLines, distanceFilter]);

  // Toggle sort handler
  const handleSort = (field: keyof PerequationLigne) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Export to Excel (.xlsx) strictly adhering to the 19 columns in order
  const handleExportExcel = () => {
    if (!filteredLines.length) return;

    // Detailed lines sheet with exact 19 columns
    const detailData = filteredLines.map((l) => ({
      'DRANEF': l.dranef,
      'DPANEF': l.dpanef,
      'N° Marché': l.numMarche,
      'État marché': l.etatMarche,
      'Nom périmètre': l.nomPerimetre,
      'Code action': l.codeAction,
      'Superficie concer': l.supConcernee,
      'État avancement': l.etatAvancement,
      'Essence': l.essence,
      'Type': l.type,
      'Pépinière prévue': l.pepinierePrevue,
      'Pépinière d’enlèvement': l.pepiniereEnlevement || l.pepiniereApprovisionnement,
      'Fournisseur': l.fournisseur || 'ANEF',
      'Identifiant stock': l.identifiantStock,
      'Besoin initial': l.besoinInitial,
      'Qté allouée': l.qteAllouee,
      'Qté enlevée': l.qteEnlevee,
      'Qté récupérée': l.qteRecuperee,
      'Qté manquant': l.qteManquante,
      'État': l.etat,
    }));

    // Summary by DRANEF sheet
    const summaryData = dranefMatrix.map((d) => ({
      DRANEF: d.dranef,
      'Code Dossier': d.codeDossier,
      Campagne: d.campagne,
      'Nombre Périmètres': d.lignesCount,
      'Superficie (Ha)': d.superficie,
      'Besoin Initial Total': d.besoinInitial,
      'Plants Alloués Total': d.alloue,
      'Reliquat Manquant Total': d.manquant,
      'Taux Couverture (%)': d.tauxSatisfaction,
      Statut: d.statut,
    }));

    const wb = XLSX.utils.book_new();
    const wsDetail = XLSX.utils.json_to_sheet(detailData);
    const wsSummary = XLSX.utils.json_to_sheet(summaryData);

    XLSX.utils.book_append_sheet(wb, wsDetail, 'Péréquation Définitive (19 Col)');
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Synthèse DRANEF');

    const fileName = `ANEF_Perequation_Definitive_Nationale_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (!filteredLines.length) return;
    const header = [
      'DRANEF',
      'DPANEF',
      'N° Marché',
      'État marché',
      'Nom périmètre',
      'Code action',
      'Superficie concer',
      'État avancement',
      'Essence',
      'Type',
      'Pépinière prévue',
      'Pépinière d’enlèvement',
      'Fournisseur',
      'Identifiant stock',
      'Besoin initial',
      'Qté allouée',
      'Qté enlevée',
      'Qté récupérée',
      'Qté manquant',
      'État',
    ];

    const rows = filteredLines.map((l) => [
      `"${l.dranef}"`,
      `"${l.dpanef}"`,
      `"${l.numMarche}"`,
      `"${l.etatMarche}"`,
      `"${l.nomPerimetre.replace(/"/g, '""')}"`,
      `"${l.codeAction}"`,
      l.supConcernee,
      `"${l.etatAvancement}"`,
      `"${l.essence}"`,
      `"${l.type}"`,
      `"${l.pepinierePrevue}"`,
      `"${l.pepiniereEnlevement || l.pepiniereApprovisionnement}"`,
      `"${l.fournisseur || 'ANEF'}"`,
      `"${l.identifiantStock}"`,
      l.besoinInitial,
      l.qteAllouee,
      l.qteEnlevee,
      l.qteRecuperee,
      l.qteManquante,
      `"${l.etat}"`,
    ]);

    const csvContent =
      '\uFEFF' + [header.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `ANEF_Perequation_Definitive_19_Colonnes.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Confrontation Besoins vs Stocks Notifiés
  const handleExportConfrontationExcel = () => {
    if (!confrontationData.allRows.length) return;
    const detailSheet = confrontationData.allRows.map((r) => ({
      'DRANEF': r.dranef,
      'Essence': r.essence,
      'Nb Périmètres': r.lignesCount,
      'Besoin Péréquation (ANEF)': r.besoinTotal,
      'Qté Allouée Péréquation': r.qteAllouee,
      'Stock Notifié Marchés (2026)': r.qteNotifiee,
      'Solde (Notifié - Besoin)': r.solde,
      'Statut Bilan': r.solde >= 0 ? 'Excédent / Équilibré' : 'Déficit à arbitrer',
      'Taux Couverture Marchés (%)': r.tauxCouverture,
      'Marchés de Fourniture': r.marches.join(' | ') || 'Aucun marché',
      'Titulaires': r.titulaires.join(' | ') || '-',
      'Pépinières Marchés': r.pepinieres.join(' | ') || '-',
    }));

    const dranefSheet = confrontationData.dranefSummary.map((d) => ({
      'DRANEF': d.dranef,
      'Besoin Péréquation Total': d.besoinTotal,
      'Stock Notifié Marchés Total': d.qteNotifiee,
      'Solde Net DRANEF': d.solde,
      'Taux Couverture (%)': d.tauxCouverture,
      'Essences Déficitaires': d.deficitEssences,
      'Essences Excédentaires': d.surplusEssences,
      'Marchés Rattachés': d.marchesList.join(' | '),
    }));

    const marketsSheet = SUPPLY_MARKETS_2026.map((m) => ({
      'DRANEF': m.dranef,
      'Marché de Fourniture': m.marche,
      'Titulaire': m.titulaire,
      'Pépinière': m.pepiniere,
      'Essence': m.essence,
      'Programme Notifié': m.qteNotifiee,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailSheet), 'DRANEF x Essence');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dranefSheet), 'Synthèse DRANEF');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(marketsSheet), 'Marchés Fourniture 2026');
    XLSX.writeFile(wb, `ANEF_Confrontation_Besoins_Stocks_Marches_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Export Distances SIG Centroides <-> Pepinieres
  const handleExportDistancesExcel = () => {
    if (!distancesAnalysis.rows.length) return;
    const rows = distancesAnalysis.rows.map((l) => ({
      'DRANEF': l.dranef,
      'DPANEF': l.dpanef,
      'N° Marché': l.numMarche,
      'Périmètre': l.nomPerimetre,
      'Code Action': l.codeAction,
      'Essence': l.essence,
      'Type': l.type,
      'Besoin Plants': l.besoinInitial,
      'EPSG Source': l.epsgCode || '-',
      'Centroïde Lat (WGS84)': l.centroidLat ?? '',
      'Centroïde Lng (WGS84)': l.centroidLng ?? '',
      'Pépinière Affectée': l.pepiniereEnlevement || l.pepinierePrevue,
      'Pépinière Paramètres': l.pepiniereMatchedName || '-',
      'Pépinière Lat': l.pepiniereLat ?? '',
      'Pépinière Lng': l.pepiniereLng ?? '',
      'Distance Affectée (km)': l.distanceKm ?? '',
      'Pépinière Plus Proche': l.nearestPepiniere || '-',
      'DRANEF Plus Proche': l.nearestPepiniereDranef || '-',
      'Distance Optimale (km)': l.nearestDistanceKm ?? '',
      'Gain Distance Potentiel (km)':
        l.distanceKm != null && l.nearestDistanceKm != null
          ? Math.round((l.distanceKm - l.nearestDistanceKm) * 10) / 10
          : '',
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Distances SIG Périmètres');
    XLSX.writeFile(wb, `ANEF_SIG_Distances_Centroides_Pepinieres_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Breadcrumb & Action Banner */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300">
                ANEF · DIRECTION FORESTIÈRE
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-xs font-semibold text-slate-500">
                {data?.dossiers?.length || 17} Dossiers Officiels de Péréquation Consolidés
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <Scale className="w-6 h-6 text-rose-500 shrink-0" />
              <span>MODULE NATIONAL DE PÉRÉQUATION DÉFINITIVE</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onBackToDashboard && (
              <button
                onClick={onBackToDashboard}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors shadow-xs"
              >
                ← Retour au Suivi Réceptions / Distributions
              </button>
            )}

            <button
              onClick={handleSyncFresh}
              disabled={syncing}
              className="px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
              title="Rafraîchir depuis le serveur EspoCRM"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Synchronisation...' : 'Actualiser EspoCRM'}</span>
            </button>

            <button
              onClick={handleExportExcel}
              disabled={!filteredLines.length}
              className="px-3.5 py-2 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
              title="Télécharger le fichier Excel officiel avec les 19 colonnes"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-rose-600" />
              <span>Exporter Excel (19 col.)</span>
            </button>

            <button
              onClick={handleExportCSV}
              disabled={!filteredLines.length}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors shadow-xs disabled:opacity-50"
              title="Télécharger au format CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Quick Type Filter Chips: Nouvelles Plantations, Regarnis 2ème campagne, Marchés ajournés */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
            Type de Périmètre :
          </span>

          <button
            onClick={() => setSelectedType('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all border ${
              selectedType === 'all'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Tous les Types ({typeCounts.all.toLocaleString('fr-FR')})
          </button>

          <button
            onClick={() => setSelectedType('nouvelle_pure')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all border ${
              selectedType === 'nouvelle_pure'
                ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
            }`}
          >
            Nouvelles Plantations ({typeCounts.nouvelle.toLocaleString('fr-FR')})
          </button>

          <button
            onClick={() => setSelectedType('regarni2')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all border ${
              selectedType === 'regarni2'
                ? 'bg-purple-800 text-white border-purple-800 shadow-xs'
                : 'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100'
            }`}
          >
            Regarni 2ème Campagne ({typeCounts.regarni2.toLocaleString('fr-FR')})
          </button>

          <button
            onClick={() => setSelectedType('ajourne')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all border ${
              selectedType === 'ajourne'
                ? 'bg-amber-700 text-white border-amber-700 shadow-xs'
                : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
            }`}
          >
            Marchés Ajournés ({typeCounts.ajourne.toLocaleString('fr-FR')})
          </button>

          {typeCounts.regarni > 0 && (
            <button
              onClick={() => setSelectedType('regarni')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all border ${
                selectedType === 'regarni'
                  ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Regarni simple ({typeCounts.regarni.toLocaleString('fr-FR')})
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Cards dynamically reflecting current filters */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Card 1: Périmètres */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Lignes Périmètres</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono">
            {dynamicKPIs.totalLines.toLocaleString('fr-FR')}
          </div>
          <span className="text-[10px] text-slate-500 font-medium">
            Sur {data?.dossiers?.length || 17} dossiers régionaux
          </span>
        </div>

        {/* Card 2: Superficie */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Superficie Concer.</span>
            <MapPin className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono">
            {Math.round(dynamicKPIs.totalSuperficie).toLocaleString('fr-FR')} <span className="text-xs font-normal text-slate-500">Ha</span>
          </div>
          <span className="text-[10px] text-rose-600 font-medium">
            Superficie totale reboisée
          </span>
        </div>

        {/* Card 3: Besoin Initial */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Besoin Initial</span>
            <TreePine className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono">
            {dynamicKPIs.totalBesoins.toLocaleString('fr-FR')}
          </div>
          <span className="text-[10px] text-slate-500 font-medium">
            % regarni inclus
          </span>
        </div>

        {/* Card 4: Plants Alloués */}
        <div className="bg-rose-50/50 p-3.5 rounded-xl border border-rose-200 shadow-xs">
          <div className="flex items-center justify-between text-rose-700 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Qté Allouée</span>
            <CheckCircle2 className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-black text-rose-800 font-mono">
            {dynamicKPIs.totalAlloue.toLocaleString('fr-FR')}
          </div>
          <span className="text-[10px] text-rose-600 font-medium">
            Plants forestiers attribués
          </span>
        </div>

        {/* Card 5: Qté Enlevée */}
        <div className="bg-blue-50/20 p-3.5 rounded-xl border border-blue-200 shadow-xs">
          <div className="flex items-center justify-between text-blue-800 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Qté Enlevée</span>
            <Compass className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-xl font-black text-blue-900 font-mono">
            {dynamicKPIs.totalEnlevee.toLocaleString('fr-FR')}
          </div>
          <span className="text-[10px] text-blue-700 font-medium">
            Sortie effective pépinières
          </span>
        </div>

        {/* Card 6: Reliquat Manquant */}
        <div className="bg-red-50/30 p-3.5 rounded-xl border border-red-200 shadow-xs">
          <div className="flex items-center justify-between text-red-700 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Qté Manquante</span>
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <div className="text-xl font-black text-red-800 font-mono">
            {dynamicKPIs.totalManquant.toLocaleString('fr-FR')}
          </div>
          <span className="text-[10px] text-red-600 font-medium">
            Déficit après péréquation
          </span>
        </div>
      </div>

      {/* Control Bar: Multi-criteria Filters, View Mode & Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* View mode switcher */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode('details')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                viewMode === 'details'
                  ? 'bg-rose-50 text-rose-800 border border-rose-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5 text-rose-500" />
              <span>Tableau Officiel ({filteredLines.length.toLocaleString('fr-FR')})</span>
            </button>

            <button
              onClick={() => setViewMode('confrontation')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                viewMode === 'confrontation'
                  ? 'bg-rose-500 text-white border border-rose-500 shadow-xs'
                  : 'text-slate-700 hover:text-rose-700 hover:bg-rose-50/70'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Confrontation Stocks / Besoins ({confrontationData.visibleRows.length})</span>
            </button>

            <button
              onClick={() => setViewMode('distances')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                viewMode === 'distances'
                  ? 'bg-rose-500 text-white border border-rose-500 shadow-xs'
                  : 'text-slate-700 hover:text-rose-700 hover:bg-rose-50/70'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Distances SIG ({distancesAnalysis.withDistCount})</span>
            </button>

            <button
              onClick={() => setViewMode('matrix')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                viewMode === 'matrix'
                  ? 'bg-rose-50 text-rose-800 border border-rose-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Par DRANEF ({dranefMatrix.length})</span>
            </button>

            <button
              onClick={() => setViewMode('essences')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                viewMode === 'essences'
                  ? 'bg-rose-50 text-rose-800 border border-rose-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TreePine className="w-3.5 h-3.5" />
              <span>Par Essence ({essenceMatrix.length})</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher périmètre, N° marché, code action, essence, identifiant stock, pépinière..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium placeholder-slate-400 focus:bg-white focus:outline-hidden focus:border-rose-400 focus:ring-1 focus:ring-rose-400 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Dropdown Filters */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <Filter className="w-3 h-3 text-slate-400" />
            Filtres :
          </span>

          {/* DRANEF Filter */}
          <select
            value={selectedDranef}
            onChange={(e) => {
              setSelectedDranef(e.target.value);
              setSelectedDpanef('all');
            }}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-rose-400 max-w-xs"
          >
            <option value="all">DRANEF : Toutes ({availableDranefs.length} directions)</option>
            {availableDranefs.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* DPANEF Filter */}
          {availableDpanefs.length > 0 && (
            <select
              value={selectedDpanef}
              onChange={(e) => setSelectedDpanef(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-rose-400 max-w-xs"
            >
              <option value="all">DPANEF : Toutes ({availableDpanefs.length})</option>
              {availableDpanefs.map((dp) => (
                <option key={dp} value={dp}>
                  {dp}
                </option>
              ))}
            </select>
          )}

          {/* Campagne */}
          <select
            value={selectedCampagne}
            onChange={(e) => setSelectedCampagne(e.target.value)}
            className="px-2.5 py-1.5 bg-rose-50 border border-rose-300 font-bold text-rose-900 rounded-lg text-xs focus:bg-white focus:border-rose-400"
          >
            <option value="2026">Campagne 2026 (Officielle en cours)</option>
            <option value="2025">Campagne 2025 (Antérieure)</option>
            <option value="all">Toutes les campagnes</option>
          </select>

          {/* Statut */}
          <select
            value={selectedStatut}
            onChange={(e) => setSelectedStatut(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-rose-400"
          >
            <option value="all">État : Tous</option>
            <option value="Satisfait">Satisfait (100% alloué)</option>
            <option value="Partiellement satisfait">Partiellement satisfait (&gt; 0)</option>
            <option value="Insatisfait">Insatisfait (0 alloué)</option>
          </select>

          {/* Essence */}
          <select
            value={selectedEssence}
            onChange={(e) => setSelectedEssence(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:border-rose-400 max-w-xs"
          >
            <option value="all">Essence : Toutes ({availableEssences.length})</option>
            {availableEssences.map((es) => (
              <option key={es} value={es}>
                {es}
              </option>
            ))}
          </select>

          {/* Page size selector */}
          {viewMode === 'details' && (
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-[11px] text-slate-400 font-medium">Lignes / page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:bg-white focus:border-rose-400"
              >
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={250}>250</option>
                <option value={500}>500</option>
                <option value={-1}>Tout afficher</option>
              </select>
            </div>
          )}

          {(selectedCampagne !== 'all' ||
            selectedDranef !== 'all' ||
            selectedDpanef !== 'all' ||
            selectedType !== 'all' ||
            selectedStatut !== 'all' ||
            selectedEssence !== 'all' ||
            searchQuery) && (
            <button
              onClick={() => {
                setSelectedCampagne('all');
                setSelectedDranef('all');
                setSelectedDpanef('all');
                setSelectedType('all');
                setSelectedStatut('all');
                setSelectedEssence('all');
                setSearchQuery('');
              }}
              className="text-xs font-bold text-rose-700 hover:text-rose-800 underline decoration-rose-300 ml-2"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: THE EXACT 19-COLUMN OFFICIAL PÉRÉQUATION DÉFINITIVE TABLE */}
      {viewMode === 'details' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden space-y-0">
          <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <TableIcon className="w-4 h-4 text-rose-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-100">
                Péréquation Définitive Nationale · Registre Unifié des 19 Colonnes
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                {filteredLines.length.toLocaleString('fr-FR')} périmètres
              </span>
              <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-950/80 text-rose-200 border border-rose-500/50">
                <CheckCircle2 className="w-3 h-3 text-rose-300" />
                Fournisseur : ANEF uniquement · hors regarnis annulés DP/DR &amp; « à la charge de l'entreprise »
              </span>
            </div>
            {pageSize !== -1 && (
              <div className="text-xs text-slate-400 font-medium">
                Page {currentPage} sur {totalPages} (Lignes {((currentPage - 1) * pageSize + 1).toLocaleString('fr-FR')} à {Math.min(currentPage * pageSize, filteredLines.length).toLocaleString('fr-FR')})
              </div>
            )}
          </div>

          <div className="overflow-x-auto max-h-[720px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-[11px] whitespace-nowrap">
              <thead className="sticky top-0 z-20 bg-slate-100 shadow-xs">
                <tr className="border-b border-slate-300 text-slate-800 font-black uppercase tracking-wider text-[10px]">
                  {/* Column 1: DRANEF */}
                  <th 
                    onClick={() => handleSort('dranef')}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>DRANEF</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 2: DPANEF */}
                  <th 
                    onClick={() => handleSort('dpanef')}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>DPANEF</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 3: N° Marché */}
                  <th 
                    onClick={() => handleSort('numMarche')}
                    className="py-3 px-2 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>N° Marché</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 4: État marché */}
                  <th 
                    onClick={() => handleSort('etatMarche')}
                    className="py-3 px-2 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>État marché</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 5: Nom périmètre */}
                  <th 
                    onClick={() => handleSort('nomPerimetre')}
                    className="py-3 px-3 font-black text-slate-900 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Nom périmètre</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 6: Code action */}
                  <th 
                    onClick={() => handleSort('codeAction')}
                    className="py-3 px-2 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Code action</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 7: Superficie concer */}
                  <th 
                    onClick={() => handleSort('supConcernee')}
                    className="py-3 px-2 text-right cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Superficie concer</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 8: État avancement */}
                  <th 
                    onClick={() => handleSort('etatAvancement')}
                    className="py-3 px-2 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>État avancement</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 9: Essence */}
                  <th 
                    onClick={() => handleSort('essence')}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Essence</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 10: Type */}
                  <th 
                    onClick={() => handleSort('type')}
                    className="py-3 px-2 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Type</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 11: Pépinière prévue */}
                  <th 
                    onClick={() => handleSort('pepinierePrevue')}
                    className="py-3 px-2 cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Pépinière prévue</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 12: Pépinière d’enlèvement (Système officiel EspoCRM DRRCE) */}
                  <th 
                    onClick={() => handleSort('pepiniereEnlevement')}
                    className="py-3 px-2 cursor-pointer hover:bg-rose-200/60 transition-colors font-black text-rose-900 bg-rose-100/60"
                    title="Pépinière d'enlèvement (Système officiel EspoCRM DRRCE)"
                  >
                    <div className="flex items-center gap-1">
                      <span>Pépinière d’enlèvement</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 13: Identifiant stock */}
                  <th 
                    onClick={() => handleSort('identifiantStock')}
                    className="py-3 px-2 cursor-pointer hover:bg-slate-200/80 transition-colors font-mono"
                  >
                    <div className="flex items-center gap-1">
                      <span>Identifiant stock</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 14: Besoin initial */}
                  <th 
                    onClick={() => handleSort('besoinInitial')}
                    className="py-3 px-3 text-right cursor-pointer hover:bg-slate-200/80 transition-colors font-black text-slate-900 bg-slate-200/50"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Besoin initial</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 15: Qté allouée */}
                  <th 
                    onClick={() => handleSort('qteAllouee')}
                    className="py-3 px-3 text-right cursor-pointer hover:bg-rose-200/70 transition-colors font-black text-rose-900 bg-rose-100/70"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Qté allouée</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 16: Qté enlevée */}
                  <th 
                    onClick={() => handleSort('qteEnlevee')}
                    className="py-3 px-2 text-right cursor-pointer hover:bg-blue-200/80 transition-colors font-black text-blue-950 bg-blue-100/50"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Qté enlevée</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 17: Qté récupérée */}
                  <th 
                    onClick={() => handleSort('qteRecuperee')}
                    className="py-3 px-2 text-right cursor-pointer hover:bg-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Qté récupérée</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 18: Qté manquant */}
                  <th 
                    onClick={() => handleSort('qteManquante')}
                    className="py-3 px-3 text-right cursor-pointer hover:bg-rose-200/80 transition-colors font-black text-rose-950 bg-rose-100/60"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Qté manquant</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Column 19: État */}
                  <th 
                    onClick={() => handleSort('etat')}
                    className="py-3 px-2 text-center cursor-pointer hover:bg-slate-200/80 transition-colors font-black"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>État</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>

                  {/* Distance SIG (km) */}
                  <th
                    onClick={() => handleSort('distanceKm')}
                    className="py-3 px-2 text-right cursor-pointer hover:bg-rose-100/70 transition-colors font-bold text-rose-900 bg-rose-50/60"
                    title="Distance géodésique entre le centroïde du périmètre et la pépinière (Module Paramètres)"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Dist. (km)</span>
                      <ArrowUpDown className="w-3 h-3 text-rose-400" />
                    </div>
                  </th>

                  {/* Action Column */}
                  <th className="py-3 px-2 text-center text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 bg-white">
                {paginatedLines.length === 0 ? (
                  <tr>
                    <td colSpan={21} className="py-16 text-center text-slate-400">
                      <div className="max-w-md mx-auto space-y-2">
                        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
                        <p className="font-bold text-slate-700">Aucun périmètre trouvé</p>
                        <p className="text-xs text-slate-500">Veuillez ajuster ou réinitialiser les filtres pour voir les données de péréquation.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedLines.map((l, idx) => {
                    const isRegarni2 = (l.type || '').toLowerCase().includes('deuxi') || (l.type || '').toLowerCase().includes('2');
                    const isAjourne = (l.type || '').toLowerCase().includes('ajourn');

                    return (
                      <tr
                        key={l.id || `line-${idx}`}
                        className="hover:bg-rose-50/40 transition-colors"
                      >
                        {/* 1. DRANEF */}
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {l.dranef}
                        </td>

                        {/* 2. DPANEF */}
                        <td className="py-2.5 px-3 text-slate-700 font-medium">
                          {l.dpanef}
                        </td>

                        {/* 3. N° Marché */}
                        <td className="py-2.5 px-2 font-mono text-[10px] font-semibold text-slate-800">
                          {l.numMarche}
                        </td>

                        {/* 4. État marché */}
                        <td className="py-2.5 px-2 text-[10px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-medium ${
                              l.etatMarche.toLowerCase().includes('notifi') || l.etatMarche.toLowerCase().includes('définitif')
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {l.etatMarche}
                          </span>
                        </td>

                        {/* 5. Nom périmètre */}
                        <td className="py-2.5 px-3 font-extrabold text-slate-900 max-w-xs truncate" title={l.nomPerimetre}>
                          {l.nomPerimetre}
                        </td>

                        {/* 6. Code action */}
                        <td className="py-2.5 px-2 font-mono text-[10px] text-slate-600">
                          {l.codeAction}
                        </td>

                        {/* 7. Superficie concer */}
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-slate-800">
                          {l.supConcernee ? l.supConcernee.toLocaleString('fr-FR') : '-'}
                        </td>

                        {/* 8. État avancement */}
                        <td className="py-2.5 px-2 text-slate-600 text-[10px]">
                          {l.etatAvancement}
                        </td>

                        {/* 9. Essence */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-rose-900 italic">{l.essence}</span>
                            {(l.fournisseur || '').toLowerCase().includes('entreprise') && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0" title="Fournisseur: À la charge de l'entreprise (Exclu de la péréquation ANEF)">
                                Entreprise
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 10. Type */}
                        <td className="py-2.5 px-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              isAjourne
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : isRegarni2
                                ? 'bg-purple-100 text-purple-900 border border-purple-300'
                                : 'bg-blue-50 text-blue-900 border border-blue-200'
                            }`}
                          >
                            {l.type}
                          </span>
                        </td>

                        {/* 11. Pépinière prévue */}
                        <td className="py-2.5 px-2 text-slate-600">
                          {l.pepinierePrevue}
                        </td>

                        {/* 12. Pépinière d’enlèvement */}
                        <td className="py-2.5 px-2 font-bold text-rose-700 bg-rose-50/40">
                          {l.pepiniereEnlevement || l.pepiniereApprovisionnement}
                        </td>

                        {/* 13. Identifiant stock */}
                        <td className="py-2.5 px-2 font-mono text-[10px] text-slate-700 max-w-[180px] truncate" title={l.identifiantStock}>
                          {l.identifiantStock !== '-' ? (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200">
                              {l.identifiantStock}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>

                        {/* 14. Besoin initial */}
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                          {l.besoinInitial.toLocaleString('fr-FR')}
                        </td>

                        {/* 15. Qté allouée */}
                        <td className="py-2.5 px-3 text-right font-mono font-black text-rose-700 bg-rose-50/50">
                          {l.qteAllouee.toLocaleString('fr-FR')}
                        </td>

                        {/* 16. Qté enlevée */}
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-blue-900 bg-blue-50/30">
                          {l.qteEnlevee ? l.qteEnlevee.toLocaleString('fr-FR') : '0'}
                        </td>

                        {/* 17. Qté récupérée */}
                        <td className="py-2.5 px-2 text-right font-mono text-slate-700">
                          {l.qteRecuperee ? l.qteRecuperee.toLocaleString('fr-FR') : '0'}
                        </td>

                        {/* 18. Qté manquant */}
                        <td className="py-2.5 px-3 text-right font-mono font-black text-red-700 bg-red-50/40">
                          {l.qteManquante.toLocaleString('fr-FR')}
                        </td>

                        {/* 19. État */}
                        <td className="py-2.5 px-2 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                              l.etat === 'Satisfait'
                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                : l.etat === 'Partiellement satisfait'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {l.etat}
                          </span>
                        </td>

                        {/* Distance SIG km */}
                        <td
                          className="py-2.5 px-2 text-right font-mono font-bold bg-rose-50/30"
                          title={
                            l.centroidLat != null && l.nearestPepiniere
                              ? `Centroïde: ${l.centroidLat.toFixed(4)}, ${l.centroidLng?.toFixed(4)} (EPSG:${l.epsgCode || '?'}) · Plus proche: ${l.nearestPepiniere} (${l.nearestDistanceKm} km)`
                              : 'Distance SIG'
                          }
                        >
                          {l.distanceKm !== null && l.distanceKm !== undefined ? (
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black ${
                                l.distanceKm > 150
                                  ? 'bg-red-100 text-red-800 border border-red-300'
                                  : l.distanceKm > 80
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {l.distanceKm.toLocaleString('fr-FR')} km
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>

                        {/* Action: Detail Modal */}
                        <td className="py-2.5 px-2 text-center">
                          <button
                            onClick={() => {
                              setSelectedLigne(l);
                              setIsDetailModalOpen(true);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Voir fiche complète & distance SIG"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Table Footer with Exact Totals matching all columns */}
              <tfoot className="sticky bottom-0 z-20 bg-slate-900 text-white font-extrabold text-[11px] shadow-lg border-t-2 border-slate-700">
                <tr>
                  <td className="py-3 px-3 uppercase tracking-wider" colSpan={6}>
                    TOTAL NATIONAL PÉRÉQUATION DÉFINITIVE ({filteredLines.length.toLocaleString('fr-FR')} Périmètres)
                  </td>
                  {/* Total Superficie */}
                  <td className="py-3 px-2 text-right font-mono text-rose-300">
                    {Math.round(dynamicKPIs.totalSuperficie).toLocaleString('fr-FR')}
                  </td>
                  <td className="py-3 px-2" colSpan={6}>
                    —
                  </td>
                  {/* Total Besoin initial */}
                  <td className="py-3 px-3 text-right font-mono font-black text-amber-300 bg-slate-800">
                    {dynamicKPIs.totalBesoins.toLocaleString('fr-FR')}
                  </td>
                  {/* Total Qté allouée */}
                  <td className="py-3 px-3 text-right font-mono font-black text-rose-300 bg-slate-800">
                    {dynamicKPIs.totalAlloue.toLocaleString('fr-FR')}
                  </td>
                  {/* Total Qté enlevée */}
                  <td className="py-3 px-2 text-right font-mono font-black text-blue-300 bg-slate-800">
                    {dynamicKPIs.totalEnlevee.toLocaleString('fr-FR')}
                  </td>
                  {/* Total Qté récupérée */}
                  <td className="py-3 px-2 text-right font-mono text-slate-300">
                    {dynamicKPIs.totalRecuperee.toLocaleString('fr-FR')}
                  </td>
                  {/* Total Qté manquante */}
                  <td className="py-3 px-3 text-right font-mono font-black text-red-300 bg-slate-800">
                    {dynamicKPIs.totalManquant.toLocaleString('fr-FR')}
                  </td>
                  {/* Global Taux */}
                  <td className="py-3 px-2 text-center font-mono font-black text-rose-300">
                    {dynamicKPIs.tauxGlobal.toFixed(1)}%
                  </td>
                  {/* Avg Distance */}
                  <td className="py-3 px-2 text-right font-mono font-bold text-rose-200">
                    ~{distancesAnalysis.avgDist} km
                  </td>
                  <td className="py-3 px-2"></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Pagination Controls */}
          {pageSize !== -1 && totalPages > 1 && (
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-slate-500 font-medium">
                Affichage de {paginatedLines.length} lignes sur un total de {filteredLines.length.toLocaleString('fr-FR')} périmètres filtrés
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1 shadow-xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Précédent</span>
                </button>

                <div className="flex items-center gap-1">
                  {(() => {
                    const startPage = Math.max(1, currentPage - 2);
                    const endPage = Math.min(totalPages, currentPage + 2);
                    const count = Math.max(0, endPage - startPage + 1);
                    return Array.from({ length: count }, (_, i) => {
                      const pageNum = startPage + i;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                            currentPage === pageNum
                              ? 'bg-rose-500 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    });
                  })()}
                </div>

                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1 shadow-xs"
                >
                  <span>Suivant</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: SYNTHÈSE CONSOLIDÉE PAR DIRECTION RÉGIONALE (DRANEF) */}
      {viewMode === 'matrix' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-rose-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-100">
                Synthèse Consolidée par Direction Régionale (DRANEF)
              </span>
            </div>
            <span className="text-xs text-slate-400 font-medium">
              {dranefMatrix.length} Régions actives
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-extrabold text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4">Direction Régionale (DRANEF)</th>
                  <th className="py-3 px-4">Code Dossier</th>
                  <th className="py-3 px-4">Campagne</th>
                  <th className="py-3 px-3 text-right">Périmètres</th>
                  <th className="py-3 px-3 text-right">Superficie (Ha)</th>
                  <th className="py-3 px-3 text-right font-black text-slate-900 bg-slate-200/40">
                    Besoin Initial
                  </th>
                  <th className="py-3 px-3 text-right font-black text-rose-900 bg-rose-100/60">
                    Plants Alloués
                  </th>
                  <th className="py-3 px-3 text-right font-black text-red-900 bg-red-50">
                    Reliquat Manquant
                  </th>
                  <th className="py-3 px-3 text-center">Taux Couverture</th>
                  <th className="py-3 px-3 text-center">Statut Dossier</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dranefMatrix.map((item) => (
                  <tr
                    key={item.dranef + item.campagne}
                    className="hover:bg-rose-50/30 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-bold text-slate-900">
                      {item.dranef}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-800">
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px]">
                        {item.codeDossier}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-600">
                      {item.campagne}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 font-bold">
                      {item.lignesCount.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      {Math.round(item.superficie).toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 bg-slate-50/50">
                      {item.besoinReel.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-rose-700 bg-rose-50/40">
                      {item.alloue.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-red-700 bg-red-50/20">
                      {item.manquant.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-black">
                      <span
                        className={`${
                          item.tauxSatisfaction > 0
                            ? 'text-rose-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.tauxSatisfaction}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          item.alloue >= item.besoinReel && item.besoinReel > 0
                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                            : item.alloue > 0
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-slate-100 text-slate-600 border border-slate-300'
                        }`}
                      >
                        {item.alloue > 0 ? 'Partiel / Alloué' : 'En arbitrage'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => {
                          setSelectedDranef(item.dranef);
                          setViewMode('details');
                        }}
                        className="text-xs font-bold text-rose-700 hover:text-rose-900 px-2 py-1 rounded hover:bg-rose-50 transition-colors"
                      >
                        Voir périmètres →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-extrabold text-xs border-t-2 border-slate-800">
                  <td className="py-3 px-4 uppercase tracking-wider" colSpan={3}>
                    Total National Péréquation
                  </td>
                  <td className="py-3 px-3 text-right font-mono">
                    {dynamicKPIs.totalLines.toLocaleString('fr-FR')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono">
                    {Math.round(dynamicKPIs.totalSuperficie).toLocaleString('fr-FR')} Ha
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-black text-amber-300 bg-slate-800/80">
                    {dynamicKPIs.totalBesoins.toLocaleString('fr-FR')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-black text-rose-300 bg-slate-800/80">
                    {dynamicKPIs.totalAlloue.toLocaleString('fr-FR')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-black text-red-300 bg-slate-800/80">
                    {dynamicKPIs.totalManquant.toLocaleString('fr-FR')}
                  </td>
                  <td className="py-3 px-3 text-center font-mono font-black text-rose-300">
                    {dynamicKPIs.tauxGlobal.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3 text-center text-slate-300 text-[10px]" colSpan={2}>
                    Consolidation officielle ANEF
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: BILAN PAR ESSENCE FORESTIÈRE */}
      {viewMode === 'essences' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2">
              <TreePine className="w-4 h-4 text-rose-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-100">
                Ventilation Nationale par Essence Forestière
              </span>
            </div>
            <span className="text-xs text-slate-400 font-medium">
              {essenceMatrix.length} Essences cataloguées
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-extrabold text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4">Essence Forestière</th>
                  <th className="py-3 px-3 text-right">Périmètres</th>
                  <th className="py-3 px-3 text-right font-black text-slate-900 bg-slate-200/40">
                    Besoin Total
                  </th>
                  <th className="py-3 px-3 text-right font-black text-rose-900 bg-rose-100/60">
                    Plants Alloués
                  </th>
                  <th className="py-3 px-3 text-right font-black text-red-900 bg-red-50">
                    Reliquat Manquant
                  </th>
                  <th className="py-3 px-3 text-center">Taux Couverture</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {essenceMatrix.map((item) => (
                  <tr key={item.essence} className="hover:bg-rose-50/30 transition-colors">
                    <td className="py-2.5 px-4 font-bold text-slate-900 italic">
                      {item.essence}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      {item.lignesCount.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 bg-slate-50/50">
                      {item.besoinTotal.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-rose-700 bg-rose-50/40">
                      {item.alloueTotal.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-red-700 bg-red-50/20">
                      {item.manquantTotal.toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-black">
                      <span
                        className={`${
                          item.tauxSatisfaction > 0
                            ? 'text-rose-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.tauxSatisfaction}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => {
                          setSelectedEssence(item.essence);
                          setViewMode('details');
                        }}
                        className="text-xs font-bold text-rose-700 hover:text-rose-900 px-2 py-1 rounded hover:bg-rose-50 transition-colors"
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

      {/* VIEW 4: CONFRONTATION BESOINS PÉRÉQUATION vs STOCKS NOTIFIÉS PAR MARCHÉ DE FOURNITURE */}
      {viewMode === 'confrontation' && (
        <div className="space-y-4">
          {/* KPIs Confrontation */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Besoin Péréquation (DRANEF×Ess.)
              </span>
              <div className="text-xl font-black text-slate-900 font-mono">
                {confrontationData.totalBesoin.toLocaleString('fr-FR')}
              </div>
              <span className="text-[10px] text-slate-500">
                Demande travaux ANEF ({selectedCampagne})
              </span>
            </div>

            <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 block mb-1">
                Stock Notifié Marchés (2026)
              </span>
              <div className="text-xl font-black text-rose-900 font-mono">
                {confrontationData.totalNotifie.toLocaleString('fr-FR')}
              </div>
              <span className="text-[10px] text-rose-700 font-medium">
                Programme notifié (24 marchés)
              </span>
            </div>

            <div
              className={`p-3.5 rounded-xl border shadow-xs ${
                confrontationData.soldeGlobal >= 0
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-red-50/70 border-red-200'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 block mb-1">
                Solde Net (Notifié − Besoin)
              </span>
              <div
                className={`text-xl font-black font-mono ${
                  confrontationData.soldeGlobal >= 0 ? 'text-emerald-800' : 'text-red-800'
                }`}
              >
                {confrontationData.soldeGlobal >= 0 ? '+' : ''}
                {confrontationData.soldeGlobal.toLocaleString('fr-FR')}
              </div>
              <span className="text-[10px] font-semibold text-slate-600">
                Couverture brute : {confrontationData.tauxCouvertureGlobal}%
              </span>
            </div>

            <div className="bg-red-50/40 p-3.5 rounded-xl border border-red-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 block mb-1">
                Déficits Cumulés (Couples)
              </span>
              <div className="text-xl font-black text-red-800 font-mono">
                -{confrontationData.deficitTotal.toLocaleString('fr-FR')}
              </div>
              <span className="text-[10px] text-red-700 font-medium">
                {confrontationData.countDeficit} couples déficitaires (dont {confrontationData.countNoMarket} sans marché)
              </span>
            </div>

            <div className="bg-emerald-50/40 p-3.5 rounded-xl border border-emerald-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                Excédents Mobilisables
              </span>
              <div className="text-xl font-black text-emerald-800 font-mono">
                +{confrontationData.surplusTotal.toLocaleString('fr-FR')}
              </div>
              <span className="text-[10px] text-emerald-700 font-medium">
                {confrontationData.countSurplus} couples excédentaires (péréquables)
              </span>
            </div>
          </div>

          {/* Synthèse Rapide par DRANEF */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Balance Régionale Comparée : Besoins Péréquation vs Stocks Notifiés Marchés
                </span>
              </div>
              <button
                onClick={handleExportConfrontationExcel}
                className="px-3 py-1 rounded-md bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Exporter Confrontation (.xlsx)</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold text-[10px] uppercase tracking-wider">
                    <th className="py-2.5 px-4">DRANEF</th>
                    <th className="py-2.5 px-3 text-right">Besoin Péréquation</th>
                    <th className="py-2.5 px-3 text-right bg-rose-50/70 text-rose-900">Stock Notifié Marchés</th>
                    <th className="py-2.5 px-3 text-right">Solde Régional</th>
                    <th className="py-2.5 px-3 text-center">Couverture</th>
                    <th className="py-2.5 px-3 text-center">Essences Déficit / Excédent</th>
                    <th className="py-2.5 px-4">Marchés Notifiés</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {confrontationData.dranefSummary.map((d) => (
                    <tr
                      key={d.dranef}
                      onClick={() => setSelectedDranef(selectedDranef === d.dranef ? 'all' : d.dranef)}
                      className="hover:bg-rose-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2 px-4 font-bold text-slate-900">{d.dranef}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        {d.besoinTotal.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-black text-rose-800 bg-rose-50/40">
                        {d.qteNotifiee.toLocaleString('fr-FR')}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono font-black ${
                          d.solde >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {d.solde >= 0 ? '+' : ''}
                        {d.solde.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-slate-800">
                        {d.tauxCouverture}%
                      </td>
                      <td className="py-2 px-3 text-center text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 font-bold mr-1">
                          -{d.deficitEssences}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                          +{d.surplusEssences}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-[10px] font-mono text-slate-600 max-w-xs truncate" title={d.marchesList.join(', ')}>
                        {d.marchesList.join(', ') || 'Aucun marché notifié'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tableau Détaillé DRANEF × Essence */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-rose-500" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Face-à-Face Détaillé par DRANEF × Essence ({confrontationData.visibleRows.length} couples)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `Tous (${confrontationData.allRows.length})` },
                  { id: 'deficit', label: `Déficitaires (${confrontationData.countDeficit})` },
                  { id: 'surplus', label: `Excédentaires (${confrontationData.countSurplus})` },
                  { id: 'unmatched', label: `Sans Marché (${confrontationData.countNoMarket})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setConfrontationFilter(f.id as any)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
                      confrontationFilter === f.id
                        ? 'bg-rose-500 text-white border-rose-500'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-rose-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 shadow-xs">
                  <tr className="border-b border-slate-300 text-slate-700 font-extrabold text-[10px] uppercase tracking-wider">
                    <th className="py-3 px-4">DRANEF</th>
                    <th className="py-3 px-3">Essence Forestière</th>
                    <th className="py-3 px-2 text-right">Périmètres</th>
                    <th className="py-3 px-3 text-right bg-slate-200/50 text-slate-900">Besoin Péréquation</th>
                    <th className="py-3 px-3 text-right bg-rose-100/60 text-rose-900">Stock Notifié Marché</th>
                    <th className="py-3 px-3 text-right">Solde (Notifié − Besoin)</th>
                    <th className="py-3 px-3 text-center">Couverture</th>
                    <th className="py-3 px-3">Marché(s) de Fourniture</th>
                    <th className="py-3 px-3">Titulaire(s)</th>
                    <th className="py-3 px-3">Pépinière(s)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {confrontationData.visibleRows.map((row) => {
                    const isDeficit = row.solde < 0;
                    const isZeroNotified = row.besoinTotal > 0 && row.qteNotifiee === 0;
                    return (
                      <tr key={row.key} className="hover:bg-rose-50/30 transition-colors">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{row.dranef}</td>
                        <td className="py-2.5 px-3 font-bold italic text-rose-900">{row.essence}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-600">
                          {row.lignesCount > 0 ? row.lignesCount : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/60">
                          {row.besoinTotal.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-rose-800 bg-rose-50/40">
                          {row.qteNotifiee.toLocaleString('fr-FR')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-black ${
                            isDeficit ? 'text-red-700 bg-red-50/40' : 'text-emerald-700 bg-emerald-50/30'
                          }`}
                        >
                          {row.solde > 0 ? '+' : ''}
                          {row.solde.toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {isZeroNotified ? (
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 border border-red-200 text-[10px] font-bold">
                              Non notifié
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                row.tauxCouverture >= 100
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : 'bg-amber-100 text-amber-900 border border-amber-200'
                              }`}
                            >
                              {row.tauxCouverture}%
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[10px] text-slate-700">
                          {row.marches.join(', ') || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-700">
                          {row.titulaires.join(', ') || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] font-semibold text-slate-800">
                          {row.pepinieres.join(', ') || <span className="text-slate-400">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 5: DISTANCES SIG (CENTROÏDES POLYGONES ↔ PÉPINIÈRES PARAMÈTRES) */}
      {viewMode === 'distances' && (
        <div className="space-y-4">
          {/* KPIs Distances SIG */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Couverture Centroïdes SIG
              </span>
              <div className="text-xl font-black text-slate-900 font-mono">
                {distancesAnalysis.withCentroidCount} / {distancesAnalysis.totalCount}
              </div>
              <span className="text-[10px] text-slate-500">
                {distancesAnalysis.withDistCount} distances calculées
              </span>
            </div>

            <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 block mb-1">
                Distance Moyenne
              </span>
              <div className="text-xl font-black text-rose-900 font-mono">
                {distancesAnalysis.avgDist.toLocaleString('fr-FR')} km
              </div>
              <span className="text-[10px] text-rose-700 font-medium">
                Centroïde ↔ Pépinière affectée
              </span>
            </div>

            <div className="bg-red-50/40 p-3.5 rounded-xl border border-red-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 block mb-1">
                Distance Maximale
              </span>
              <div className="text-xl font-black text-red-800 font-mono">
                {distancesAnalysis.maxDist.toLocaleString('fr-FR')} km
              </div>
              <span className="text-[10px] text-red-700 truncate block" title={distancesAnalysis.maxDistPerimetre}>
                {distancesAnalysis.maxDistPerimetre}
              </span>
            </div>

            <div className="bg-amber-50/50 p-3.5 rounded-xl border border-amber-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block mb-1">
                Éloignement &gt; 100 km
              </span>
              <div className="text-xl font-black text-amber-900 font-mono">
                {distancesAnalysis.countGt100}
              </div>
              <span className="text-[10px] text-amber-700">
                Périmètres à fort coût logistique
              </span>
            </div>

            <div className="bg-emerald-50/40 p-3.5 rounded-xl border border-emerald-200 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                Optimisables (&ge; 15 km gain)
              </span>
              <div className="text-xl font-black text-emerald-800 font-mono">
                {distancesAnalysis.optimizableCount}
              </div>
              <span className="text-[10px] text-emerald-700">
                Pépinière Paramètres plus proche
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Calcul Géospatial : Centroïdes Fiches d&apos;Action ↔ Pépinières Paramètres EspoCRM ({distancesAnalysis.rows.length})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: 'Tous' },
                  { id: 'georef', label: 'Avec Distance SIG' },
                  { id: 'gt100', label: '> 100 km' },
                  { id: 'suboptimal', label: 'Optimisables (≥ 15 km)' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setDistanceFilter(f.id as any)}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                      distanceFilter === f.id
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <button
                  onClick={handleExportDistancesExcel}
                  className="px-3 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-900 text-[11px] font-bold flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-rose-600" />
                  <span>Exporter Distances (.xlsx)</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[650px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 shadow-xs">
                  <tr className="border-b border-slate-300 text-slate-700 font-extrabold text-[10px] uppercase tracking-wider">
                    <th className="py-3 px-3">DRANEF / DPANEF</th>
                    <th className="py-3 px-3">Périmètre &amp; Code Action</th>
                    <th className="py-3 px-3">Essence</th>
                    <th className="py-3 px-3">Centroïde Polygone (WGS84 / EPSG)</th>
                    <th className="py-3 px-3">Pépinière Affectée (Coords)</th>
                    <th className="py-3 px-3 text-right bg-rose-100/60 text-rose-900">Distance Affectée</th>
                    <th className="py-3 px-3">Pépinière la Plus Proche</th>
                    <th className="py-3 px-3 text-right">Distance Optimale</th>
                    <th className="py-3 px-3 text-right">Écart Gain</th>
                    <th className="py-3 px-2 text-center">Détail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {distancesAnalysis.rows.map((l) => {
                    const gain =
                      l.distanceKm != null && l.nearestDistanceKm != null
                        ? Math.round((l.distanceKm - l.nearestDistanceKm) * 10) / 10
                        : null;
                    return (
                      <tr key={l.id} className="hover:bg-rose-50/30 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{l.dranef}</div>
                          <div className="text-[10px] text-slate-500">{l.dpanef}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900 max-w-xs truncate" title={l.nomPerimetre}>
                            {l.nomPerimetre}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {l.codeAction} · {l.besoinInitial.toLocaleString('fr-FR')} pl.
                          </div>
                        </td>
                        <td className="py-2.5 px-3 italic font-semibold text-rose-900">{l.essence}</td>
                        <td className="py-2.5 px-3 font-mono text-[10px] text-slate-700">
                          {l.centroidLat != null && l.centroidLng != null ? (
                            <div>
                              <span className="font-bold text-slate-900">
                                {l.centroidLat.toFixed(4)}°, {l.centroidLng.toFixed(4)}°
                              </span>
                              <span className="block text-[9px] text-slate-500">EPSG:{l.epsgCode || '?'}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">Sans géométrie</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-rose-800">
                            {l.pepiniereEnlevement || l.pepinierePrevue}
                          </div>
                          {l.pepiniereLat != null && l.pepiniereLng != null ? (
                            <span className="font-mono text-[10px] text-slate-500">
                              {l.pepiniereMatchedName}: {l.pepiniereLat.toFixed(4)}°, {l.pepiniereLng.toFixed(4)}°
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">Coords Paramètres manquantes</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black bg-rose-50/40">
                          {l.distanceKm != null ? (
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] ${
                                l.distanceKm > 150
                                  ? 'bg-red-100 text-red-800 border border-red-300'
                                  : l.distanceKm > 100
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : 'bg-rose-100 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {l.distanceKm.toLocaleString('fr-FR')} km
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {l.nearestPepiniere ? (
                            <div>
                              <span className="font-bold text-slate-900">{l.nearestPepiniere}</span>
                              <span className="block text-[10px] text-slate-500">{l.nearestPepiniereDranef}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                          {l.nearestDistanceKm != null ? `${l.nearestDistanceKm.toLocaleString('fr-FR')} km` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[11px]">
                          {gain !== null && gain >= 15 ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                              -{gain.toLocaleString('fr-FR')} km
                            </span>
                          ) : (
                            <span className="text-slate-400">Optimale</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            onClick={() => {
                              setSelectedLigne(l);
                              setIsDetailModalOpen(true);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Voir fiche SIG"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail */}
      <PerequationDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        ligne={selectedLigne}
      />
    </div>
  );
};
