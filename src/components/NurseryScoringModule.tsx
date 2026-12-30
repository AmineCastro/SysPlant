import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Award,
  RefreshCw,
  FileSpreadsheet,
  Search,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  X,
  RotateCcw,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import {
  NurseryScoringApiResponse,
  NurseryScoringRow,
  ScoringLevel,
  SequentialPairCheck,
} from '../types/nurseryScoring';
import { MultiSelectFilter, MultiSelectOption } from './MultiSelectFilter';

interface NurseryScoringModuleProps {
  syncVersion?: number;
}

type ViewMode = 'by_dranef' | 'ranking' | 'sequential';
type SeqStatus = 'missing_prev_pj' | 'late_prev_pj' | 'ok';

const LEVEL_OPTIONS: MultiSelectOption[] = [
  { value: 'exemplaire', label: 'Exemplaire (≥ 85)' },
  { value: 'satisfaisant', label: 'Satisfaisant (70–84)' },
  { value: 'a_ameliorer', label: 'À améliorer (50–69)' },
  { value: 'critique', label: 'Critique (< 50)' },
];

function fmt(n: number | null | undefined): string {
  return (Number(n) || 0).toLocaleString('fr-FR');
}

function fmtDateTime(raw: string | null | undefined): string {
  if (!raw) return '—';
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 16);
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function levelMeta(level: ScoringLevel): {
  label: string;
  textClass: string;
  barClass: string;
  scoreClass: string;
} {
  if (level === 'exemplaire') {
    return {
      label: 'Exemplaire',
      textClass: 'text-emerald-700',
      barClass: 'bg-emerald-600',
      scoreClass: 'text-emerald-800',
    };
  }
  if (level === 'satisfaisant') {
    return {
      label: 'Satisfaisant',
      textClass: 'text-teal-700',
      barClass: 'bg-teal-600',
      scoreClass: 'text-teal-800',
    };
  }
  if (level === 'a_ameliorer') {
    return {
      label: 'À améliorer',
      textClass: 'text-amber-700',
      barClass: 'bg-amber-500',
      scoreClass: 'text-amber-800',
    };
  }
  return {
    label: 'Critique',
    textClass: 'text-rose-700',
    barClass: 'bg-rose-600',
    scoreClass: 'text-rose-700',
  };
}

