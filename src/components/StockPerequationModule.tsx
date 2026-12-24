import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Search,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  MinusCircle,
  ArrowRight,
  Package,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  StockPerequationApiResponse,
  DranefPereqActivity,
  StockLotRow,
  LotEpuisementStatus,
  DranefWorkStatus,
} from '../types/stockPerequation';

interface StockPerequationModuleProps {
  syncVersion?: number;
  onBackToDashboard?: () => void;
}

type ModuleView = 'dranefs' | 'lots' | 'inter';
type DranefFilterMode = 'all' | DranefWorkStatus | 'actives' | 'avec_inter';
type LotFilterMode =
  | 'all'
  | 'restant_pos'
  | 'en_cours'
  | 'critique'
  | 'epuise'
  | 'intact'
  | 'inter_dranef';

type DranefSortField =
  | 'dranef'
  | 'besoinPF'
  | 'stockReceptionne'
  | 'totalAllouePF'
  | 'qteReserveeDefinitive'
  | 'stockRestantAvantEpuisement'
  | 'tauxConsommationStock'
  | 'lastActivityAt';

type LotSortField =
  | 'dranefOwner'
  | 'pepiniere'
  | 'essence'
  | 'qteReceptionnee'
  | 'qteAlloueePF'
  | 'qteReserveeDefinitive'
  | 'stockRestant'
  | 'tauxConsommation';

