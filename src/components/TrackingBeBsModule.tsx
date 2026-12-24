import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  Paperclip,
  FileWarning,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Search,
  Eye,
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  FileText,
  Truck,
  ArrowUpDown,
  Building2,
  ExternalLink,
  Layers,
  ChevronLeft,
} from 'lucide-react';
import {
  TrackingBeBsApiResponse,
  TrackedBonEnlevement,
  TrackedBonSortie,
  TrackedAttachment,
} from '../types/trackingBeBs';

interface TrackingBeBsModuleProps {
  onBackToDashboard?: () => void;
  syncVersion?: number;
}

type ViewMode = 'pieces_jointes' | 'be_sans_bs' | 'dranef_summary';
type PjScope = 'be' | 'bs';
type PjFilter =
  | 'all'
  | 'be_missing'
  | 'be_present'
  | 'demande_missing'
  | 'signe_missing'
  | 'both_be_present'
  | 'bs_missing'
  | 'bs_present'
  | 'dossier_incomplet'
  | 'dossier_complet';
type UrgencyFilter = 'all' | 'critique' | 'attention' | 'normal' | 'brouillon' | 'expired';

function formatDateFr(value: string | null | undefined): string {
  if (!value) return '—';
  const clean = value.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return value;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function isImageFile(name: string, mimeType?: string | null): boolean {
  if (mimeType && mimeType.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp)$/i.test(name);
}

function isPdfFile(name: string, mimeType?: string | null): boolean {
  if (mimeType === 'application/pdf') return true;
  return /\.pdf$/i.test(name);
}

function formatNumberFr(value: number): string {
  return (Number(value) || 0).toLocaleString('fr-FR');
}

export const TrackingBeBsModule: React.FC<TrackingBeBsModuleProps> = ({
  onBackToDashboard,
  syncVersion = 0,
}) => {
  const [data, setData] = useState<TrackingBeBsApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Navigation
  const [viewMode, setViewMode] = useState<ViewMode>('pieces_jointes');
  const [pjScope, setPjScope] = useState<PjScope>('be');

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDranef, setSelectedDranef] = useState<string>('all');
  const [selectedProgramme, setSelectedProgramme] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedPepiniere, setSelectedPepiniere] = useState<string>('all');
  const [selectedEtatBe, setSelectedEtatBe] = useState<string>('all');
  const [pjFilter, setPjFilter] = useState<PjFilter>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all');
  const [beSansBsPjFilter, setBeSansBsPjFilter] = useState<'all' | 'with_pj' | 'without_pj'>('all');

  // Sorting
  const [sortField, setSortField] = useState<string>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [selectedBe, setSelectedBe] = useState<TrackedBonEnlevement | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{
    attachment: TrackedAttachment;
    contextCode: string;
  } | null>(null);

  const loadData = async (forceRefresh = false) => {
    if (forceRefresh) setSyncing(true);
    else setLoading(true);
    setError(null);
    try {
      const url = forceRefresh
        ? '/api/drrce/tracking-be-bs/sync'
        : '/api/drrce/tracking-be-bs';
      const res = await fetch(url, { method: forceRefresh ? 'POST' : 'GET' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Impossible de charger le suivi BE/BS.');
      }
      setData(json);
    } catch (e: any) {
      setError(e?.message || 'Erreur de communication avec le serveur DRRCE.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, [syncVersion]);

  const allBe = data?.bonsEnlevement || [];
  const allBs = data?.bonsSortie || [];
  const summary = data?.summary;

  // Dynamic filter dropdown options
  const filterOptions = useMemo(() => {
    const dranefs = Array.from(new Set(allBe.map((b) => b.dranef).filter(Boolean))).sort();
    const programmes = Array.from(new Set(allBe.map((b) => b.programme).filter(Boolean))).sort();
    const types = Array.from(new Set(allBe.map((b) => b.typeProgramme).filter(Boolean))).sort();
    const pepinieres = Array.from(
      new Set([
        ...allBe.map((b) => b.pepiniere),
        ...allBs.map((b) => b.pepiniere),
      ].filter((p) => p && p !== 'Non renseignée'))
    ).sort();
    const etatsBe = Array.from(new Set(allBe.map((b) => b.etat).filter(Boolean))).sort();
    return { dranefs, programmes, types, pepinieres, etatsBe };
  }, [allBe, allBs]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedDranef('all');
    setSelectedProgramme('all');
    setSelectedType('all');
    setSelectedPepiniere('all');
    setSelectedEtatBe('all');
    setPjFilter('all');
    setUrgencyFilter('all');
    setBeSansBsPjFilter('all');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedDranef !== 'all' ||
    selectedProgramme !== 'all' ||
    selectedType !== 'all' ||
    selectedPepiniere !== 'all' ||
    selectedEtatBe !== 'all' ||
    pjFilter !== 'all' ||
    urgencyFilter !== 'all' ||
    beSansBsPjFilter !== 'all';

  const matchesCommonBeFilters = (be: TrackedBonEnlevement): boolean => {
    if (selectedDranef !== 'all' && be.dranef !== selectedDranef) return false;
    if (selectedProgramme !== 'all' && be.programme !== selectedProgramme) return false;
    if (selectedType !== 'all' && be.typeProgramme !== selectedType) return false;
    if (selectedPepiniere !== 'all' && !be.pepiniere.toLowerCase().includes(selectedPepiniere.toLowerCase())) {
      return false;
    }
    if (selectedEtatBe !== 'all' && be.etat !== selectedEtatBe) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = [
        be.code,
        be.dranef,
        be.dpanef,
        be.pepiniere,
        be.marche,
        be.programme,
        be.createdBy,
        be.numeroDepart,
        ...be.essences,
        ...be.perimetres,
        ...be.attachments.map((a) => a.name),
        ...be.bonsSortie.map((b) => b.code),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const filteredBePj = useMemo(() => {
    const list = allBe.filter((be) => {
      if (!matchesCommonBeFilters(be)) return false;
      switch (pjFilter) {
        case 'be_missing':
          return !be.hasAnyAttachment;
        case 'be_present':
          return be.hasAnyAttachment;
        case 'demande_missing':
          return !be.hasPvReception;
        case 'signe_missing':
          return !be.hasPvReception2;
        case 'both_be_present':
          return be.hasPvReception && be.hasPvReception2;
        case 'bs_missing':
          return be.hasBonSortie && be.bonsSortieWithoutPjCount > 0;
        case 'bs_present':
          return be.hasBonSortie && be.bonsSortieWithPjCount > 0;
        case 'dossier_incomplet':
          return !be.isDossierComplet;
        case 'dossier_complet':
          return be.isDossierComplet;
        default:
          return true;
      }
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      switch (sortField) {
        case 'code':
          return a.code.localeCompare(b.code) * mul;
        case 'dranef':
          return a.dranef.localeCompare(b.dranef) * mul;
        case 'qte':
          return (a.totalQteAenlever - b.totalQteAenlever) * mul;
        case 'pj':
          return (a.attachmentsCount - b.attachmentsCount) * mul;
        case 'bs':
          return (a.bonsSortieCount - b.bonsSortieCount) * mul;
        case 'date':
        default:
          return String(a.date || '').localeCompare(String(b.date || '')) * mul;
      }
    });
  }, [
    allBe,
    selectedDranef,
    selectedProgramme,
    selectedType,
    selectedPepiniere,
    selectedEtatBe,
    searchQuery,
    pjFilter,
    sortField,
    sortDir,
  ]);

  const filteredBsPj = useMemo(() => {
    const list = allBs.filter((bs) => {
      if (selectedDranef !== 'all' && bs.dranef !== selectedDranef) return false;
      if (selectedProgramme !== 'all' && bs.programme !== selectedProgramme) return false;
      if (selectedType !== 'all' && bs.typeProgramme !== selectedType) return false;
      if (selectedPepiniere !== 'all' && !bs.pepiniere.toLowerCase().includes(selectedPepiniere.toLowerCase())) {
        return false;
      }
      if (pjFilter === 'bs_missing' && bs.hasPieceJointe) return false;
      if (pjFilter === 'bs_present' && !bs.hasPieceJointe) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          bs.code,
          bs.bonEnlevementCode,
          bs.dranef,
          bs.dpanef,
          bs.pepiniere,
          bs.responsable,
          bs.etat,
          bs.pieceJointe?.name || '',
          ...bs.essences,
          ...bs.perimetres,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      switch (sortField) {
        case 'code':
          return a.code.localeCompare(b.code) * mul;
        case 'dranef':
          return a.dranef.localeCompare(b.dranef) * mul;
        case 'qte':
          return (a.totalQteSortie - b.totalQteSortie) * mul;
        case 'pj':
          return ((a.hasPieceJointe ? 1 : 0) - (b.hasPieceJointe ? 1 : 0)) * mul;
        case 'date':
        default:
          return String(a.date || '').localeCompare(String(b.date || '')) * mul;
      }
    });
  }, [
    allBs,
    selectedDranef,
    selectedProgramme,
    selectedType,
    selectedPepiniere,
    searchQuery,
    pjFilter,
    sortField,
    sortDir,
  ]);

  const filteredBeSansBs = useMemo(() => {
    const list = allBe.filter((be) => {
      if (be.hasBonSortie) return false;
      if (!matchesCommonBeFilters(be)) return false;
      if (urgencyFilter === 'expired' && !be.isExpired) return false;
      if (
        urgencyFilter !== 'all' &&
        urgencyFilter !== 'expired' &&
        be.niveauAlerte !== urgencyFilter
      ) {
        return false;
      }
      if (beSansBsPjFilter === 'with_pj' && !be.hasAnyAttachment) return false;
      if (beSansBsPjFilter === 'without_pj' && be.hasAnyAttachment) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      switch (sortField) {
        case 'code':
          return a.code.localeCompare(b.code) * mul;
        case 'dranef':
          return a.dranef.localeCompare(b.dranef) * mul;
        case 'qte':
          return (a.totalQteAenlever - b.totalQteAenlever) * mul;
        case 'jours':
          return ((a.joursSansBs ?? 0) - (b.joursSansBs ?? 0)) * mul;
        case 'date':
        default:
          return (b.joursSansBs ?? 0) - (a.joursSansBs ?? 0) || String(a.date).localeCompare(String(b.date));
      }
    });
  }, [
    allBe,
    selectedDranef,
    selectedProgramme,
    selectedType,
    selectedPepiniere,
    selectedEtatBe,
    searchQuery,
    urgencyFilter,
    beSansBsPjFilter,
    sortField,
    sortDir,
  ]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'code' || field === 'dranef' ? 'asc' : 'desc');
    }
  };

  // Excel multi-sheet export
  const handleExportExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    const bePjRows = filteredBePj.map((be) => ({
      'Code BE': be.code,
      État: be.etat,
      'Date BE': formatDateFr(be.date),
      DRANEF: be.dranef,
      DPANEF: be.dpanef,
      Pépinière: be.pepiniere,
      Programme: be.programme,
      Type: be.typeProgramme,
      Marché: be.marche,
      'Qté à Enlever': be.totalQteAenlever,
      'Qté Sortie (BS)': be.totalQteSortie,
      'Demande BE (DRANEF Destinataire)': be.hasPvReception ? 'Oui' : 'Non',
      'Fichier Demande BE': be.attachments.find((a) => a.slot === 'pvReception')?.name || '',
      'BE signé (DRANEF Originaire)': be.hasPvReception2 ? 'Oui' : 'Non',
      'Fichier BE signé': be.attachments.find((a) => a.slot === 'pvReception2')?.name || '',
      'Pièce jointe complémentaire': be.hasPieceJointeMultiple ? 'Oui' : 'Non',
      'BE avec PJ': be.hasAnyAttachment ? 'Oui' : 'Non',
      'Nb BS Créés': be.bonsSortieCount,
      'BS avec PJ': be.bonsSortieWithPjCount,
      'BS sans PJ': be.bonsSortieWithoutPjCount,
      'Dossier Complet': be.isDossierComplet ? 'Oui' : 'Non',
    }));

    const bsPjRows = filteredBsPj.map((bs) => ({
      'Code BS': bs.code,
      'BE Parent': bs.bonEnlevementCode,
      État: bs.etat,
      'Date BS': formatDateFr(bs.date),
      DRANEF: bs.dranef,
      DPANEF: bs.dpanef,
      Pépinière: bs.pepiniere,
      Responsable: bs.responsable,
      Programme: bs.programme,
      Type: bs.typeProgramme,
      'Qté Sortie': bs.totalQteSortie,
      'Délai après BE (j)': bs.delaiApresBeJours ?? '',
      'Pièce Jointe BS': bs.hasPieceJointe ? 'Oui' : 'Non',
      'Nom Fichier BS': bs.pieceJointe?.name || '',
    }));

    const beSansBsRows = allBe
      .filter((b) => !b.hasBonSortie && matchesCommonBeFilters(b))
      .sort((a, b) => (b.joursSansBs ?? 0) - (a.joursSansBs ?? 0))
      .map((be) => ({
        'Code BE': be.code,
        État: be.etat,
        Priorité: be.niveauAlerte,
        'Date Édition': formatDateFr(be.date),
        'Fin Validité': formatDateFr(be.dateFinValidite),
        Expiré: be.isExpired ? 'Oui' : 'Non',
        'Jours sans BS': be.joursSansBs ?? 0,
        DRANEF: be.dranef,
        DPANEF: be.dpanef,
        Pépinière: be.pepiniere,
        Programme: be.programme,
        Marché: be.marche,
        'Qté à Enlever': be.totalQteAenlever,
        Essences: be.essences.join(', '),
        Périmètres: be.perimetres.join(', '),
        'PJ BE Importée': be.hasAnyAttachment ? 'Oui' : 'Non',
        'Fichiers BE': be.attachments.map((a) => a.name).join(' | '),
        'Créé par': be.createdBy,
      }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bePjRows), 'BE Pièces Jointes');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bsPjRows), 'BS Pièces Jointes');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(beSansBsRows), 'BE sans BS');
    XLSX.writeFile(wb, `Suivi_Pieces_Jointes_BE_BS_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let filename = 'suivi_be_bs.csv';

    if (viewMode === 'be_sans_bs') {
      headers = [
        'Code BE',
        'Etat',
        'Alerte',
        'Date BE',
        'Fin Validite',
        'Jours sans BS',
        'DRANEF',
        'DPANEF',
        'Pepiniere',
        'Programme',
        'Marche',
        'Qte a Enlever',
        'PJ BE Importee',
        'Essences',
      ];
      rows = filteredBeSansBs.map((be) => [
        be.code,
        be.etat,
        be.niveauAlerte,
        formatDateFr(be.date),
        formatDateFr(be.dateFinValidite),
        be.joursSansBs ?? 0,
        be.dranef,
        be.dpanef,
        be.pepiniere,
        be.programme,
        be.marche,
        be.totalQteAenlever,
        be.hasAnyAttachment ? 'Oui' : 'Non',
        be.essences.join(' / '),
      ]);
      filename = `BE_sans_BS_${new Date().toISOString().slice(0, 10)}.csv`;
    } else if (pjScope === 'bs') {
      headers = [
        'Code BS',
        'BE Parent',
        'Etat',
        'Date BS',
        'DRANEF',
        'Pepiniere',
        'Responsable',
        'Qte Sortie',
        'Piece Jointe',
        'Fichier',
      ];
      rows = filteredBsPj.map((bs) => [
        bs.code,
        bs.bonEnlevementCode,
        bs.etat,
        formatDateFr(bs.date),
        bs.dranef,
        bs.pepiniere,
        bs.responsable,
        bs.totalQteSortie,
        bs.hasPieceJointe ? 'Oui' : 'Non',
        bs.pieceJointe?.name || '',
      ]);
      filename = `BS_Pieces_Jointes_${new Date().toISOString().slice(0, 10)}.csv`;
    } else {
      headers = [
        'Code BE',
        'Etat',
        'Date BE',
        'DRANEF',
        'DPANEF',
        'Pepiniere',
        'Qte a Enlever',
        'BE avec PJ',
        'Nb Fichiers BE',
        'Nb BS',
        'BS avec PJ',
        'BS sans PJ',
      ];
      rows = filteredBePj.map((be) => [
        be.code,
        be.etat,
        formatDateFr(be.date),
        be.dranef,
        be.dpanef,
        be.pepiniere,
        be.totalQteAenlever,
        be.hasAnyAttachment ? 'Oui' : 'Non',
        be.attachmentsCount,
        be.bonsSortieCount,
        be.bonsSortieWithPjCount,
        be.bonsSortieWithoutPjCount,
      ]);
      filename = `BE_Pieces_Jointes_${new Date().toISOString().slice(0, 10)}.csv`;
    }

    const escapeCsv = (val: string | number) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const csvContent =
      '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows.map((r) => r.map(escapeCsv).join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Filtered counts for summary display inside active view
  const activeBeStats = useMemo(() => {
    const base = allBe.filter(matchesCommonBeFilters);
    const sansBs = base.filter((b) => !b.hasBonSortie);
    return {
      totalBe: base.length,
      beWithPj: base.filter((b) => b.hasAnyAttachment).length,
      beWithoutPj: base.filter((b) => !b.hasAnyAttachment).length,
      beSansBs: sansBs.length,
      beSansBsCritique: sansBs.filter((b) => b.niveauAlerte === 'critique').length,
      plantsSansBs: sansBs.reduce((s, b) => s + b.totalQteAenlever, 0),
    };
  }, [allBe, selectedDranef, selectedProgramme, selectedType, selectedPepiniere, selectedEtatBe, searchQuery]);

  const pctBePj = summary && summary.totalBe > 0 ? Math.round((summary.beWithAnyPj / summary.totalBe) * 100) : 0;
  const pctBsPj = summary && summary.totalBs > 0 ? Math.round((summary.bsWithPj / summary.totalBs) * 100) : 0;

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 h-24 animate-pulse" />
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-80 animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">Chargement impossible</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">{error}</p>
        <button
          onClick={() => loadData(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Réessayer</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Module Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-1">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            {onBackToDashboard && (
              <button
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Tableau de bord</span>
              </button>
            )}
            <span className="text-slate-300">/</span>
            <span className="text-xs font-medium text-slate-600">Contrôle documentaire</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Suivi des pièces jointes (BE &amp; BS) et des bons d&apos;enlèvement sans bon de sortie
          </h2>
          {data?.lastUpdated && (
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Dernière mise à jour : {new Date(data.lastUpdated).toLocaleString('fr-FR')}
              <span aria-hidden="true"> · </span>
              Source : {data.source === 'espo_live' ? 'EspoCRM DRRCE (en direct)' : 'Cache local'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={() => loadData(true)}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Synchronisation...' : 'Actualiser'}</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Exporter Excel</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Strip — Single-elevation clean stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          onClick={() => {
            setViewMode('pieces_jointes');
            setPjScope('be');
            setPjFilter('be_present');
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>BE avec pièce jointe</span>
            <Paperclip className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {summary?.beWithAnyPj ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              / {summary?.totalBe ?? 0} ({pctBePj}%)
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Demande (Dest.) : {summary?.beWithPv1 ?? 0} · Signé (Orig.) : {summary?.beWithPv2 ?? 0}
          </div>
        </button>

        <button
          onClick={() => {
            setViewMode('pieces_jointes');
            setPjScope('be');
            setPjFilter('be_missing');
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>BE sans pièce jointe</span>
            <FileWarning className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {summary?.beWithoutPj ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Sans demande : {(summary?.totalBe ?? 0) - (summary?.beWithPv1 ?? 0)} · Sans signé : {(summary?.totalBe ?? 0) - (summary?.beWithPv2 ?? 0)}
          </div>
        </button>

        <button
          onClick={() => {
            setViewMode('pieces_jointes');
            setPjScope('bs');
            setPjFilter('bs_present');
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>BS avec pièce jointe</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {summary?.bsWithPj ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              / {summary?.totalBs ?? 0} ({pctBsPj}%)
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {summary?.bsWithoutPj ?? 0} BS sans PJ importée
          </div>
        </button>

        <button
          onClick={() => {
            setViewMode('be_sans_bs');
            setUrgencyFilter('all');
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>BE édités sans BS</span>
            <Clock className="w-4 h-4 text-red-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-red-700 font-mono tabular-nums">
              {summary?.beWithoutBs ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              dont {summary?.beWithoutBsValides ?? 0} validé(s)
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {summary?.beWithoutBsCritique ?? 0} critique(s) · {summary?.beWithoutBsExpired ?? 0} expiré(s)
          </div>
        </button>

        <button
          onClick={() => {
            setViewMode('be_sans_bs');
            setUrgencyFilter('critique');
          }}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Plants en attente de BS</span>
            <Truck className="w-4 h-4 text-slate-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatNumberFr(summary?.totalPlantsSansBs ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Sortis : {formatNumberFr(summary?.totalPlantsSortis ?? 0)} plants
          </div>
        </button>
      </div>

      {/* Main Workspace Surface */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* View Switcher & Global Search */}
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => setViewMode('pieces_jointes')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'pieces_jointes'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Pièces jointes (BE &amp; BS)</span>
              </button>

              <button
                onClick={() => setViewMode('be_sans_bs')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'be_sans_bs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>BE édités sans BS ({activeBeStats.beSansBs})</span>
              </button>

              <button
                onClick={() => setViewMode('dranef_summary')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'dranef_summary'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Synthèse par DRANEF</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 lg:w-72">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher BE, BS, fichier, marché, essence..."
                  className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label="Effacer la recherche"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Réinitialiser
                </button>
              )}
            </div>
          </div>

          {/* Filter Dropdowns */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            <select
              value={selectedDranef}
              onChange={(e) => setSelectedDranef(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="all">Toutes les DRANEF ({filterOptions.dranefs.length})</option>
              {filterOptions.dranefs.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <select
              value={selectedProgramme}
              onChange={(e) => setSelectedProgramme(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="all">Tous les programmes</option>
              {filterOptions.programmes.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              value={selectedPepiniere}
              onChange={(e) => setSelectedPepiniere(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="all">Toutes les pépinières</option>
              {filterOptions.pepinieres.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="all">Tous types (Régulier / Subv.)</option>
              {filterOptions.types.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <select
              value={selectedEtatBe}
              onChange={(e) => setSelectedEtatBe(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
            >
              <option value="all">Tous états BE</option>
              {filterOptions.etatsBe.map((et) => (
                <option key={et} value={et}>{et}</option>
              ))}
            </select>
          </div>

          {/* Contextual Sub-Filters */}
          {viewMode === 'pieces_jointes' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  pjScope === 'be'
                    ? [
                        { id: 'all', label: 'Tous' },
                        { id: 'be_missing', label: 'Aucune PJ BE' },
                        { id: 'demande_missing', label: 'Sans Demande BE (Dest.)' },
                        { id: 'signe_missing', label: 'Sans BE signé (Orig.)' },
                        { id: 'both_be_present', label: 'Les 2 pièces BE' },
                        { id: 'bs_missing', label: 'BS liés sans PJ' },
                        { id: 'dossier_complet', label: 'Dossier complet' },
                      ]
                    : [
                        { id: 'all', label: 'Tous les BS' },
                        { id: 'bs_missing', label: 'BS sans PJ' },
                        { id: 'bs_present', label: 'BS avec PJ' },
                      ]
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setPjFilter(item.id as PjFilter)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                      pjFilter === item.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg shrink-0">
                <button
                  onClick={() => {
                    setPjScope('be');
                    setPjFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    pjScope === 'be'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Vue par BE ({filteredBePj.length})
                </button>
                <button
                  onClick={() => {
                    setPjScope('bs');
                    setPjFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    pjScope === 'bs'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Vue par BS ({filteredBsPj.length})
                </button>
              </div>
            </div>
          )}

          {viewMode === 'be_sans_bs' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `Tous (${activeBeStats.beSansBs})` },
                  { id: 'critique', label: `Critique ≥ 7j / expiré (${activeBeStats.beSansBsCritique})` },
                  { id: 'attention', label: 'À relancer (3–6j)' },
                  { id: 'normal', label: 'Récent (< 3j)' },
                  { id: 'expired', label: 'Validité expirée' },
                  { id: 'brouillon', label: 'Brouillons' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setUrgencyFilter(item.id as UrgencyFilter)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                      urgencyFilter === item.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  value={beSansBsPjFilter}
                  onChange={(e) => setBeSansBsPjFilter(e.target.value as 'all' | 'with_pj' | 'without_pj')}
                  className="text-xs border border-slate-200 rounded-lg px-2.5 py-1 bg-white text-slate-800"
                >
                  <option value="all">PJ BE : Toutes</option>
                  <option value="with_pj">BE avec PJ importée</option>
                  <option value="without_pj">BE sans PJ importée</option>
                </select>
                <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                  {filteredBeSansBs.length} résultat(s)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* VIEW 1A: Pièces Jointes — Vue par BE (avec statut des BS liés) */}
        {viewMode === 'pieces_jointes' && pjScope === 'be' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('code')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Code BE</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('date')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Date / État</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('dranef')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>DRANEF / Pépinière</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                    <button onClick={() => handleSort('qte')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Qté à enlever</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('pj')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Pièces jointes BE (Demande &amp; Signé)</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('bs')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Bons de sortie &amp; PJ BS</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Conformité</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBePj.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      Aucun bon d&apos;enlèvement ne correspond aux filtres sélectionnés.
                    </td>
                  </tr>
                ) : (
                  filteredBePj.map((be) => (
                    <tr key={be.id} className="hover:bg-slate-50/80 transition-colors align-top">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{be.code}</div>
                        <div className="text-[11px] text-slate-500">{be.programme}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-slate-800">{formatDateFr(be.date)}</div>
                        <div className="text-[11px] text-slate-500">
                          {be.etat} · {be.typeProgramme}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 min-w-[180px]">
                        <div className="font-medium text-slate-900">{be.dranef}</div>
                        <div className="text-[11px] text-slate-500">
                          {be.dpanef} · {be.pepiniere}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{formatNumberFr(be.totalQteAenlever)}</div>
                        <div className="text-[11px] text-slate-500">{be.lignesCount} ligne(s)</div>
                      </td>
                      <td className="py-2.5 px-3 min-w-[250px]">
                        {(() => {
                          const demandeAtt = be.attachments.find((a) => a.slot === 'pvReception');
                          const signeAtt = be.attachments.find((a) => a.slot === 'pvReception2');
                          const extraAtts = be.attachments.filter((a) => a.slot === 'pieceJointe');
                          return (
                            <div className="space-y-1 text-[11px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-slate-500 shrink-0 w-[108px]">Demande (Dest.) :</span>
                                {demandeAtt ? (
                                  <button
                                    onClick={() => setPreviewAttachment({ attachment: demandeAtt, contextCode: be.code })}
                                    className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium truncate max-w-[160px]"
                                    title={demandeAtt.name}
                                  >
                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{demandeAtt.name}</span>
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                                    <XCircle className="w-3 h-3 shrink-0" />
                                    <span>Manquante</span>
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-slate-500 shrink-0 w-[108px]">BE signé (Orig.) :</span>
                                {signeAtt ? (
                                  <button
                                    onClick={() => setPreviewAttachment({ attachment: signeAtt, contextCode: be.code })}
                                    className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium truncate max-w-[160px]"
                                    title={signeAtt.name}
                                  >
                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{signeAtt.name}</span>
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                                    <XCircle className="w-3 h-3 shrink-0" />
                                    <span>Manquante</span>
                                  </span>
                                )}
                              </div>

                              {extraAtts.map((att) => (
                                <button
                                  key={att.id}
                                  onClick={() => setPreviewAttachment({ attachment: att, contextCode: be.code })}
                                  className="flex items-center gap-1 text-emerald-800 hover:underline truncate max-w-[260px]"
                                  title={att.name}
                                >
                                  <Paperclip className="w-3 h-3 shrink-0" />
                                  <span className="truncate">Autre PJ : {att.name}</span>
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-3 min-w-[210px]">
                        {!be.hasBonSortie ? (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-red-700">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Aucun BS créé ({be.joursSansBs ?? 0} j)
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="text-[11px] text-slate-700 font-mono tabular-nums">
                              {be.bonsSortieCount} BS · {be.bonsSortieWithPjCount} avec PJ / {be.bonsSortieWithoutPjCount} sans PJ
                            </div>
                            <div className="flex flex-col gap-0.5">
                              {be.bonsSortie.slice(0, 3).map((bs) => (
                                <div key={bs.id} className="flex items-center gap-1.5 text-[11px]">
                                  <span className="font-mono text-slate-800">{bs.code}</span>
                                  {bs.hasPieceJointe && bs.pieceJointe ? (
                                    <button
                                      onClick={() =>
                                        setPreviewAttachment({
                                          attachment: bs.pieceJointe!,
                                          contextCode: bs.code,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-emerald-700 hover:underline truncate max-w-[140px]"
                                    >
                                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                                      <span className="truncate">PJ BS</span>
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-amber-700">
                                      <XCircle className="w-3 h-3 shrink-0" />
                                      <span>Sans PJ</span>
                                    </span>
                                  )}
                                </div>
                              ))}
                              {be.bonsSortie.length > 3 && (
                                <button
                                  onClick={() => setSelectedBe(be)}
                                  className="text-[11px] text-slate-500 hover:text-slate-900 underline text-left"
                                >
                                  + {be.bonsSortie.length - 3} autre(s) BS
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {be.isDossierComplet ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Complet</span>
                          </span>
                        ) : !be.hasAnyAttachment ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>PJ BE manquante</span>
                          </span>
                        ) : !be.hasBonSortie ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                            <Clock className="w-3.5 h-3.5" />
                            <span>En attente BS</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                            <FileWarning className="w-3.5 h-3.5" />
                            <span>PJ BS manquante</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedBe(be)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Ouvrir</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 1B: Pièces Jointes — Vue par BS */}
        {viewMode === 'pieces_jointes' && pjScope === 'bs' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('code')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Code BS</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">BE Parent</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('date')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Date / État</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('dranef')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>DRANEF / Pépinière</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Responsable</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                    <button onClick={() => handleSort('qte')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Qté sortie</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('pj')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Pièce jointe BS</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBsPj.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      Aucun bon de sortie ne correspond aux filtres sélectionnés.
                    </td>
                  </tr>
                ) : (
                  filteredBsPj.map((bs) => {
                    const parentBe = allBe.find((b) => b.id === bs.bonEnlevementId) || null;
                    return (
                      <tr key={bs.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {bs.code}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {parentBe ? (
                            <button
                              onClick={() => setSelectedBe(parentBe)}
                              className="font-mono text-slate-800 hover:underline font-medium"
                            >
                              {bs.bonEnlevementCode}
                            </button>
                          ) : (
                            <span className="font-mono text-slate-600">{bs.bonEnlevementCode}</span>
                          )}
                          {bs.delaiApresBeJours !== null && (
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              +{bs.delaiApresBeJours} j après BE
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono tabular-nums text-slate-800">{formatDateFr(bs.date)}</div>
                          <div className="text-[11px] text-slate-500">{bs.etat}</div>
                        </td>
                        <td className="py-2.5 px-3 min-w-[180px]">
                          <div className="font-medium text-slate-900">{bs.dranef}</div>
                          <div className="text-[11px] text-slate-500">{bs.pepiniere}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{bs.responsable}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap font-semibold text-slate-900">
                          {formatNumberFr(bs.totalQteSortie)}
                        </td>
                        <td className="py-2.5 px-3 min-w-[200px]">
                          {bs.hasPieceJointe && bs.pieceJointe ? (
                            <button
                              onClick={() =>
                                setPreviewAttachment({
                                  attachment: bs.pieceJointe!,
                                  contextCode: bs.code,
                                })
                              }
                              className="inline-flex items-center gap-1.5 text-[11px] text-emerald-800 hover:text-emerald-950 hover:underline max-w-[240px]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{bs.pieceJointe.name}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>Pièce jointe manquante</span>
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {bs.hasPieceJointe && bs.pieceJointe ? (
                            <a
                              href={`/api/drrce/attachment/${encodeURIComponent(bs.pieceJointe.id)}?download=1`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              <span>Télécharger</span>
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: BE Édités SANS Bon de Sortie */}
        {viewMode === 'be_sans_bs' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('code')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Code BE</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Priorité / État</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('jours')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Délai sans BS</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Validité</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button onClick={() => handleSort('dranef')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>DRANEF / DPANEF / Pépinière</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Marché &amp; Essences</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                    <button onClick={() => handleSort('qte')} className="inline-flex items-center gap-1 hover:text-slate-900">
                      <span>Qté à enlever</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">PJ BE</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBeSansBs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500">
                      Aucun bon d&apos;enlèvement sans bon de sortie ne correspond aux filtres actifs.
                    </td>
                  </tr>
                ) : (
                  filteredBeSansBs.map((be) => (
                    <tr key={be.id} className="hover:bg-slate-50/80 transition-colors align-top">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{be.code}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {formatDateFr(be.date)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {be.niveauAlerte === 'critique' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Critique</span>
                          </span>
                        ) : be.niveauAlerte === 'attention' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            <span>À relancer</span>
                          </span>
                        ) : be.niveauAlerte === 'brouillon' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                            <FileText className="w-3.5 h-3.5" />
                            <span>Brouillon</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Récent</span>
                          </span>
                        )}
                        <div className="text-[11px] text-slate-500">{be.etat}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums">
                        <div
                          className={`font-bold ${
                            be.niveauAlerte === 'critique'
                              ? 'text-red-700'
                              : be.niveauAlerte === 'attention'
                              ? 'text-amber-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {be.joursSansBs ?? 0} jour{(be.joursSansBs ?? 0) > 1 ? 's' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 font-sans">Créé par {be.createdBy}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums">
                        {be.dateFinValidite ? (
                          <div className={be.isExpired ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                            {formatDateFr(be.dateFinValidite)}
                          </div>
                        ) : (
                          <span className="text-slate-400">Non définie</span>
                        )}
                        {be.isExpired && (
                          <div className="text-[11px] text-red-700 font-sans font-medium">Expiré</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 min-w-[180px]">
                        <div className="font-medium text-slate-900">{be.dranef}</div>
                        <div className="text-[11px] text-slate-500">
                          {be.dpanef} · {be.pepiniere}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 min-w-[190px]">
                        <div className="text-slate-800 font-medium">{be.marche} · {be.programme}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[230px]" title={be.essences.join(', ')}>
                          {be.essences.length > 0 ? be.essences.join(', ') : 'Aucune essence saisie'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{formatNumberFr(be.totalQteAenlever)}</div>
                        <div className="text-[11px] text-slate-500">{be.lignesCount} ligne(s)</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {be.hasAnyAttachment ? (
                          <button
                            onClick={() =>
                              setPreviewAttachment({
                                attachment: be.attachments[0],
                                contextCode: be.code,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:underline"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>{be.attachmentsCount} fichier(s)</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                            <XCircle className="w-3 h-3" />
                            <span>Manquante</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedBe(be)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Ouvrir</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 3: Synthèse Régionale par DRANEF */}
        {viewMode === 'dranef_summary' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">DRANEF</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Total BE</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">BE avec PJ</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">BE sans PJ</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">% PJ BE</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">BE sans BS</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Plants sans BS</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Total BS</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">BS avec PJ</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">BS sans PJ</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">% PJ BS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(summary?.dranefStats || []).map((st) => (
                  <tr
                    key={st.dranef}
                    onClick={() => {
                      setSelectedDranef(st.dranef);
                      setViewMode('pieces_jointes');
                    }}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{st.dranef}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">{st.beTotal}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">{st.beWithPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 font-semibold">{st.beWithoutPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {st.tauxConformiteBe.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700 font-semibold">{st.beSansBs}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">{formatNumberFr(st.plantsSansBs)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">{st.bsTotal}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">{st.bsWithPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 font-semibold">{st.bsWithoutPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {st.tauxConformiteBs.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
              {summary && (
                <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                  <tr>
                    <td className="py-2.5 px-3">Total national</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{summary.totalBe}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800">{summary.beWithAnyPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-800">{summary.beWithoutPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{pctBePj}%</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-800">{summary.beWithoutBs}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatNumberFr(summary.totalPlantsSansBs)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{summary.totalBs}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800">{summary.bsWithPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-800">{summary.bsWithoutPj}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{pctBsPj}%</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      {/* Modal Dossier BE Détail */}
      {selectedBe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-mono">
                  {selectedBe.code}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedBe.dranef} · {selectedBe.dpanef} · {selectedBe.pepiniere} · {selectedBe.programme}
                </p>
              </div>
              <button
                onClick={() => setSelectedBe(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              {/* Info grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-slate-500">État</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedBe.etat}</div>
                </div>
                <div>
                  <div className="text-slate-500">Date BE</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {formatDateFr(selectedBe.date)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Fin de validité</div>
                  <div className={`font-mono tabular-nums font-semibold mt-0.5 ${selectedBe.isExpired ? 'text-red-700' : 'text-slate-900'}`}>
                    {formatDateFr(selectedBe.dateFinValidite)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Marché</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedBe.marche}</div>
                </div>
                <div>
                  <div className="text-slate-500">Type de programme</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedBe.typeProgramme}</div>
                </div>
                <div>
                  <div className="text-slate-500">Qté à enlever</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {formatNumberFr(selectedBe.totalQteAenlever)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Qté sortie (BS)</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {formatNumberFr(selectedBe.totalQteSortie)} ({selectedBe.tauxExecutionSortie}%)
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Créé par</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedBe.createdBy}</div>
                </div>
              </div>

              {/* BE Attachments */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-slate-600" />
                  <span>Pièces jointes du Bon d&apos;Enlèvement ({selectedBe.attachmentsCount})</span>
                </h4>
                {selectedBe.attachments.length === 0 ? (
                  <p className="text-amber-700 font-medium">
                    Aucune pièce jointe importée sur ce bon d&apos;enlèvement.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {selectedBe.attachments.map((att) => (
                      <div key={att.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">{att.name}</div>
                          <div className="text-[11px] text-slate-500">{att.slotLabel}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => setPreviewAttachment({ attachment: att, contextCode: selectedBe.code })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Aperçu</span>
                          </button>
                          <a
                            href={`/api/drrce/attachment/${encodeURIComponent(att.id)}?download=1`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
                          >
                            <Download className="w-3 h-3" />
                            <span>Télécharger</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Linked Bons de Sortie */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-600" />
                  <span>Bons de Sortie liés ({selectedBe.bonsSortieCount})</span>
                </h4>
                {selectedBe.bonsSortie.length === 0 ? (
                  <p className="text-red-700 font-medium">
                    Aucun bon de sortie n&apos;a encore été créé pour ce BE ({selectedBe.joursSansBs ?? 0} jour(s) écoulé(s)).
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Code BS</th>
                          <th className="py-2 px-3 font-semibold">Date</th>
                          <th className="py-2 px-3 font-semibold">État</th>
                          <th className="py-2 px-3 font-semibold text-right">Qté sortie</th>
                          <th className="py-2 px-3 font-semibold">Pièce jointe</th>
                          <th className="py-2 px-3 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedBe.bonsSortie.map((bs) => (
                          <tr key={bs.id}>
                            <td className="py-2 px-3 font-mono font-semibold text-slate-900">{bs.code}</td>
                            <td className="py-2 px-3 font-mono tabular-nums text-slate-700">{formatDateFr(bs.date)}</td>
                            <td className="py-2 px-3 text-slate-700">{bs.etat}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatNumberFr(bs.totalQteSortie)}
                            </td>
                            <td className="py-2 px-3">
                              {bs.hasPieceJointe && bs.pieceJointe ? (
                                <span className="text-emerald-700 font-medium">{bs.pieceJointe.name}</span>
                              ) : (
                                <span className="text-amber-700 font-medium">Manquante</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              {bs.hasPieceJointe && bs.pieceJointe ? (
                                <button
                                  onClick={() =>
                                    setPreviewAttachment({
                                      attachment: bs.pieceJointe!,
                                      contextCode: bs.code,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>Aperçu</span>
                                </button>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Lines of BE */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-slate-600" />
                  <span>Lignes d&apos;enlèvement ({selectedBe.lignesCount})</span>
                </h4>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Essence</th>
                        <th className="py-2 px-3 font-semibold">Périmètre</th>
                        <th className="py-2 px-3 font-semibold">Pépinière</th>
                        <th className="py-2 px-3 font-semibold">Marché fourniture</th>
                        <th className="py-2 px-3 font-semibold text-right">Qté à enlever</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedBe.lignes.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 px-3 text-center text-slate-500">
                            Aucune ligne d&apos;enlèvement rattachée.
                          </td>
                        </tr>
                      ) : (
                        selectedBe.lignes.map((l) => (
                          <tr key={l.id}>
                            <td className="py-2 px-3 font-medium text-slate-900">{l.essence}</td>
                            <td className="py-2 px-3 text-slate-700">{l.perimetre}</td>
                            <td className="py-2 px-3 text-slate-700">{l.pepiniere}</td>
                            <td className="py-2 px-3 font-mono text-slate-600">{l.marcheFourniture}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatNumberFr(l.qteAenlever)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Aperçu Pièce Jointe */}
      {previewAttachment && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 truncate">
                  {previewAttachment.attachment.name}
                </div>
                <div className="text-xs text-slate-500">
                  {previewAttachment.contextCode} · {previewAttachment.attachment.slotLabel}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`/api/drrce/attachment/${encodeURIComponent(previewAttachment.attachment.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Ouvrir</span>
                </a>
                <a
                  href={`/api/drrce/attachment/${encodeURIComponent(previewAttachment.attachment.id)}?download=1`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger</span>
                </a>
                <button
                  onClick={() => setPreviewAttachment(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center min-h-[420px] p-4">
              {isImageFile(
                previewAttachment.attachment.name,
                previewAttachment.attachment.mimeType
              ) ? (
                <img
                  src={`/api/drrce/attachment/${encodeURIComponent(previewAttachment.attachment.id)}`}
                  alt={previewAttachment.attachment.name}
                  className="max-w-full max-h-[75vh] object-contain rounded border border-slate-200 bg-white"
                />
              ) : isPdfFile(
                  previewAttachment.attachment.name,
                  previewAttachment.attachment.mimeType
                ) ? (
                <iframe
                  src={`/api/drrce/attachment/${encodeURIComponent(previewAttachment.attachment.id)}`}
                  title={previewAttachment.attachment.name}
                  className="w-full h-[75vh] rounded border border-slate-200 bg-white"
                />
              ) : (
                <div className="text-center space-y-3 bg-white p-8 rounded-xl border border-slate-200">
                  <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-medium text-slate-800">
                    Aperçu direct non disponible pour ce format de fichier.
                  </p>
                  <a
                    href={`/api/drrce/attachment/${encodeURIComponent(previewAttachment.attachment.id)}?download=1`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Télécharger {previewAttachment.attachment.name}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