export const NurseryScoringModule: React.FC<NurseryScoringModuleProps> = ({ syncVersion = 0 }) => {
  const [data, setData] = useState<NurseryScoringApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('by_dranef');
  const [selectedDranefs, setSelectedDranefs] = useState<string[]>([]);
  const [selectedResps, setSelectedResps] = useState<string[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [onlyAnomalies, setOnlyAnomalies] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [selectedSeqStatuses, setSelectedSeqStatuses] = useState<SeqStatus[]>([]);
  const [rankingSort, setRankingSort] = useState<'asc' | 'desc'>('desc');

  const [expandedDranefs, setExpandedDranefs] = useState<Record<string, boolean>>({});
  const [selectedPep, setSelectedPep] = useState<NurseryScoringRow | null>(null);

  const loadData = async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        forceRefresh ? '/api/drrce/nursery-scoring/sync' : '/api/drrce/nursery-scoring',
        forceRefresh ? { method: 'POST' } : undefined
      );
      if (!res.ok) throw new Error('Impossible de charger le scoring des responsables de pépinière.');
      const json: NurseryScoringApiResponse = await res.json();
      setData(json);
      // Expand all DRANEFs by default on initial load (small focused list)
      setExpandedDranefs((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const next: Record<string, boolean> = {};
        for (const d of json.dranefs || []) next[d.dranef] = true;
        return next;
      });
    } catch (err: any) {
      setError(err?.message || 'Erreur lors du chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, [syncVersion]);

  const dranefOptions = useMemo<MultiSelectOption[]>(
    () =>
      (data?.dranefs || [])
        .map((d) => d.dranef)
        .sort((a, b) => a.localeCompare(b, 'fr'))
        .map((dr) => ({ value: dr, label: dr })),
    [data]
  );

  const respOptions = useMemo<MultiSelectOption[]>(() => {
    const s = new Set<string>();
    for (const p of data?.pepinieres || []) {
      for (const r of p.responsables) s.add(r);
    }
    return Array.from(s)
      .sort((a, b) => a.localeCompare(b, 'fr'))
      .map((r) => ({ value: r, label: r }));
  }, [data]);

  const filteredPepinieres = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.pepinieres || []).filter((p) => {
      if (selectedDranefs.length > 0 && !selectedDranefs.includes(p.dranef)) return false;
      if (selectedResps.length > 0 && !p.responsables.some((r) => selectedResps.includes(r))) return false;
      if (selectedLevels.length > 0 && !selectedLevels.includes(p.level)) return false;
      if (
        onlyAnomalies &&
        p.bsWithoutPj === 0 &&
        p.seqViolationsTotal === 0 &&
        p.bsWithoutQteSortie === 0 &&
        p.bsWithoutQteRecue === 0
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.dranef} ${p.pepiniere} ${p.responsables.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, selectedDranefs, selectedResps, selectedLevels, onlyAnomalies, search]);

  const filteredDranefs = useMemo(() => {
    const map = new Map<string, NurseryScoringRow[]>();
    for (const p of filteredPepinieres) {
      const arr = map.get(p.dranef) || [];
      arr.push(p);
      map.set(p.dranef, arr);
    }
    return Array.from(map.entries())
      .map(([dranef, rows]) => {
        const bsTotal = rows.reduce((s, r) => s + r.bsTotal, 0);
        const bsWithPj = rows.reduce((s, r) => s + r.bsWithPj, 0);
        const seqPairsTotal = rows.reduce((s, r) => s + r.seqPairsTotal, 0);
        const seqPairsOk = rows.reduce((s, r) => s + r.seqPairsOk, 0);
        const seqViolationsMissingPj = rows.reduce((s, r) => s + r.seqViolationsMissingPj, 0);
        const seqViolationsLatePj = rows.reduce((s, r) => s + r.seqViolationsLatePj, 0);
        const bsWithQteSortie = rows.reduce((s, r) => s + r.bsWithQteSortie, 0);
        const bsWithQteRecue = rows.reduce((s, r) => s + r.bsWithQteRecue, 0);
        const scoreMoyen =
          bsTotal > 0 ? Math.round(rows.reduce((s, r) => s + r.scoreTotal * r.bsTotal, 0) / bsTotal) : 0;
        const level: ScoringLevel =
          scoreMoyen >= 85
            ? 'exemplaire'
            : scoreMoyen >= 70
            ? 'satisfaisant'
            : scoreMoyen >= 50
            ? 'a_ameliorer'
            : 'critique';
        return {
          dranef,
          nbPepinieres: rows.length,
          bsTotal,
          bsWithPj,
          bsWithoutPj: bsTotal - bsWithPj,
          tauxPj: bsTotal > 0 ? Math.round((bsWithPj / bsTotal) * 1000) / 10 : 0,
          seqPairsTotal,
          seqPairsOk,
          seqViolationsMissingPj,
          seqViolationsLatePj,
          seqViolationsTotal: seqViolationsMissingPj + seqViolationsLatePj,
          tauxSequentiel: seqPairsTotal > 0 ? Math.round((seqPairsOk / seqPairsTotal) * 1000) / 10 : null,
          bsWithQteSortie,
          bsWithQteRecue,
          tauxQteSortie: bsTotal > 0 ? Math.round((bsWithQteSortie / bsTotal) * 1000) / 10 : 0,
          tauxQteRecue: bsTotal > 0 ? Math.round((bsWithQteRecue / bsTotal) * 1000) / 10 : 0,
          scoreMoyen,
          level,
          pepinieres: [...rows].sort((a, b) => a.scoreTotal - b.scoreTotal || b.bsTotal - a.bsTotal),
        };
      })
      .sort((a, b) => a.scoreMoyen - b.scoreMoyen || b.bsTotal - a.bsTotal);
  }, [filteredPepinieres]);

  const sortedRanking = useMemo(() => {
    return [...filteredPepinieres].sort((a, b) => {
      if (rankingSort === 'desc') return b.scoreTotal - a.scoreTotal || b.bsTotal - a.bsTotal;
      return a.scoreTotal - b.scoreTotal || b.bsTotal - a.bsTotal;
    });
  }, [filteredPepinieres, rankingSort]);

  const filteredSequentialChecks = useMemo<SequentialPairCheck[]>(() => {
    const q = search.trim().toLowerCase();
    return (data?.sequentialChecks || []).filter((c) => {
      if (
        selectedDranefs.length > 0 &&
        !selectedDranefs.includes(c.currBsDranefOwner) &&
        !selectedDranefs.includes(c.prevBsDranefOwner)
      ) {
        return false;
      }
      if (
        selectedResps.length > 0 &&
        !selectedResps.includes(c.currBsResponsable) &&
        !selectedResps.includes(c.prevBsResponsable)
      ) {
        return false;
      }
      if (selectedSeqStatuses.length > 0 && !selectedSeqStatuses.includes(c.status as SeqStatus)) {
        return false;
      }
      if (q) {
        const hay = `${c.beCode} ${c.prevBsCode} ${c.currBsCode} ${c.prevBsPepiniere} ${c.currBsPepiniere} ${c.prevBsResponsable} ${c.currBsResponsable} ${c.currBsDranefOwner}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, selectedDranefs, selectedResps, selectedSeqStatuses, search]);

  const toggleSeqStatus = (status: SeqStatus) => {
    setSelectedSeqStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const hasFilters =
    selectedDranefs.length > 0 ||
    selectedResps.length > 0 ||
    selectedLevels.length > 0 ||
    selectedSeqStatuses.length > 0 ||
    onlyAnomalies ||
    search.trim() !== '';

  const resetFilters = () => {
    setSelectedDranefs([]);
    setSelectedResps([]);
    setSelectedLevels([]);
    setOnlyAnomalies(false);
    setSelectedSeqStatuses([]);
    setSearch('');
  };

  const toggleAllDranefs = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    for (const d of filteredDranefs) next[d.dranef] = expand;
    setExpandedDranefs(next);
  };

  const handleExportExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    const dranefSheet = filteredDranefs.map((d) => ({
      DRANEF: d.dranef,
      'Nb Pépinières': d.nbPepinieres,
      'Score Moyen (/100)': d.scoreMoyen,
      Niveau: levelMeta(d.level).label,
      'BS Total': d.bsTotal,
      'BS avec PJ signée': d.bsWithPj,
      'BS sans PJ': d.bsWithoutPj,
      'Taux PJ (%)': d.tauxPj,
      'Paires séquentielles': d.seqPairsTotal,
      'Séquences conformes': d.seqPairsOk,
      'Violations (PJ manquante)': d.seqViolationsMissingPj,
      'Violations (PJ tardive)': d.seqViolationsLatePj,
      'Taux séquentiel (%)': d.tauxSequentiel ?? 'N/A',
      'BS Qté sortie saisie': d.bsWithQteSortie,
      'Taux Qté sortie (%)': d.tauxQteSortie,
      'BS Qté reçue saisie': d.bsWithQteRecue,
      'Taux Qté reçue (%)': d.tauxQteRecue,
    }));

    const pepSheet = filteredPepinieres.map((p) => ({
      DRANEF: p.dranef,
      Pépinière: p.pepiniere,
      'Responsable(s)': p.responsables.join(' | '),
      'Score Total (/100)': p.scoreTotal,
      Niveau: levelMeta(p.level).label,
      'Score PJ (/45)': p.scorePj,
      'Score Séquentiel (/35)': p.scoreSeq ?? 'N/A',
      'Score Quantités (/20)': p.scoreQte,
      'BS Total': p.bsTotal,
      'BS avec PJ signée': p.bsWithPj,
      'BS sans PJ': p.bsWithoutPj,
      'Taux PJ (%)': p.tauxPj,
      'Paires séquentielles': p.seqPairsTotal,
      'Violations séquentielles': p.seqViolationsTotal,
      'Taux séquentiel (%)': p.tauxSequentiel ?? 'N/A',
      'BS Qté sortie > 0': p.bsWithQteSortie,
      'BS Qté reçue > 0': p.bsWithQteRecue,
      'Total Qté sortie': p.totalQteSortie,
      'Total Qté reçue': p.totalQteRecue,
    }));

    const seqSheet = (data.sequentialChecks || []).map((c) => ({
      'N° BE': c.beCode,
      'DRANEF Destinataire': c.dranefDestinataire,
      'BS Précédent': c.prevBsCode,
      'Pépinière Préc.': c.prevBsPepiniere,
      'Responsable Préc.': c.prevBsResponsable,
      'Date Création Préc.': c.prevBsCreatedAt,
      'PJ Signée Préc.': c.prevBsHasPj ? 'Oui' : 'Non',
      'Date Dépôt PJ Préc.': c.prevBsPjCreatedAt || '',
      'BS Suivant': c.currBsCode,
      'Pépinière Suiv.': c.currBsPepiniere,
      'DRANEF Pépinière Suiv.': c.currBsDranefOwner,
      'Responsable Suiv.': c.currBsResponsable,
      'Date Création Suiv.': c.currBsCreatedAt,
      Statut:
        c.status === 'ok'
          ? 'Conforme'
          : c.status === 'missing_prev_pj'
          ? 'Violation : PJ précédente manquante'
          : 'Violation : PJ déposée après 2e BS',
      'Écart (h)': c.delayHoursAfterCurrCreation ?? '',
      Diagnostic: c.diagnostic,
    }));

    const bsDetailSheet = filteredPepinieres.flatMap((p) =>
      p.bonsSortie.map((b) => ({
        'DRANEF Propriétaire': b.dranefOwner,
        Pépinière: b.pepiniere,
        Responsable: b.responsable,
        'Code BS': b.code,
        'N° BE': b.bonEnlevementCode,
        'Rang / BE': `${b.rankInBe}/${b.totalInBe}`,
        'DRANEF Destinataire': b.dranefDestinataire,
        'Date Création BS': b.createdAt,
        'PJ Signée': b.hasPieceJointe ? 'Oui' : 'Non',
        'Date Dépôt PJ': b.pieceJointeCreatedAt || '',
        'Qté Sortie': b.totalQteSortie,
        'Qté Reçue': b.totalQteRecue,
        'Statut Séquentiel':
          b.sequentialStatus === 'na_first'
            ? '1er BS du BE'
            : b.sequentialStatus === 'ok'
            ? 'Conforme'
            : b.sequentialStatus === 'missing_prev_pj'
            ? 'Violation (PJ préc. manquante)'
            : 'Violation (PJ préc. tardive)',
      }))
    );

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dranefSheet), 'Synthèse DRANEF');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pepSheet), 'Scoring Pépinières');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(seqSheet), 'Contrôles Séquentiels');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bsDetailSheet), 'Détail Bons de Sortie');
    XLSX.writeFile(wb, `Scoring_Responsables_Pepinieres_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (loading && !data) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <RefreshCw className="w-6 h-6 text-slate-400 animate-spin mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700">
          Calcul du scoring des responsables de pépinière et audit chronologique des Bons de Sortie...
        </p>
      </div>
    );
  }

  const summary = data?.summary;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-slate-800 shrink-0" />
            <h1 className="text-base font-extrabold text-slate-900 tracking-tight">
              Scoring &amp; Conformité des Responsables de Pépinière
            </h1>
          </div>
          <p className="text-xs text-slate-500">
            Barème /100 : <strong>45%</strong> PJ BS signée · <strong>35%</strong> Règle séquentielle (2ᵉ BS édité uniquement après dépôt PJ signée du précédent) · <strong>20%</strong> Quantités saisies (12% sortie + 8% reçue).
            Classement par <strong>DRANEF propriétaire de la pépinière</strong>.
            {data?.lastUpdated ? ` · Mis à jour le ${new Date(data.lastUpdated).toLocaleString('fr-FR')}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
            <span>Exporter Excel</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-xs text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 5-Card KPI Summary Strip */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-slate-900 rounded-xl border border-slate-900 p-3.5 text-white">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block mb-1">
              Score Moyen National
            </span>
            <div className="text-2xl font-black font-mono tabular-nums text-emerald-300">
              {summary.scoreMoyenGlobal}
              <span className="text-xs font-semibold text-slate-400 ml-1">/100</span>
            </div>
            <span className="text-[10px] text-slate-300">
              {summary.totalPepinieres} pépinières · {summary.totalDranefs} DRANEFs
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              PJ BS Signées Déposées
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900">
              {summary.tauxPjGlobal.toFixed(1)}%
            </div>
            <span className="text-[10px] text-slate-500 font-mono tabular-nums">
              {summary.bsWithPj}/{summary.totalBs} BS ({summary.bsWithoutPj} manquantes)
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Règle Séquentielle (2ᵉ BS)
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900">
              {summary.tauxSequentielGlobal !== null ? `${summary.tauxSequentielGlobal.toFixed(1)}%` : 'N/A'}
            </div>
            <span className="text-[10px] text-rose-700 font-semibold font-mono tabular-nums">
              {summary.seqViolationsTotal} violation{summary.seqViolationsTotal > 1 ? 's' : ''} / {summary.seqPairsTotal} paires
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Saisie des Quantités
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900">
              {summary.tauxQteSortieGlobal.toFixed(0)}%
              <span className="text-xs font-semibold text-slate-400 mx-1">/</span>
              <span className="text-base text-amber-700">{summary.tauxQteRecueGlobal.toFixed(0)}%</span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono tabular-nums">
              sortie ({summary.bsWithQteSortie}) · reçue ({summary.bsWithQteRecue})
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 block mb-1">
              Alertes Pépinières
            </span>
            <div className="text-xl font-black font-mono tabular-nums text-rose-700">
              {summary.nbCritiques}
              <span className="text-xs font-semibold text-slate-500 ml-1">critique{summary.nbCritiques > 1 ? 's' : ''}</span>
            </div>
            <span className="text-[10px] text-slate-500">
              {summary.nbAameliorer} à améliorer · {summary.nbExemplaires + summary.nbSatisfaisants} conformes
            </span>
          </div>
        </div>
      )}

      {/* Control Bar: Views & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('by_dranef')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'by_dranef'
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Par DRANEF &amp; Pépinière ({filteredDranefs.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('ranking')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'ranking'
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Classement Pépinières ({filteredPepinieres.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('sequential')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'sequential'
                  ? 'bg-rose-500 text-white border border-rose-500 shadow-xs'
                  : 'text-slate-700 hover:text-rose-700'
              }`}
            >
              Contrôles séquentiels 2ᵉ BS ({data?.summary.seqViolationsTotal || 0} violations)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'by_dranef' && (
              <>
                <button
                  type="button"
                  onClick={() => toggleAllDranefs(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
                >
                  Tout déplier
                </button>
                <button
                  type="button"
                  onClick={() => toggleAllDranefs(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
                >
                  Tout replier
                </button>
              </>
            )}
            {viewMode === 'ranking' && (
              <button
                type="button"
                onClick={() => setRankingSort((s) => (s === 'desc' ? 'asc' : 'desc'))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
              >
                Tri : {rankingSort === 'desc' ? 'Meilleur score' : 'Score le plus bas'}
              </button>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={onlyAnomalies}
                onChange={(e) => setOnlyAnomalies(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
              />
              <span>Anomalies uniquement</span>
            </label>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <MultiSelectFilter
            label="DRANEF propriétaire"
            options={dranefOptions}
            selected={selectedDranefs}
            onChange={setSelectedDranefs}
            allLabel="Toutes"
            searchPlaceholder="Rechercher une DRANEF..."
          />

          <MultiSelectFilter
            label="Responsable pépinière"
            options={respOptions}
            selected={selectedResps}
            onChange={setSelectedResps}
            allLabel="Tous"
            searchPlaceholder="Rechercher un responsable..."
          />

          <MultiSelectFilter
            label="Niveau de scoring"
            options={LEVEL_OPTIONS}
            selected={selectedLevels}
            onChange={setSelectedLevels}
            allLabel="Tous les niveaux"
          />

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Recherche
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pépinière, responsable, BS, BE..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-slate-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* VIEW 1: BY DRANEF & NURSERY */}
      {viewMode === 'by_dranef' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 border-b border-slate-300">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                  <th className="py-3 px-3 w-8"></th>
                  <th className="py-3 px-3 min-w-[230px]">DRANEF / Pépinière &amp; Responsable(s)</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">BS édités</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">PJ BS signées (45 pts)</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Règle 2ᵉ BS (35 pts)</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Qté sortie / reçue (20 pts)</th>
                  <th className="py-3 px-3 text-center min-w-[140px]">Score (/100)</th>
                  <th className="py-3 px-3 text-center">Niveau</th>
                  <th className="py-3 px-3 text-center">Détail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredDranefs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500">
                      Aucune pépinière ne correspond aux filtres sélectionnés.
                    </td>
                  </tr>
                ) : (
                  filteredDranefs.map((d) => {
                    const isOpen = Boolean(expandedDranefs[d.dranef]);
                    const dm = levelMeta(d.level);
                    return (
                      <React.Fragment key={d.dranef}>
                        <tr
                          onClick={() =>
                            setExpandedDranefs((prev) => ({ ...prev, [d.dranef]: !prev[d.dranef] }))
                          }
                          className="bg-slate-50 hover:bg-slate-100/80 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-3 text-slate-600">
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4 text-slate-900" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-extrabold text-slate-900">{d.dranef}</div>
                            <div className="text-[10px] text-slate-500">
                              {d.nbPepinieres} pépinière{d.nbPepinieres > 1 ? 's' : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 tabular-nums">
                            {d.bsTotal}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            <div className="font-bold text-slate-900">{d.tauxPj.toFixed(1)}%</div>
                            <div className="text-[10px] text-slate-500">
                              {d.bsWithPj}/{d.bsTotal} BS
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {d.tauxSequentiel !== null ? (
                              <>
                                <div className={`font-bold ${d.seqViolationsTotal > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                                  {d.tauxSequentiel.toFixed(1)}%
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {d.seqPairsOk}/{d.seqPairsTotal} · {d.seqViolationsTotal} viol.
                                </div>
                              </>
                            ) : (
                              <span className="text-slate-400">N/A (1 BS/BE)</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            <div className="font-bold text-slate-800">
                              {d.tauxQteSortie.toFixed(0)}% / {d.tauxQteRecue.toFixed(0)}%
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {d.bsWithQteSortie} sort. · {d.bsWithQteRecue} reç.
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div className={`h-full ${dm.barClass}`} style={{ width: `${d.scoreMoyen}%` }} />
                              </div>
                              <span className={`font-mono font-black tabular-nums w-9 text-right ${dm.scoreClass}`}>
                                {d.scoreMoyen}
                              </span>
                            </div>
                          </td>
                          <td className={`py-3 px-3 text-center text-[11px] font-bold ${dm.textClass}`}>
                            {dm.label}
                          </td>
                          <td className="py-3 px-3 text-center text-[10px] text-slate-400">—</td>
                        </tr>

                        {isOpen &&
                          d.pepinieres.map((p) => {
                            const pm = levelMeta(p.level);
                            return (
                              <tr key={p.key} className="hover:bg-rose-50/30 transition-colors">
                                <td className="py-2.5 px-3"></td>
                                <td className="py-2.5 pl-6 pr-3">
                                  <div className="font-bold text-slate-900">{p.pepiniere}</div>
                                  <div className="text-[10px] text-slate-500 truncate max-w-xs" title={p.responsables.join(', ')}>
                                    {p.responsables.join(' · ')}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-700">
                                  <div>{p.bsTotal}</div>
                                  <div className="text-[10px] text-slate-400">{p.beCount} BE</div>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  <div className={`font-bold ${p.tauxPj >= 85 ? 'text-emerald-700' : p.tauxPj >= 50 ? 'text-amber-700' : 'text-rose-700'}`}>
                                    {p.tauxPj.toFixed(1)}%
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {p.bsWithPj}/{p.bsTotal} ({p.scorePj.toFixed(1)}/45)
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  {p.tauxSequentiel !== null ? (
                                    <>
                                      <div className={`font-bold ${p.seqViolationsTotal > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                                        {p.tauxSequentiel.toFixed(1)}%
                                      </div>
                                      <div className="text-[10px] text-slate-500">
                                        {p.seqPairsOk}/{p.seqPairsTotal} ({p.scoreSeq?.toFixed(1)}/35)
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-slate-400 text-[11px]">N/A</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  <div className="font-semibold text-slate-800">
                                    {p.tauxQteSortie.toFixed(0)}% / {p.tauxQteRecue.toFixed(0)}%
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {p.scoreQte.toFixed(1)}/20
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-2">
                                    <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                      <div className={`h-full ${pm.barClass}`} style={{ width: `${p.scoreTotal}%` }} />
                                    </div>
                                    <span className={`font-mono font-black tabular-nums w-9 text-right ${pm.scoreClass}`}>
                                      {p.scoreTotal}
                                    </span>
                                  </div>
                                </td>
                                <td className={`py-2.5 px-3 text-center text-[11px] font-bold ${pm.textClass}`}>
                                  {pm.label}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedPep(p)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Audit</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: FLAT RANKING */}
      {viewMode === 'ranking' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 border-b border-slate-300">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                  <th className="py-3 px-3 text-center w-12">#</th>
                  <th className="py-3 px-3">Pépinière &amp; DRANEF</th>
                  <th className="py-3 px-3">Responsable(s)</th>
                  <th className="py-3 px-3 text-center">BS</th>
                  <th className="py-3 px-3 text-right">PJ signée</th>
                  <th className="py-3 px-3 text-right">Règle 2ᵉ BS</th>
                  <th className="py-3 px-3 text-right">Qté sortie / reçue</th>
                  <th className="py-3 px-3 text-center min-w-[150px]">Score (/100)</th>
                  <th className="py-3 px-3 text-center">Niveau</th>
                  <th className="py-3 px-3 text-center">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sortedRanking.map((p, idx) => {
                  const pm = levelMeta(p.level);
                  return (
                    <tr key={p.key} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{p.pepiniere}</div>
                        <div className="text-[10px] text-slate-500">{p.dranef}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-700 max-w-xs truncate" title={p.responsables.join(', ')}>
                        {p.responsables.join(' · ')}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums">{p.bsTotal}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        <span className="font-bold">{p.tauxPj.toFixed(1)}%</span>
                        <span className="text-[10px] text-slate-500 ml-1">({p.bsWithPj}/{p.bsTotal})</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {p.tauxSequentiel !== null ? (
                          <span className={p.seqViolationsTotal > 0 ? 'font-bold text-rose-700' : 'font-bold text-emerald-700'}>
                            {p.tauxSequentiel.toFixed(1)}% ({p.seqPairsOk}/{p.seqPairsTotal})
                          </span>
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {p.tauxQteSortie.toFixed(0)}% / {p.tauxQteRecue.toFixed(0)}%
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${pm.barClass}`} style={{ width: `${p.scoreTotal}%` }} />
                          </div>
                          <span className={`font-mono font-black tabular-nums w-9 text-right ${pm.scoreClass}`}>
                            {p.scoreTotal}
                          </span>
                        </div>
                      </td>
                      <td className={`py-2.5 px-3 text-center text-[11px] font-bold ${pm.textClass}`}>{pm.label}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedPep(p)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Voir</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: SEQUENTIAL CHECKS LOG */}
      {viewMode === 'sequential' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              Audit chronologique : 2ᵉ BS (et suivants) du même BE ({filteredSequentialChecks.length} paires)
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSeqStatuses([])}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                  selectedSeqStatuses.length === 0 ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Toutes
              </button>
              <button
                type="button"
                onClick={() => setSelectedSeqStatuses(['missing_prev_pj', 'late_prev_pj'])}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                  selectedSeqStatuses.length === 2 &&
                  selectedSeqStatuses.includes('missing_prev_pj') &&
                  selectedSeqStatuses.includes('late_prev_pj')
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Violations
              </button>
              {(
                [
                  { id: 'missing_prev_pj' as SeqStatus, label: 'PJ préc. manquante' },
                  { id: 'late_prev_pj' as SeqStatus, label: 'PJ déposée après' },
                  { id: 'ok' as SeqStatus, label: 'Conformes' },
                ]
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => toggleSeqStatus(btn.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                    selectedSeqStatuses.includes(btn.id)
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100 border-b border-slate-300 text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="py-2.5 px-3">BE Parent</th>
                  <th className="py-2.5 px-3">BS Précédent &amp; PJ signée</th>
                  <th className="py-2.5 px-3">BS Suivant édité</th>
                  <th className="py-2.5 px-3">Statut règle séquentielle</th>
                  <th className="py-2.5 px-3">Diagnostic chronologique</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredSequentialChecks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Aucune paire séquentielle ne correspond aux filtres sélectionnés.
                    </td>
                  </tr>
                ) : (
                  filteredSequentialChecks.map((c, idx) => (
                    <tr
                      key={`${c.prevBsId}-${c.currBsId}-${idx}`}
                      className={c.status === 'ok' ? 'hover:bg-slate-50' : 'bg-rose-50/40 hover:bg-rose-50/70'}
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-900">{c.beCode}</div>
                        <div className="text-[10px] text-slate-500">Dest. : {c.dranefDestinataire}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-800">{c.prevBsCode}</div>
                        <div className="text-[10px] text-slate-600">
                          {c.prevBsPepiniere} ({c.prevBsDranefOwner}) · {c.prevBsResponsable}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          Créé : {fmtDateTime(c.prevBsCreatedAt)}
                        </div>
                        <div className={`text-[10px] font-semibold ${c.prevBsHasPj ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {c.prevBsHasPj
                            ? `PJ déposée : ${fmtDateTime(c.prevBsPjCreatedAt)}`
                            : 'Aucune PJ signée déposée'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1 font-mono font-bold text-slate-900">
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span>{c.currBsCode}</span>
                        </div>
                        <div className="text-[10px] text-slate-600">
                          {c.currBsPepiniere} ({c.currBsDranefOwner}) · {c.currBsResponsable}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          Édité : {fmtDateTime(c.currBsCreatedAt)}
                        </div>
                        {c.isCrossNursery && (
                          <div className="text-[10px] font-semibold text-amber-700">
                            Changement de pépinière sur le même BE
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {c.status === 'ok' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Conforme</span>
                          </span>
                        ) : c.status === 'missing_prev_pj' ? (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-bold text-[11px]">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>PJ préc. manquante</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-bold text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>PJ déposée après 2ᵉ BS</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-700 max-w-sm">
                        {c.diagnostic}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DETAIL AUDIT MODAL FOR A NURSERY */}
      {selectedPep && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSelectedPep(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 max-w-5xl w-full max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                  Audit pépinière · {selectedPep.dranef}
                </div>
                <h3 className="text-base font-extrabold">
                  {selectedPep.pepiniere}
                  <span className="ml-2 text-xs font-normal text-slate-300">
                    ({selectedPep.responsables.join(' · ')})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPep(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border-b border-slate-200 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Score Global</span>
                <span className={`text-2xl font-black font-mono tabular-nums ${levelMeta(selectedPep.level).scoreClass}`}>
                  {selectedPep.scoreTotal}
                  <span className="text-xs font-semibold text-slate-400">/100</span>
                </span>
                <span className={`block text-[10px] font-bold ${levelMeta(selectedPep.level).textClass}`}>
                  {levelMeta(selectedPep.level).label}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">PJ BS signées</span>
                <span className="text-base font-black font-mono tabular-nums text-slate-900">
                  {selectedPep.scorePj.toFixed(1)}/45
                </span>
                <span className="block text-[10px] text-slate-500">
                  {selectedPep.bsWithPj}/{selectedPep.bsTotal} BS ({selectedPep.tauxPj.toFixed(1)}%)
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Règle séquentielle</span>
                <span className="text-base font-black font-mono tabular-nums text-slate-900">
                  {selectedPep.scoreSeq !== null ? `${selectedPep.scoreSeq.toFixed(1)}/35` : 'N/A'}
                </span>
                <span className="block text-[10px] text-slate-500">
                  {selectedPep.seqPairsTotal > 0
                    ? `${selectedPep.seqPairsOk}/${selectedPep.seqPairsTotal} conformes (${selectedPep.seqViolationsTotal} viol.)`
                    : 'Un seul BS par BE'}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Quantités saisies</span>
                <span className="text-base font-black font-mono tabular-nums text-slate-900">
                  {selectedPep.scoreQte.toFixed(1)}/20
                </span>
                <span className="block text-[10px] text-slate-500">
                  Sortie: {selectedPep.bsWithQteSortie}/{selectedPep.bsTotal} · Reçue: {selectedPep.bsWithQteRecue}/{selectedPep.bsTotal}
                </span>
              </div>
            </div>

            {selectedPep.violations.length > 0 && (
              <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-xs text-rose-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Violations séquentielles détectées ({selectedPep.violations.length}) :</span>
                </div>
                {selectedPep.violations.map((v, i) => (
                  <div key={i} className="text-[11px] pl-5">
                    <strong>{v.beCode}</strong> — {v.diagnostic}
                  </div>
                ))}
              </div>
            )}

            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-100 border-b border-slate-300 text-[10px] uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="py-2.5 px-3">Code BS &amp; Rang</th>
                    <th className="py-2.5 px-3">BE &amp; Destination</th>
                    <th className="py-2.5 px-3">Responsable &amp; Date</th>
                    <th className="py-2.5 px-3">PJ BS signée</th>
                    <th className="py-2.5 px-3 text-right">Qté sortie / reçue</th>
                    <th className="py-2.5 px-3">Règle séquentielle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedPep.bonsSortie.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3">
                        <div className="font-mono font-bold text-slate-900">{b.code}</div>
                        <div className="text-[10px] text-slate-500">
                          {b.rankInBe}/{b.totalInBe} sur ce BE
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-mono font-semibold text-slate-800">{b.bonEnlevementCode}</div>
                        <div className="text-[10px] text-slate-500">
                          {b.dranefDestinataire}
                          {b.isInterDranef ? ' (inter-DRANEF)' : ''}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="text-[11px] font-medium text-slate-800">{b.responsable}</div>
                        <div className="text-[10px] font-mono text-slate-500">{fmtDateTime(b.createdAt)}</div>
                      </td>
                      <td className="py-2 px-3">
                        {b.hasPieceJointe && b.pieceJointeId ? (
                          <div className="space-y-0.5">
                            <a
                              href={`/api/drrce/attachment/${encodeURIComponent(b.pieceJointeId)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold text-[11px]"
                            >
                              <span>Signée</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <div className="text-[10px] font-mono text-slate-500">
                              {fmtDateTime(b.pieceJointeCreatedAt)}
                            </div>
                          </div>
                        ) : (
                          <span className="font-bold text-rose-700 text-[11px]">Manquante</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className={b.hasQteSortie ? 'font-bold text-slate-900' : 'font-bold text-rose-700'}>
                          {fmt(b.totalQteSortie)}
                        </span>
                        <span className="text-slate-400"> / </span>
                        <span className={b.hasQteRecue ? 'font-semibold text-emerald-700' : 'text-amber-700 font-semibold'}>
                          {fmt(b.totalQteRecue)}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-[11px]">
                        {b.sequentialStatus === 'na_first' ? (
                          <span className="text-slate-400">1er BS du BE</span>
                        ) : b.sequentialStatus === 'ok' ? (
                          <span className="text-emerald-700 font-bold">Conforme (après {b.prevBsCode})</span>
                        ) : b.sequentialStatus === 'missing_prev_pj' ? (
                          <span className="text-rose-700 font-bold">Violation ({b.prevBsCode} sans PJ)</span>
                        ) : (
                          <span className="text-amber-700 font-bold">Violation (PJ {b.prevBsCode} tardive)</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