function fmt(n: number | null | undefined): string {
  return (Number(n) || 0).toLocaleString('fr-FR');
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = iso.slice(0, 10);
  const parts = d.split('-');
  if (parts.length !== 3) return d;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function shortDranef(name: string): string {
  return name
    .replace('Tanger-Tétouan-Al Hoceïma', 'Tanger-Tétouan')
    .replace('Grand Casablanca-Settat', 'Casablanca-Settat')
    .replace('Béni Mellal-Khénifra', 'Béni Mellal-Kh.')
    .replace('Laâyoune-Sakia El Hamra', 'Laâyoune-Sakia')
    .replace('Dakhla-Oued Ed-Dahab', 'Dakhla-Oued')
    .replace('Rabat-Salé-Kénitra', 'Rabat-Salé-K.')
    .replace('Guelmim-Oued Noun', 'Guelmim-Oued N.');
}

function getWorkStatusMeta(status: DranefWorkStatus): {
  label: string;
  className: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (status) {
    case 'actif_valide':
      return {
        label: 'Actif · validé',
        className: 'text-emerald-800',
        Icon: CheckCircle2,
      };
    case 'actif_en_cours':
      return {
        label: 'Actif · en cours',
        className: 'text-slate-800',
        Icon: Clock,
      };
    case 'demarrage_minimal':
      return {
        label: 'Démarrage minimal',
        className: 'text-amber-700',
        Icon: AlertCircle,
      };
    case 'non_demarre':
    default:
      return {
        label: 'Non démarré',
        className: 'text-rose-700',
        Icon: MinusCircle,
      };
  }
}

function getLotStatusMeta(status: LotEpuisementStatus): {
  label: string;
  textClass: string;
  barClass: string;
} {
  switch (status) {
    case 'epuise':
      return {
        label: 'Épuisé (0 restant)',
        textClass: 'text-rose-700 font-semibold',
        barClass: 'bg-rose-600',
      };
    case 'critique':
      return {
        label: 'Critique (<15%)',
        textClass: 'text-amber-700 font-semibold',
        barClass: 'bg-amber-500',
      };
    case 'en_cours':
      return {
        label: 'En cours',
        textClass: 'text-emerald-800 font-medium',
        barClass: 'bg-emerald-600',
      };
    case 'intact':
    default:
      return {
        label: 'Intact (100% dispo)',
        textClass: 'text-slate-500',
        barClass: 'bg-slate-300',
      };
  }
}

export const StockPerequationModule: React.FC<StockPerequationModuleProps> = ({
  syncVersion = 0,
  onBackToDashboard,
}) => {
  const [data, setData] = useState<StockPerequationApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<ModuleView>('dranefs');

  // DRANEF view filters & sort
  const [dranefFilter, setDranefFilter] = useState<DranefFilterMode>('all');
  const [dranefSearch, setDranefSearch] = useState<string>('');
  const [dranefSortField, setDranefSortField] = useState<DranefSortField>('totalAllouePF');
  const [dranefSortDir, setDranefSortDir] = useState<'asc' | 'desc'>('desc');

  // Lots view filters & sort
  const [lotFilter, setLotFilter] = useState<LotFilterMode>('all');
  const [lotSearch, setLotSearch] = useState<string>('');
  const [lotDranefOwner, setLotDranefOwner] = useState<string>('all');
  const [lotDranefBenef, setLotDranefBenef] = useState<string>('all');
  const [lotCampagne, setLotCampagne] = useState<string>('all');
  const [lotEssence, setLotEssence] = useState<string>('all');
  const [lotPepiniere, setLotPepiniere] = useState<string>('all');
  const [lotSortField, setLotSortField] = useState<LotSortField>('stockRestant');
  const [lotSortDir, setLotSortDir] = useState<'asc' | 'desc'>('desc');

  const fetchData = async (force = false) => {
    try {
      if (force) setSyncing(true);
      else setLoading(true);
      setError(null);
      const url = force
        ? '/api/drrce/stock-perequation/sync'
        : '/api/drrce/stock-perequation';
      const res = await fetch(url, { method: force ? 'POST' : 'GET' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Impossible de charger les données.');
      }
      setData(json);
    } catch (e: any) {
      setError(e?.message || 'Erreur de chargement du suivi Péréquation Définitive.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchData(false);
  }, [syncVersion]);

  const dranefs = data?.dranefs || [];
  const lots = data?.lots || [];
  const interFlows = data?.interDranefFlows || [];
  const summary = data?.summary;

  // Distinct dropdown values for Lots view
  const ownerOptions = useMemo(
    () => Array.from(new Set(lots.map((l) => l.dranefOwner))).filter(Boolean).sort(),
    [lots]
  );
  const benefOptions = useMemo(
    () => Array.from(new Set(lots.flatMap((l) => l.beneficiaires))).filter(Boolean).sort(),
    [lots]
  );
  const essenceOptions = useMemo(
    () => Array.from(new Set(lots.map((l) => l.essence))).filter(Boolean).sort(),
    [lots]
  );
  const pepiniereOptions = useMemo(() => {
    const base =
      lotDranefOwner === 'all' ? lots : lots.filter((l) => l.dranefOwner === lotDranefOwner);
    return Array.from(new Set(base.map((l) => l.pepiniere))).filter(Boolean).sort();
  }, [lots, lotDranefOwner]);

  // Filtered DRANEF rows
  const filteredDranefs = useMemo(() => {
    return dranefs
      .filter((d) => {
        if (dranefFilter === 'actives' && d.totalAllouePF <= 0) return false;
        if (dranefFilter === 'avec_inter' && d.stockAlloueInterRecu <= 0 && d.stockAlloueInterCede <= 0) {
          return false;
        }
        if (
          ['actif_valide', 'actif_en_cours', 'demarrage_minimal', 'non_demarre'].includes(
            dranefFilter
          ) &&
          d.workStatus !== dranefFilter
        ) {
          return false;
        }
        if (dranefSearch.trim()) {
          const q = dranefSearch.toLowerCase();
          return (
            d.dranef.toLowerCase().includes(q) ||
            (d.dossierCode || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const va = a[dranefSortField];
        const vb = b[dranefSortField];
        if (typeof va === 'string' || typeof vb === 'string') {
          const sa = String(va || '');
          const sb = String(vb || '');
          return dranefSortDir === 'asc' ? sa.localeCompare(sb) : sb.localeCompare(sa);
        }
        const na = Number(va) || 0;
        const nb = Number(vb) || 0;
        return dranefSortDir === 'asc' ? na - nb : nb - na;
      });
  }, [dranefs, dranefFilter, dranefSearch, dranefSortField, dranefSortDir]);

  const dranefTotals = useMemo(() => {
    return filteredDranefs.reduce(
      (acc, d) => {
        acc.besoinPF += d.besoinPF;
        acc.stockReceptionne += d.stockReceptionne;
        acc.stockAllouePropre += d.stockAllouePropre;
        acc.stockAlloueInterRecu += d.stockAlloueInterRecu;
        acc.totalAllouePF += d.totalAllouePF;
        acc.qteReserveeDefinitive += d.qteReserveeDefinitive;
        acc.stockRestant += d.stockRestantAvantEpuisement;
        acc.lotsEpuises += d.lotsEpuises;
        acc.lotsCritiques += d.lotsCritiques;
        acc.lotsEnCours += d.lotsEnCours;
        acc.lotsIntacts += d.lotsIntacts;
        return acc;
      },
      {
        besoinPF: 0,
        stockReceptionne: 0,
        stockAllouePropre: 0,
        stockAlloueInterRecu: 0,
        totalAllouePF: 0,
        qteReserveeDefinitive: 0,
        stockRestant: 0,
        lotsEpuises: 0,
        lotsCritiques: 0,
        lotsEnCours: 0,
        lotsIntacts: 0,
      }
    );
  }, [filteredDranefs]);

  // Filtered lot rows
  const filteredLots = useMemo(() => {
    return lots
      .filter((l) => {
        if (lotFilter === 'restant_pos' && l.stockRestant <= 0) return false;
        if (lotFilter === 'en_cours' && l.lotStatus !== 'en_cours') return false;
        if (lotFilter === 'critique' && l.lotStatus !== 'critique') return false;
        if (lotFilter === 'epuise' && l.lotStatus !== 'epuise') return false;
        if (lotFilter === 'intact' && l.lotStatus !== 'intact') return false;
        if (lotFilter === 'inter_dranef' && !l.isInterDranef) return false;
        if (lotDranefOwner !== 'all' && l.dranefOwner !== lotDranefOwner) return false;
        if (lotDranefBenef !== 'all' && !l.beneficiaires.includes(lotDranefBenef)) return false;
        if (lotCampagne !== 'all' && l.campagne !== lotCampagne) return false;
        if (lotEssence !== 'all' && l.essence !== lotEssence) return false;
        if (lotPepiniere !== 'all' && l.pepiniere !== lotPepiniere) return false;
        if (lotSearch.trim()) {
          const q = lotSearch.toLowerCase();
          return (
            l.identifiantStock.toLowerCase().includes(q) ||
            l.pepiniere.toLowerCase().includes(q) ||
            l.essence.toLowerCase().includes(q) ||
            l.marche.toLowerCase().includes(q) ||
            l.dranefOwner.toLowerCase().includes(q) ||
            l.beneficiaires.some((b) => b.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => {
        const va = a[lotSortField];
        const vb = b[lotSortField];
        if (typeof va === 'string' && typeof vb === 'string') {
          return lotSortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
        }
        return lotSortDir === 'asc'
          ? (Number(va) || 0) - (Number(vb) || 0)
          : (Number(vb) || 0) - (Number(va) || 0);
      });
  }, [
    lots,
    lotFilter,
    lotDranefOwner,
    lotDranefBenef,
    lotCampagne,
    lotEssence,
    lotPepiniere,
    lotSearch,
    lotSortField,
    lotSortDir,
  ]);

  const lotTotals = useMemo(() => {
    return filteredLots.reduce(
      (acc, l) => {
        acc.rec += l.qteReceptionnee;
        acc.alloue += l.qteAlloueePF;
        acc.resDef += l.qteReserveeDefinitive;
        acc.restant += l.stockRestant;
        return acc;
      },
      { rec: 0, alloue: 0, resDef: 0, restant: 0 }
    );
  }, [filteredLots]);

  const chartData = useMemo(() => {
    return [...dranefs]
      .sort((a, b) => b.stockReceptionne - a.stockReceptionne)
      .map((d) => ({
        name: shortDranef(d.dranef),
        fullName: d.dranef,
        alloue: d.totalAllouePF,
        restant: d.stockRestantAvantEpuisement,
        rec: d.stockReceptionne,
        taux: d.tauxConsommationStock,
      }));
  }, [dranefs]);

  const handleSortDranef = (field: DranefSortField) => {
    if (dranefSortField === field) {
      setDranefSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setDranefSortField(field);
      setDranefSortDir(field === 'dranef' ? 'asc' : 'desc');
    }
  };

  const handleSortLot = (field: LotSortField) => {
    if (lotSortField === field) {
      setLotSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setLotSortField(field);
      setLotSortDir(['dranefOwner', 'pepiniere', 'essence'].includes(field) ? 'asc' : 'desc');
    }
  };

  const handleDrillDranefLots = (d: DranefPereqActivity) => {
    setLotDranefOwner(d.dranef);
    setLotDranefBenef('all');
    setLotFilter('all');
    setLotPepiniere('all');
    setView('lots');
  };

  const handleExportExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    const dranefSheet = dranefs.map((d) => ({
      DRANEF: d.dranef,
      'Dossier PF': d.dossierCode || '-',
      'État dossier': d.dossierEtat || '-',
      Statut: getWorkStatusMeta(d.workStatus).label,
      'Lignes allouées': d.lignesAllouees,
      'Lignes total': d.lignesTotal,
      'Besoin PF': d.besoinPF,
      'Stock réceptionné (lots)': d.stockReceptionne,
      'Alloué propre DRANEF': d.stockAllouePropre,
      'Alloué inter-DRANEF reçu': d.stockAlloueInterRecu,
      'Cédé inter-DRANEF': d.stockAlloueInterCede,
      'Total alloué PF': d.totalAllouePF,
      'Réservé définitif (BE)': d.qteReserveeDefinitive,
      'Stock restant avant épuisement': d.stockRestantAvantEpuisement,
      'Taux utilisation stock (%)': d.tauxConsommationStock,
      'Lots épuisés': d.lotsEpuises,
      'Lots critiques (<15%)': d.lotsCritiques,
      'Lots en cours': d.lotsEnCours,
      'Lots intacts': d.lotsIntacts,
      'Dernière activité': fmtDate(d.lastActivityAt),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dranefSheet), 'Synthèse DRANEF');

    const lotsSheet = lots.map((l) => ({
      'Identifiant lot': l.identifiantStock,
      Campagne: `CP-${l.campagne}`,
      'DRANEF propriétaire': l.dranefOwner,
      Pépinière: l.pepiniere,
      Essence: l.essence,
      Marché: l.marche,
      Réceptionné: l.qteReceptionnee,
      'Alloué PF': l.qteAlloueePF,
      'Réservé définitif (BE)': l.qteReserveeDefinitive,
      'Sorti (BS)': l.qteLivree,
      'Stock restant avant épuisement': l.stockRestant,
      'Consommation (%)': l.tauxConsommation,
      État: getLotStatusMeta(l.lotStatus).label,
      'Inter-DRANEF': l.isInterDranef ? 'Oui' : 'Non',
      'DRANEF(s) bénéficiaire(s)': l.beneficiaires.join(', ') || '-',
      'Dernière activité': fmtDate(l.lastActivityAt),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lotsSheet), 'Lots Stock Restant');

    const interSheet = interFlows.map((f) => ({
      'Identifiant lot': f.identifiantStock,
      Campagne: `CP-${f.campagne}`,
      Essence: f.essence,
      'Pépinière source': f.pepiniere,
      'DRANEF source': f.dranefSource,
      'DRANEF bénéficiaire': f.dranefBeneficiaire,
      'Dossier PF': f.dossierCode,
      'Quantité allouée': f.qteAllouee,
      'Stock réceptionné lot': f.qteReceptionneeLot,
      'Stock restant lot': f.stockRestantLot,
      'Réservé définitif lot': f.qteReserveeDefinitiveLot,
      'Dernière activité': fmtDate(f.lastActivityAt),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(interSheet), 'Flux Inter-DRANEF');

    XLSX.writeFile(wb, `activite_pf_stock_restant_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportCSV = () => {
    const rows =
      view === 'lots'
        ? filteredLots.map((l) => [
            l.identifiantStock,
            `CP-${l.campagne}`,
            l.dranefOwner,
            l.pepiniere,
            l.essence,
            l.qteReceptionnee,
            l.qteAlloueePF,
            l.qteReserveeDefinitive,
            l.stockRestant,
            `${l.tauxConsommation}%`,
            getLotStatusMeta(l.lotStatus).label,
            l.beneficiaires.join(' / '),
          ])
        : filteredDranefs.map((d) => [
            d.dranef,
            d.dossierCode || '-',
            getWorkStatusMeta(d.workStatus).label,
            d.besoinPF,
            d.stockReceptionne,
            d.stockAllouePropre,
            d.stockAlloueInterRecu,
            d.totalAllouePF,
            d.qteReserveeDefinitive,
            d.stockRestantAvantEpuisement,
            `${d.tauxConsommationStock}%`,
            fmtDate(d.lastActivityAt),
          ]);

    const header =
      view === 'lots'
        ? [
            'Lot',
            'Campagne',
            'DRANEF source',
            'Pépinière',
            'Essence',
            'Réceptionné',
            'Alloué PF',
            'Réservé déf.',
            'Stock restant',
            '% Conso',
            'État',
            'Bénéficiaires',
          ]
        : [
            'DRANEF',
            'Dossier PF',
            'Statut',
            'Besoin PF',
            'Stock réceptionné',
            'Alloué propre',
            'Inter-DRANEF reçu',
            'Total alloué',
            'Réservé déf.',
            'Stock restant',
            '% Utilisé',
            'Dernière activité',
          ];

    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activite_pf_${view}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            {onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Retour
              </button>
            )}
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Activité Péréquation Définitive &amp; Stock restant avant épuisement
            </h2>
          </div>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            <span>Suivi des DRANEFs ayant alloué sur stock disponible</span>
            <span aria-hidden="true">·</span>
            <span>Lots CStockEssence rapprochés des lignes CPerequationFinale</span>
            {data?.lastUpdated && (
              <>
                <span aria-hidden="true">·</span>
                <span>Mis à jour le {fmtDate(data.lastUpdated)}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={syncing || loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Actualisation...' : 'Actualiser EspoCRM'}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            CSV
          </button>
        </div>
      </div>

      {/* Loading / Error States */}
      {loading && !data && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-20 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
          <div className="h-64 bg-slate-100 rounded-lg animate-pulse" />
        </div>
      )}

      {error && (
        <div className="bg-white rounded-xl border border-rose-200 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchData(true)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 whitespace-nowrap shrink-0"
          >
            Réessayer
          </button>
        </div>
      )}

      {summary && (
        <>
          {/* KPI Strip (single elevation, flat border, tabular numerals) */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-medium text-slate-500">DRANEFs actives</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {summary.dranefsActives} / {summary.totalDranefs}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {summary.dranefsValidees} validées · {summary.dranefsEnCours} en cours ·{' '}
                {summary.dranefsNonDemarrees} à 0
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-medium text-slate-500">Stock réceptionné</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {fmt(summary.totalStockReceptionne)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {summary.totalLots} lots mobilisables
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-medium text-slate-500">Alloué en PF</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-800">
                {fmt(summary.totalAllouePF)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                {summary.tauxConsommationGlobal.toFixed(1)}% du stock réceptionné
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-medium text-slate-500">Stock restant dispo</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-800">
                {fmt(summary.totalStockRestant)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">Avant épuisement des lots</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-medium text-slate-500">État des lots</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {summary.lotsEpuises} ép. / {summary.lotsCritiques} crit.
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {summary.lotsEnCours} en cours · {summary.lotsIntacts} intacts
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-medium text-slate-500">Flux inter-DRANEF</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {fmt(summary.totalAlloueInterDranef)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {interFlows.length} lot(s) partagé(s)
              </div>
            </div>
          </div>

          {/* Segmented View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setView('dranefs')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  view === 'dranefs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Synthèse par DRANEF ({dranefs.length})
              </button>
              <button
                type="button"
                onClick={() => setView('lots')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  view === 'lots'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Lots &amp; Stock restant ({lots.length})
              </button>
              <button
                type="button"
                onClick={() => setView('inter')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  view === 'inter'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Graphique &amp; Flux inter-DRANEF ({interFlows.length})
              </button>
            </div>

            <div className="text-xs text-slate-500">
              Réservé définitif (BE) :{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {fmt(summary.totalReserveeDefinitive)}
              </span>
              <span className="mx-2 text-slate-300">·</span>
              Sorti physique (BS) :{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {fmt(summary.totalLivree)}
              </span>
            </div>
          </div>

          {/* VIEW 1: SYNTHESE PAR DRANEF */}
          {view === 'dranefs' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', `Toutes (${dranefs.length})`],
                      ['actives', `Actives (${summary.dranefsActives})`],
                      ['actif_valide', `Validées (${summary.dranefsValidees})`],
                      ['actif_en_cours', `En cours (${summary.dranefsEnCours})`],
                      ['demarrage_minimal', `Minimales (${summary.dranefsMinimales})`],
                      ['non_demarre', `Non démarrées (${summary.dranefsNonDemarrees})`],
                      ['avec_inter', 'Avec inter-DRANEF'],
                    ] as [DranefFilterMode, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDranefFilter(key)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        dranefFilter === key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={dranefSearch}
                    onChange={(e) => setDranefSearch(e.target.value)}
                    placeholder="Rechercher DRANEF ou code PF..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-500 w-56"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-800 text-white divide-x divide-slate-700/60 font-semibold">
                      <th
                        onClick={() => handleSortDranef('dranef')}
                        className="py-3 px-4 min-w-[200px] cursor-pointer hover:bg-slate-700 select-none"
                      >
                        <div className="flex items-center gap-1">
                          <span>DRANEF &amp; Dossier PF</span>
                          {dranefSortField === 'dranef' &&
                            (dranefSortDir === 'asc' ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            ))}
                        </div>
                      </th>
                      <th className="py-3 px-3 min-w-[140px]">Statut de travail</th>
                      <th
                        onClick={() => handleSortDranef('besoinPF')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Besoin PF
                      </th>
                      <th
                        onClick={() => handleSortDranef('stockReceptionne')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Stock réceptionné
                      </th>
                      <th
                        onClick={() => handleSortDranef('totalAllouePF')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Alloué en PF
                      </th>
                      <th
                        onClick={() => handleSortDranef('qteReserveeDefinitive')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Réservé déf. (BE)
                      </th>
                      <th
                        onClick={() => handleSortDranef('stockRestantAvantEpuisement')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Stock restant
                      </th>
                      <th
                        onClick={() => handleSortDranef('tauxConsommationStock')}
                        className="py-3 px-3 min-w-[150px] cursor-pointer hover:bg-slate-700 select-none"
                      >
                        Consommation du stock
                      </th>
                      <th className="py-3 px-3 min-w-[135px]">Lots (ép. / crit. / int.)</th>
                      <th
                        onClick={() => handleSortDranef('lastActivityAt')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Dernière activité
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredDranefs.map((d, idx) => {
                      const st = getWorkStatusMeta(d.workStatus);
                      const StatusIcon = st.Icon;
                      return (
                        <tr
                          key={d.dranef}
                          onClick={() => handleDrillDranefLots(d)}
                          className={`cursor-pointer hover:bg-slate-100/70 transition-colors ${
                            idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'
                          }`}
                        >
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-900">{d.dranef}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              <span>{d.dossierCode || 'Aucun dossier'}</span>
                              {d.lignesTotal > 0 && (
                                <>
                                  <span className="mx-1.5 text-slate-300">·</span>
                                  <span className="font-mono tabular-nums">
                                    {d.lignesAllouees}/{d.lignesTotal} lignes
                                  </span>
                                </>
                              )}
                            </div>
                          </td>

                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className={`inline-flex items-center gap-1.5 font-medium ${st.className}`}>
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{st.label}</span>
                            </div>
                            {d.lotsMobilisesAnterieurs > 0 && (
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {d.lotsMobilisesAnterieurs} lot(s) antérieur(s)
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {fmt(d.besoinPF)}
                          </td>

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {fmt(d.stockReceptionne)}
                          </td>

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            <div className="font-semibold text-emerald-800">{fmt(d.totalAllouePF)}</div>
                            {d.stockAlloueInterRecu > 0 && (
                              <div className="text-[10px] text-slate-500">
                                dont +{fmt(d.stockAlloueInterRecu)} inter-DR
                              </div>
                            )}
                            {d.stockAlloueInterCede > 0 && (
                              <div className="text-[10px] text-slate-500">
                                −{fmt(d.stockAlloueInterCede)} cédé
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {fmt(d.qteReserveeDefinitive)}
                          </td>

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums bg-amber-50/40">
                            <span className="font-bold text-amber-900">
                              {fmt(d.stockRestantAvantEpuisement)}
                            </span>
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                              <span className="text-slate-800 font-semibold">
                                {d.tauxConsommationStock.toFixed(1)}%
                              </span>
                              <span className="text-slate-400">
                                {d.stockReceptionne > 0
                                  ? `${(100 - d.tauxConsommationStock).toFixed(1)}% dispo`
                                  : '—'}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  d.tauxConsommationStock >= 99.9
                                    ? 'bg-rose-600'
                                    : d.tauxConsommationStock >= 85
                                    ? 'bg-amber-500'
                                    : d.tauxConsommationStock > 0
                                    ? 'bg-emerald-600'
                                    : 'bg-slate-200'
                                }`}
                                style={{ width: `${Math.min(100, d.tauxConsommationStock)}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-2.5 px-3 text-[11px] font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {d.lotsTotal === 0 ? (
                              <span className="text-slate-400">0 lot</span>
                            ) : (
                              <>
                                <span className={d.lotsEpuises > 0 ? 'text-rose-700 font-semibold' : ''}>
                                  {d.lotsEpuises} ép.
                                </span>
                                <span className="mx-1 text-slate-300">·</span>
                                <span className={d.lotsCritiques > 0 ? 'text-amber-700 font-semibold' : ''}>
                                  {d.lotsCritiques} crit.
                                </span>
                                <span className="mx-1 text-slate-300">·</span>
                                <span>{d.lotsIntacts} int.</span>
                              </>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {fmtDate(d.lastActivityAt)}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredDranefs.length === 0 && (
                      <tr>
                        <td colSpan={10} className="py-10 text-center text-slate-500">
                          Aucune DRANEF ne correspond aux filtres sélectionnés.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-800 text-white font-semibold divide-x divide-slate-700/60">
                      <td colSpan={2} className="py-3 px-4 text-left">
                        Total ({filteredDranefs.length} DRANEFs)
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {fmt(dranefTotals.besoinPF)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {fmt(dranefTotals.stockReceptionne)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-200">
                        {fmt(dranefTotals.totalAllouePF)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {fmt(dranefTotals.qteReserveeDefinitive)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-300">
                        {fmt(dranefTotals.stockRestant)}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-[11px]">
                        {dranefTotals.stockReceptionne > 0
                          ? `${((dranefTotals.totalAllouePF / dranefTotals.stockReceptionne) * 100).toFixed(1)}%`
                          : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-[11px]">
                        {dranefTotals.lotsEpuises} ép. · {dranefTotals.lotsCritiques} crit. ·{' '}
                        {dranefTotals.lotsIntacts} int.
                      </td>
                      <td className="py-3 px-3 text-right">—</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Stock restant avant épuisement = Stock réceptionné sur les lots propres − Quantité allouée en Péréquation Définitive.
                </span>
                <span>Cliquez sur une DRANEF pour afficher ses lots.</span>
              </div>
            </div>
          )}

          {/* VIEW 2: LOTS & STOCK RESTANT */}
          {view === 'lots' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50/60 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', `Tous (${lots.length})`],
                      ['restant_pos', 'Avec stock restant'],
                      ['en_cours', `En cours (${summary.lotsEnCours})`],
                      ['critique', `Critiques <15% (${summary.lotsCritiques})`],
                      ['epuise', `Épuisés (${summary.lotsEpuises})`],
                      ['intact', `Intacts (${summary.lotsIntacts})`],
                      ['inter_dranef', `Inter-DRANEF (${interFlows.length})`],
                    ] as [LotFilterMode, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLotFilter(key)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        lotFilter === key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={lotSearch}
                      onChange={(e) => setLotSearch(e.target.value)}
                      placeholder="Lot, essence, pépinière, marché..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-500 w-56"
                    />
                  </div>

                  <select
                    value={lotDranefOwner}
                    onChange={(e) => {
                      setLotDranefOwner(e.target.value);
                      setLotPepiniere('all');
                    }}
                    className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                  >
                    <option value="all">DRANEF propriétaire : Toutes</option>
                    {ownerOptions.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>

                  <select
                    value={lotDranefBenef}
                    onChange={(e) => setLotDranefBenef(e.target.value)}
                    className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                  >
                    <option value="all">Bénéficiaire PF : Toutes</option>
                    {benefOptions.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>

                  <select
                    value={lotCampagne}
                    onChange={(e) => setLotCampagne(e.target.value)}
                    className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                  >
                    <option value="all">Campagne : Toutes</option>
                    {summary.campagnesDisponibles.map((c) => (
                      <option key={c} value={c}>
                        CP-{c}
                      </option>
                    ))}
                  </select>

                  <select
                    value={lotPepiniere}
                    onChange={(e) => setLotPepiniere(e.target.value)}
                    className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                  >
                    <option value="all">Pépinière : Toutes</option>
                    {pepiniereOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>

                  <select
                    value={lotEssence}
                    onChange={(e) => setLotEssence(e.target.value)}
                    className="py-1.5 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 max-w-[200px]"
                  >
                    <option value="all">Essence : Toutes</option>
                    {essenceOptions.map((es) => (
                      <option key={es} value={es}>
                        {es}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-800 text-white divide-x divide-slate-700/60 font-semibold">
                      <th className="py-3 px-3 min-w-[210px]">Lot &amp; Campagne</th>
                      <th
                        onClick={() => handleSortLot('dranefOwner')}
                        className="py-3 px-3 cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        DRANEF source
                      </th>
                      <th
                        onClick={() => handleSortLot('pepiniere')}
                        className="py-3 px-3 cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Pépinière
                      </th>
                      <th
                        onClick={() => handleSortLot('essence')}
                        className="py-3 px-3 cursor-pointer hover:bg-slate-700 select-none"
                      >
                        Essence
                      </th>
                      <th
                        onClick={() => handleSortLot('qteReceptionnee')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Réceptionné
                      </th>
                      <th
                        onClick={() => handleSortLot('qteAlloueePF')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Alloué PF
                      </th>
                      <th
                        onClick={() => handleSortLot('qteReserveeDefinitive')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Réservé déf.
                      </th>
                      <th
                        onClick={() => handleSortLot('stockRestant')}
                        className="py-3 px-3 text-right cursor-pointer hover:bg-slate-700 select-none whitespace-nowrap"
                      >
                        Stock restant
                      </th>
                      <th
                        onClick={() => handleSortLot('tauxConsommation')}
                        className="py-3 px-3 min-w-[130px] cursor-pointer hover:bg-slate-700 select-none"
                      >
                        État &amp; % conso
                      </th>
                      <th className="py-3 px-3 min-w-[155px]">Bénéficiaire(s) PF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredLots.map((l: StockLotRow, idx: number) => {
                      const lm = getLotStatusMeta(l.lotStatus);
                      return (
                        <tr
                          key={l.id}
                          className={`hover:bg-slate-50 ${idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'}`}
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-mono text-[11px] font-medium text-slate-900 break-all">
                              {l.identifiantStock}
                            </div>
                            <div className="text-[10.5px] text-slate-500 mt-0.5">
                              CP-{l.campagne}
                              <span className="mx-1 text-slate-300">·</span>
                              {l.marche}
                              {l.nbLignesPF > 0 && (
                                <>
                                  <span className="mx-1 text-slate-300">·</span>
                                  {l.nbLignesPF} ligne(s)
                                </>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 whitespace-nowrap">
                            {l.dranefOwner}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            {l.pepiniere}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800">{l.essence}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {fmt(l.qteReceptionnee)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-800">
                            {fmt(l.qteAlloueePF)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {fmt(l.qteReserveeDefinitive)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-900 bg-amber-50/40">
                            {fmt(l.stockRestant)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className={lm.textClass}>{lm.label}</span>
                              <span className="font-mono tabular-nums text-slate-600">
                                {l.tauxConsommation.toFixed(0)}%
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${lm.barClass}`}
                                style={{ width: `${Math.min(100, l.tauxConsommation)}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-700">
                            {l.beneficiaires.length === 0 ? (
                              <span className="text-slate-400">Non alloué</span>
                            ) : (
                              <div>
                                <div>{l.beneficiaires.join(', ')}</div>
                                {l.isInterDranef && (
                                  <div className="text-[10px] font-semibold text-rose-700 mt-0.5">
                                    Allocation inter-DRANEF
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredLots.length === 0 && (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-slate-500">
                          <Package className="w-6 h-6 mx-auto text-slate-400 mb-2" />
                          <p>Aucun lot de stock ne correspond à vos filtres.</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-800 text-white font-semibold divide-x divide-slate-700/60">
                      <td colSpan={4} className="py-3 px-4">
                        Total ({filteredLots.length} lots)
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {fmt(lotTotals.rec)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-200">
                        {fmt(lotTotals.alloue)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {fmt(lotTotals.resDef)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-300">
                        {fmt(lotTotals.restant)}
                      </td>
                      <td colSpan={2} className="py-3 px-3 font-mono tabular-nums text-[11px]">
                        {lotTotals.rec > 0
                          ? `${((lotTotals.alloue / lotTotals.rec) * 100).toFixed(1)}% consommé`
                          : '—'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* VIEW 3: GRAPHIQUE & FLUX INTER-DRANEF */}
          {view === 'inter' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="mb-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Alloué en Péréquation Définitive vs Stock restant avant épuisement par DRANEF
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Comparaison des volumes réceptionnés sur lots CStockEssence entre part déjà allouée et stock disponible restant.
                  </p>
                </div>
                <div className="h-[400px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 8, right: 24, left: 20, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        tickFormatter={(v) =>
                          v >= 1000000
                            ? `${(v / 1000000).toFixed(1)}M`
                            : v >= 1000
                            ? `${(v / 1000).toFixed(0)}k`
                            : String(v)
                        }
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={135}
                        tick={{ fontSize: 11, fill: '#1e293b' }}
                      />
                      <Tooltip
                        formatter={(value: any, name: any) => [fmt(Number(value)), name]}
                        contentStyle={{
                          borderRadius: '8px',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="alloue"
                        name="Alloué en PF"
                        stackId="a"
                        fill="#065f46"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="restant"
                        name="Stock restant avant épuisement"
                        stackId="a"
                        fill="#d97706"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50/60">
                  <h3 className="text-sm font-bold text-slate-900">
                    Allocations inter-DRANEF (stock restant puisé hors région)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Lots détenus par une DRANEF dont le reliquat a été alloué au profit d&apos;une autre DRANEF lors de la Péréquation Définitive.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-800 text-white divide-x divide-slate-700/60 font-semibold">
                        <th className="py-3 px-4">Lot source</th>
                        <th className="py-3 px-3">Flux DRANEF</th>
                        <th className="py-3 px-3">Pépinière &amp; Essence</th>
                        <th className="py-3 px-3">Dossier PF</th>
                        <th className="py-3 px-3 text-right">Alloué inter-DRANEF</th>
                        <th className="py-3 px-3 text-right">Réceptionné lot</th>
                        <th className="py-3 px-3 text-right">Stock restant lot</th>
                        <th className="py-3 px-3 text-right">Dernière activité</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {interFlows.map((f, idx) => (
                        <tr
                          key={`${f.stockId}-${f.dranefBeneficiaire}`}
                          className={idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'}
                        >
                          <td className="py-2.5 px-4">
                            <div className="font-mono text-[11px] font-medium text-slate-900">
                              {f.identifiantStock}
                            </div>
                            <div className="text-[10.5px] text-slate-500">
                              CP-{f.campagne} · {f.nbLignes} ligne(s)
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-medium text-slate-700">{f.dranefSource}</span>
                            <ArrowRight className="w-3 h-3 inline mx-1.5 text-slate-400" />
                            <span className="font-semibold text-emerald-800">
                              {f.dranefBeneficiaire}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="text-slate-800">{f.essence}</div>
                            <div className="text-[10.5px] text-slate-500">{f.pepiniere}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">
                            {f.dossierCode || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-800">
                            {fmt(f.qteAllouee)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {fmt(f.qteReceptionneeLot)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-amber-900 bg-amber-50/40">
                            {fmt(f.stockRestantLot)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {fmtDate(f.lastActivityAt)}
                          </td>
                        </tr>
                      ))}
                      {interFlows.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-500">
                            Aucune allocation inter-DRANEF enregistrée.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
