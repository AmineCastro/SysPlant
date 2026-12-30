import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  TableProperties,
  RefreshCw,
  FileSpreadsheet,
  Search,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  ArrowDown,
  X,
  RotateCcw,
  Layers,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { TcdLotRow, TcdEssencesApiResponse } from '../types/stockPerequation';
import { PerequationApiResponse, PerequationLigne } from '../types/perequation';
import { isUnsatisfiedLine, normKey } from '../utils/perequationOptimizer';
import { MultiSelectFilter, MultiSelectOption } from './MultiSelectFilter';

interface TcdEssencesModuleProps {
  syncVersion?: number;
}

type TableViewMode = 'grouped' | 'flat';
type TicketStatus = 'uncovered' | 'partial' | 'covered';

const CAMPAGNE_OPTIONS: MultiSelectOption[] = [
  { value: '2026', label: 'CP-2026' },
  { value: '2025', label: 'CP-2025 mobilisés' },
];

interface UnsatisfiedSpeciesTicket {
  essKey: string;
  essence: string;
  nbPerimetres: number;
  nbInsatisfait: number;
  nbPartiel: number;
  besoinTotal: number;
  alloueTotal: number;
  qteManquante: number;
  dranefs: string[];
  lines: PerequationLigne[];
  restePerequation: number;
  resteReception: number;
  sommeRestante: number;
  soldeNet: number;
  coveragePct: number;
  status: 'covered' | 'partial' | 'uncovered';
}

interface EssenceGroupRow {
  essKey: string;
  essence: string;
  nbLots: number;
  nbMarches: number;
  marchesList: string[];
  qteNotifiee: number;
  qteReceptionnee: number;
  qteAlloueePF: number;
  restePerequation: number;
  resteReception: number;
  sommeRestante: number;
  qteManquante: number;
  nbPerimetresUnsat: number;
  soldeNet: number;
  lots: TcdLotRow[];
}

function fmt(n: number | null | undefined): string {
  return (Number(n) || 0).toLocaleString('fr-FR');
}

export const TcdEssencesModule: React.FC<TcdEssencesModuleProps> = ({ syncVersion = 0 }) => {
  const ticketsSectionRef = useRef<HTMLDivElement | null>(null);
  const tcdSectionRef = useRef<HTMLDivElement | null>(null);

  const [tcdLots, setTcdLots] = useState<TcdLotRow[]>([]);
  const [pqLines, setPqLines] = useState<PerequationLigne[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [tableMode, setTableMode] = useState<TableViewMode>('grouped');
  const [selectedCampagnes, setSelectedCampagnes] = useState<string[]>([]);
  const [selectedDranefs, setSelectedDranefs] = useState<string[]>([]);
  const [selectedEssences, setSelectedEssences] = useState<string[]>([]);
  const [selectedMarches, setSelectedMarches] = useState<string[]>([]);
  const [onlyWithRest, setOnlyWithRest] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [selectedTicketStatuses, setSelectedTicketStatuses] = useState<TicketStatus[]>([]);
  const [ticketSearch, setTicketSearch] = useState<string>('');

  const [expandedEssences, setExpandedEssences] = useState<Record<string, boolean>>({});
  const [selectedTicket, setSelectedTicket] = useState<UnsatisfiedSpeciesTicket | null>(null);

  const loadData = async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const [tcdRes, pqRes] = await Promise.all([
        fetch(forceRefresh ? '/api/drrce/tcd-essences?refresh=true' : '/api/drrce/tcd-essences'),
        fetch(forceRefresh ? '/api/drrce/perequations?refresh=true' : '/api/drrce/perequations'),
      ]);
      if (!tcdRes.ok) throw new Error('Impossible de charger les données de marchés et stocks par essence.');
      const tcdJson: TcdEssencesApiResponse = await tcdRes.json();
      setTcdLots(Array.isArray(tcdJson.tcdLots) ? tcdJson.tcdLots : []);
      setLastUpdated(tcdJson.lastUpdated || null);

      if (pqRes.ok) {
        const pqJson: PerequationApiResponse = await pqRes.json();
        const lines2026 = (pqJson.lines || []).filter(
          (l) => !l.campagne || l.campagne === '2026' || l.campagne === 'CP-2026'
        );
        setPqLines(lines2026.length > 0 ? lines2026 : pqJson.lines || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Erreur lors du chargement des données.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, [syncVersion]);

  // Filter options
  const dranefOptions = useMemo<MultiSelectOption[]>(
    () =>
      Array.from(new Set(tcdLots.map((l) => l.dranefOwner).filter(Boolean)))
        .sort()
        .map((dr) => ({ value: dr, label: dr })),
    [tcdLots]
  );

  const marcheOptions = useMemo<MultiSelectOption[]>(() => {
    const base =
      selectedDranefs.length === 0
        ? tcdLots
        : tcdLots.filter((l) => selectedDranefs.includes(l.dranefOwner));
    const vals = new Set<string>(base.map((l) => l.marche).filter(Boolean));
    for (const m of selectedMarches) vals.add(m);
    return Array.from(vals)
      .sort()
      .map((m) => ({ value: m, label: m }));
  }, [tcdLots, selectedDranefs, selectedMarches]);

  const essenceOptions = useMemo<MultiSelectOption[]>(() => {
    const names = new Map<string, string>();
    for (const l of tcdLots) {
      if (l.essence) names.set(normKey(l.essence), l.essence);
    }
    for (const p of pqLines) {
      if (p.essence && !names.has(normKey(p.essence))) names.set(normKey(p.essence), p.essence);
    }
    return Array.from(names.entries())
      .map(([value, label]) => ({ value, label, italic: true }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }, [tcdLots, pqLines]);

  // Filtered lots for TDC
  const filteredLots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tcdLots.filter((l) => {
      if (selectedCampagnes.length > 0 && !selectedCampagnes.includes(l.campagne)) return false;
      if (selectedDranefs.length > 0 && !selectedDranefs.includes(l.dranefOwner)) return false;
      if (selectedMarches.length > 0 && !selectedMarches.includes(l.marche)) return false;
      if (selectedEssences.length > 0 && !selectedEssences.includes(normKey(l.essence))) return false;
      if (onlyWithRest && l.sommeRestante <= 0) return false;
      if (q) {
        const hay = `${l.essence} ${l.marche} ${l.dranefOwner} ${l.pepiniere} ${l.identifiantStock}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tcdLots, selectedCampagnes, selectedDranefs, selectedMarches, selectedEssences, onlyWithRest, search]);

  // Supply totals per species (from ALL lots matching campagne filter, for Ticket comparison)
  const supplyByEssKeyAll = useMemo(() => {
    const map = new Map<
      string,
      { restePerequation: number; resteReception: number; sommeRestante: number }
    >();
    for (const l of tcdLots) {
      if (selectedCampagnes.length > 0 && !selectedCampagnes.includes(l.campagne)) continue;
      const k = normKey(l.essence);
      if (!map.has(k)) {
        map.set(k, { restePerequation: 0, resteReception: 0, sommeRestante: 0 });
      }
      const entry = map.get(k)!;
      entry.restePerequation += l.restePerequation;
      entry.resteReception += l.resteReception;
      entry.sommeRestante += l.sommeRestante;
    }
    return map;
  }, [tcdLots, selectedCampagnes]);

  // Unsatisfied needs grouped by species (for Tickets & TCD comparison column)
  const unsatisfiedTicketsAll = useMemo<UnsatisfiedSpeciesTicket[]>(() => {
    const map = new Map<
      string,
      {
        essence: string;
        nbInsatisfait: number;
        nbPartiel: number;
        besoinTotal: number;
        alloueTotal: number;
        qteManquante: number;
        dranefs: Set<string>;
        lines: PerequationLigne[];
      }
    >();

    for (const line of pqLines) {
      if (!isUnsatisfiedLine(line)) continue;
      const missing =
        (Number(line.qteManquante) || 0) > 0
          ? Number(line.qteManquante)
          : Math.max(0, (Number(line.qteBesoinReel || line.besoinInitial) || 0) - (Number(line.qteAllouee) || 0));
      if (missing <= 0) continue;

      const k = normKey(line.essence);
      if (!map.has(k)) {
        map.set(k, {
          essence: line.essence || 'Essence non renseignée',
          nbInsatisfait: 0,
          nbPartiel: 0,
          besoinTotal: 0,
          alloueTotal: 0,
          qteManquante: 0,
          dranefs: new Set(),
          lines: [],
        });
      }
      const entry = map.get(k)!;
      if (/partiel/i.test(line.etat || '')) entry.nbPartiel++;
      else entry.nbInsatisfait++;
      entry.besoinTotal += Number(line.besoinInitial) || 0;
      entry.alloueTotal += Number(line.qteAllouee) || 0;
      entry.qteManquante += missing;
      if (line.dranef) entry.dranefs.add(line.dranef);
      entry.lines.push(line);
    }

    return Array.from(map.entries())
      .map(([essKey, g]) => {
        const sup = supplyByEssKeyAll.get(essKey) || {
          restePerequation: 0,
          resteReception: 0,
          sommeRestante: 0,
        };
        const soldeNet = sup.sommeRestante - g.qteManquante;
        const coveragePct =
          g.qteManquante > 0
            ? Math.min(100, Math.round((sup.sommeRestante / g.qteManquante) * 1000) / 10)
            : 100;
        const status: 'covered' | 'partial' | 'uncovered' =
          sup.sommeRestante >= g.qteManquante
            ? 'covered'
            : sup.sommeRestante > 0
            ? 'partial'
            : 'uncovered';
        return {
          essKey,
          essence: g.essence,
          nbPerimetres: g.lines.length,
          nbInsatisfait: g.nbInsatisfait,
          nbPartiel: g.nbPartiel,
          besoinTotal: g.besoinTotal,
          alloueTotal: g.alloueTotal,
          qteManquante: g.qteManquante,
          dranefs: Array.from(g.dranefs).sort((a, b) => a.localeCompare(b, 'fr')),
          lines: g.lines.sort((a, b) => (Number(b.qteManquante) || 0) - (Number(a.qteManquante) || 0)),
          restePerequation: sup.restePerequation,
          resteReception: sup.resteReception,
          sommeRestante: sup.sommeRestante,
          soldeNet,
          coveragePct,
          status,
        };
      })
      .sort((a, b) => b.qteManquante - a.qteManquante);
  }, [pqLines, supplyByEssKeyAll]);

  const unsatByEssKey = useMemo(() => {
    const m = new Map<string, UnsatisfiedSpeciesTicket>();
    for (const t of unsatisfiedTicketsAll) m.set(t.essKey, t);
    return m;
  }, [unsatisfiedTicketsAll]);

  // Tickets synced with selectedEssences (used for status counters & display)
  const ticketsSyncedByEssence = useMemo(() => {
    if (selectedEssences.length === 0) return unsatisfiedTicketsAll;
    const essSet = new Set(selectedEssences);
    return unsatisfiedTicketsAll.filter((t) => essSet.has(t.essKey));
  }, [unsatisfiedTicketsAll, selectedEssences]);

  // Filtered tickets (synchronized Essence filter + multi-select status + search)
  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return ticketsSyncedByEssence.filter((t) => {
      if (selectedTicketStatuses.length > 0 && !selectedTicketStatuses.includes(t.status)) return false;
      if (q) {
        const hay = `${t.essence} ${t.dranefs.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ticketsSyncedByEssence, selectedTicketStatuses, ticketSearch]);

  // Grouped TDC rows by Essence
  const essenceGroups = useMemo<EssenceGroupRow[]>(() => {
    const map = new Map<
      string,
      {
        essence: string;
        marchesSet: Set<string>;
        qteNotifiee: number;
        qteReceptionnee: number;
        qteAlloueePF: number;
        restePerequation: number;
        resteReception: number;
        sommeRestante: number;
        lots: TcdLotRow[];
      }
    >();

    for (const l of filteredLots) {
      const k = normKey(l.essence);
      if (!map.has(k)) {
        map.set(k, {
          essence: l.essence,
          marchesSet: new Set(),
          qteNotifiee: 0,
          qteReceptionnee: 0,
          qteAlloueePF: 0,
          restePerequation: 0,
          resteReception: 0,
          sommeRestante: 0,
          lots: [],
        });
      }
      const g = map.get(k)!;
      if (l.marche) g.marchesSet.add(l.marche);
      g.qteNotifiee += l.qteNotifiee;
      g.qteReceptionnee += l.qteReceptionnee;
      g.qteAlloueePF += l.qteAlloueePF;
      g.restePerequation += l.restePerequation;
      g.resteReception += l.resteReception;
      g.sommeRestante += l.sommeRestante;
      g.lots.push(l);
    }

    return Array.from(map.entries())
      .map(([essKey, g]) => {
        const unsat = unsatByEssKey.get(essKey);
        const qteManquante = unsat ? unsat.qteManquante : 0;
        const sortedLots = [...g.lots].sort(
          (a, b) => b.sommeRestante - a.sommeRestante || b.qteNotifiee - a.qteNotifiee
        );
        return {
          essKey,
          essence: g.essence,
          nbLots: sortedLots.length,
          nbMarches: g.marchesSet.size,
          marchesList: Array.from(g.marchesSet).sort(),
          qteNotifiee: g.qteNotifiee,
          qteReceptionnee: g.qteReceptionnee,
          qteAlloueePF: g.qteAlloueePF,
          restePerequation: g.restePerequation,
          resteReception: g.resteReception,
          sommeRestante: g.sommeRestante,
          qteManquante,
          nbPerimetresUnsat: unsat ? unsat.nbPerimetres : 0,
          soldeNet: g.sommeRestante - qteManquante,
          lots: sortedLots,
        };
      })
      .sort((a, b) => b.sommeRestante - a.sommeRestante || b.qteNotifiee - a.qteNotifiee);
  }, [filteredLots, unsatByEssKey]);

  // Grand Totals for TDC Footer & KPI strip
  const totals = useMemo(() => {
    const qteNotifiee = filteredLots.reduce((s, l) => s + l.qteNotifiee, 0);
    const qteReceptionnee = filteredLots.reduce((s, l) => s + l.qteReceptionnee, 0);
    const qteAlloueePF = filteredLots.reduce((s, l) => s + l.qteAlloueePF, 0);
    const restePerequation = filteredLots.reduce((s, l) => s + l.restePerequation, 0);
    const resteReception = filteredLots.reduce((s, l) => s + l.resteReception, 0);
    const sommeRestante = restePerequation + resteReception;
    const totalInsatisfait =
      selectedEssences.length > 0
        ? selectedEssences.reduce((s, k) => s + (unsatByEssKey.get(k)?.qteManquante || 0), 0)
        : selectedDranefs.length === 0 && selectedMarches.length === 0 && !search.trim()
        ? unsatisfiedTicketsAll.reduce((s, t) => s + t.qteManquante, 0)
        : essenceGroups.reduce((s, g) => s + g.qteManquante, 0);
    const qteResiliee = filteredLots
      .filter((l) => l.isResilie)
      .reduce((s, l) => s + Math.max(0, l.qteNotifiee - l.qteReceptionnee), 0);
    const nbLotsResilies = filteredLots.filter((l) => l.isResilie).length;
    const activeNotifiee = qteNotifiee - qteResiliee;
    const tauxReception =
      activeNotifiee > 0 ? Math.round((qteReceptionnee / activeNotifiee) * 1000) / 10 : 0;
    return {
      qteNotifiee,
      qteResiliee,
      nbLotsResilies,
      qteReceptionnee,
      qteAlloueePF,
      restePerequation,
      resteReception,
      sommeRestante,
      totalInsatisfait,
      tauxReception,
      nbMarches: new Set(filteredLots.map((l) => l.marche)).size,
      nbEssences: essenceGroups.length,
    };
  }, [
    filteredLots,
    essenceGroups,
    unsatisfiedTicketsAll,
    unsatByEssKey,
    selectedEssences,
    selectedDranefs,
    selectedMarches,
    search,
  ]);

  const resiliedMarketsSummary = useMemo(() => {
    const map = new Map<string, { marche: string; pepiniere: string; dranef: string; totalQte: number; details: string[] }>();
    for (const l of tcdLots) {
      if (!l.isResilie) continue;
      const k = `${l.marche}::${l.pepiniere}`;
      if (!map.has(k)) {
        map.set(k, { marche: l.marche, pepiniere: l.pepiniere, dranef: l.dranefOwner, totalQte: 0, details: [] });
      }
      const m = map.get(k)!;
      m.totalQte += l.qteNotifiee;
      m.details.push(`${fmt(l.qteNotifiee)} ${l.essence}`);
    }
    return Array.from(map.values());
  }, [tcdLots]);

  const totalTicketsDeficit = useMemo(
    () => filteredTickets.reduce((s, t) => s + t.qteManquante, 0),
    [filteredTickets]
  );

  const totalAllTicketsDeficit = useMemo(
    () => unsatisfiedTicketsAll.reduce((s, t) => s + t.qteManquante, 0),
    [unsatisfiedTicketsAll]
  );

  const toggleAllEssences = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    for (const g of essenceGroups) next[g.essKey] = expand;
    setExpandedEssences(next);
  };

  const toggleTicketStatus = (status: TicketStatus) => {
    setSelectedTicketStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const hasFilters =
    selectedCampagnes.length > 0 ||
    selectedDranefs.length > 0 ||
    selectedEssences.length > 0 ||
    selectedMarches.length > 0 ||
    selectedTicketStatuses.length > 0 ||
    onlyWithRest ||
    search.trim() !== '' ||
    ticketSearch.trim() !== '';

  const resetFilters = () => {
    setSelectedCampagnes([]);
    setSelectedDranefs([]);
    setSelectedEssences([]);
    setSelectedMarches([]);
    setSelectedTicketStatuses([]);
    setOnlyWithRest(false);
    setSearch('');
    setTicketSearch('');
  };

  const handleFilterToSpecies = (essKey: string) => {
    setSelectedEssences([essKey]);
    setExpandedEssences((prev) => ({ ...prev, [essKey]: true }));
    setSelectedTicket(null);
    tcdSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleToggleSpeciesInFilter = (essKey: string) => {
    setSelectedEssences((prev) => {
      if (prev.includes(essKey)) return prev.filter((k) => k !== essKey);
      return [...prev, essKey];
    });
    setExpandedEssences((prev) => ({ ...prev, [essKey]: true }));
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const essenceSheet = essenceGroups.map((g) => ({
      Essence: g.essence,
      'Nb Marchés': g.nbMarches,
      'Marchés de fourniture': g.marchesList.join(' | '),
      'Qté Marché (Notifiée)': g.qteNotifiee,
      'Qté Réceptionnée': g.qteReceptionnee,
      'Qté Allouée PF': g.qteAlloueePF,
      'Qté Restante / Péréquation': g.restePerequation,
      'Qté Restante / Réception': g.resteReception,
      'Somme des deux (Total Restant)': g.sommeRestante,
      'Besoin Insatisfait (PF)': g.qteManquante,
      'Solde Net (Restant - Insatisfait)': g.soldeNet,
    }));

    const detailSheet = filteredLots.map((l) => ({
      Essence: l.essence,
      'Marché de Fourniture': l.marche,
      'Statut Marché': l.isResilie ? 'Résilié (réception non attendue)' : 'Actif',
      Campagne: l.campagne,
      Type: l.type,
      DRANEF: l.dranefOwner,
      Pépinière: l.pepiniere,
      'Identifiant Stock': l.identifiantStock,
      'Qté Notifiée': l.qteNotifiee,
      'Qté Réceptionnée': l.qteReceptionnee,
      'Qté Allouée PF': l.qteAlloueePF,
      'Qté Restante / Péréquation': l.restePerequation,
      'Qté Restante / Réception': l.resteReception,
      'Somme des deux (Total Restant)': l.sommeRestante,
    }));

    const ticketSheet = filteredTickets.map((t) => ({
      Essence: t.essence,
      'Statut couverture':
        t.status === 'covered' ? 'Couvert' : t.status === 'partial' ? 'Partiel' : 'Sans stock',
      'Nb Périmètres': t.nbPerimetres,
      'Nb Insatisfaits': t.nbInsatisfait,
      'Nb Partiels': t.nbPartiel,
      'Besoin Insatisfait (Manquant)': t.qteManquante,
      'Reste / Péréquation (Reçu libre)': t.restePerequation,
      'Reste / Réception (À recevoir)': t.resteReception,
      'Somme des deux (Total Restant)': t.sommeRestante,
      'Solde Net': t.soldeNet,
      'DRANEFs concernées': t.dranefs.join(' | '),
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(essenceSheet), 'TDC par Essence');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailSheet), 'Détail Marchés & Lots');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ticketSheet), 'Tickets Insatisfaits');
    XLSX.writeFile(wb, `TDC_Essences_Marches_Restants_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (loading && tcdLots.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <RefreshCw className="w-6 h-6 text-slate-400 animate-spin mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-700">
          Chargement du TDC (Tableau Croisé Dynamique) et des tickets de besoins insatisfaits...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <TableProperties className="w-5 h-5 text-slate-800 shrink-0" />
            <h1 className="text-base font-extrabold text-slate-900 tracking-tight">
              TDC — Tableau Croisé Dynamique par Essence &amp; Marchés de Fourniture
            </h1>
          </div>
          <p className="text-xs text-slate-500">
            Reste / péréquation = Réceptionné − Alloué PF · Reste / réception = Marché notifié − Réceptionné · Total restant = Somme des deux
            {lastUpdated ? ` · Mis à jour le ${new Date(lastUpdated).toLocaleString('fr-FR')}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => ticketsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            <span>Tickets Insatisfaits ({filteredTickets.length})</span>
            <ArrowDown className="w-3 h-3" />
          </button>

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

      {resiliedMarketsSummary.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Marché résilié exclu des réceptions attendues :</strong>{' '}
            {resiliedMarketsSummary
              .map(
                (m) =>
                  `${m.marche} (${m.pepiniere}, ${m.dranef} — ${fmt(m.totalQte)} pl. : ${m.details.join(' · ')})`
              )
              .join(' ; ')}{' '}
            — <strong>Reste / Réception ramené à 0</strong>.
          </span>
        </div>
      )}

      {/* 5-Card KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Marchés de Fourniture
          </span>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {fmt(totals.qteNotifiee)}
          </div>
          <span className="text-[10px] text-slate-500">
            {totals.nbMarches} marchés · {totals.nbEssences} essences
            {totals.qteResiliee > 0 ? ` · dont ${fmt(totals.qteResiliee)} résiliés` : ''}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Qté Réceptionnée
          </span>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {fmt(totals.qteReceptionnee)}
          </div>
          <span className="text-[10px] text-slate-500 font-mono tabular-nums">
            {totals.tauxReception.toFixed(1)}% du notifié
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 block mb-1">
            Reste / Péréquation
          </span>
          <div className="text-xl font-black text-teal-800 font-mono tabular-nums">
            {fmt(totals.restePerequation)}
          </div>
          <span className="text-[10px] text-slate-500">
            reçu non alloué PF
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block mb-1">
            Reste / Réception
          </span>
          <div className="text-xl font-black text-amber-800 font-mono tabular-nums">
            {fmt(totals.resteReception)}
          </div>
          <span className="text-[10px] text-slate-500">
            à réceptionner sur marchés
          </span>
        </div>

        <div className="bg-slate-900 rounded-xl border border-slate-900 p-3.5 text-white">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block mb-1">
            Somme des deux (Restant)
          </span>
          <div className="text-xl font-black text-emerald-300 font-mono tabular-nums">
            {fmt(totals.sommeRestante)}
          </div>
          <span className="text-[10px] text-rose-300 font-mono tabular-nums">
            vs {fmt(totals.totalInsatisfait)} insatisfaits
          </span>
        </div>
      </div>

      {/* SECTION 1: TDC TABLE BY ESSENCE & MARCHE */}
      <div ref={tcdSectionRef} className="bg-white rounded-xl border border-slate-200">
        {/* Controls & Filters */}
        <div className="p-4 border-b border-slate-200 space-y-3 rounded-t-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setTableMode('grouped')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  tableMode === 'grouped'
                    ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Groupé par Essence ({essenceGroups.length})
              </button>
              <button
                type="button"
                onClick={() => setTableMode('flat')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  tableMode === 'flat'
                    ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Détail Marchés &amp; Lots ({filteredLots.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {tableMode === 'grouped' && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleAllEssences(true)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
                  >
                    Tout déplier
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAllEssences(false)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
                  >
                    Tout replier
                  </button>
                </>
              )}
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={onlyWithRest}
                  onChange={(e) => setOnlyWithRest(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                <span>Reste &gt; 0 uniquement</span>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <MultiSelectFilter
              label="Campagne"
              options={CAMPAGNE_OPTIONS}
              selected={selectedCampagnes}
              onChange={setSelectedCampagnes}
              allLabel="Toutes"
            />

            <MultiSelectFilter
              label="DRANEF"
              options={dranefOptions}
              selected={selectedDranefs}
              onChange={setSelectedDranefs}
              allLabel="Toutes"
              searchPlaceholder="Rechercher une DRANEF..."
            />

            <MultiSelectFilter
              label="Essence (synchro Tickets)"
              options={essenceOptions}
              selected={selectedEssences}
              onChange={setSelectedEssences}
              allLabel="Toutes"
              searchPlaceholder="Rechercher une essence..."
            />

            <MultiSelectFilter
              label="Marché de Fourniture"
              options={marcheOptions}
              selected={selectedMarches}
              onChange={setSelectedMarches}
              allLabel="Tous"
              searchPlaceholder="Rechercher un marché..."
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
                  placeholder="Essence, marché, pépinière..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-slate-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Pivot Table */}
        <div className="overflow-x-auto max-h-[620px] overflow-y-auto rounded-b-xl">
          {tableMode === 'grouped' ? (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-300">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                  <th className="py-3 px-3 w-8"></th>
                  <th className="py-3 px-3 min-w-[230px]">Essence / Marché de Fourniture</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Marché (Notifié)</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Qté Réceptionnée</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Allouée PF</th>
                  <th className="py-3 px-3 text-right bg-teal-50/70 text-teal-900 whitespace-nowrap">
                    Reste / Péréquation
                  </th>
                  <th className="py-3 px-3 text-right bg-amber-50/70 text-amber-900 whitespace-nowrap">
                    Reste / Réception
                  </th>
                  <th className="py-3 px-3 text-right bg-slate-200/80 text-slate-900 whitespace-nowrap">
                    Somme des deux
                  </th>
                  <th className="py-3 px-3 text-right bg-rose-50/70 text-rose-900 whitespace-nowrap">
                    Insatisfait (PF)
                  </th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Solde net</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {essenceGroups.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500">
                      Aucune ligne ne correspond aux filtres sélectionnés.
                    </td>
                  </tr>
                ) : (
                  essenceGroups.map((g) => {
                    const isOpen = Boolean(expandedEssences[g.essKey]);
                    return (
                      <React.Fragment key={g.essKey}>
                        <tr
                          onClick={() =>
                            setExpandedEssences((prev) => ({ ...prev, [g.essKey]: !prev[g.essKey] }))
                          }
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-3 text-slate-500">
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4 text-slate-900" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold italic text-slate-900">{g.essence}</div>
                            <div className="text-[10px] text-slate-500">
                              {g.nbMarches} marché{g.nbMarches > 1 ? 's' : ''} · {g.nbLots} lot{g.nbLots > 1 ? 's' : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                            {fmt(g.qteNotifiee)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                            {fmt(g.qteReceptionnee)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                            {fmt(g.qteAlloueePF)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-800 bg-teal-50/40 tabular-nums">
                            {fmt(g.restePerequation)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800 bg-amber-50/40 tabular-nums">
                            {fmt(g.resteReception)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 bg-slate-100/80 tabular-nums">
                            {fmt(g.sommeRestante)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700 bg-rose-50/40 tabular-nums">
                            {g.qteManquante > 0 ? fmt(g.qteManquante) : '—'}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-black tabular-nums ${
                              g.soldeNet >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {g.soldeNet > 0 ? `+${fmt(g.soldeNet)}` : fmt(g.soldeNet)}
                          </td>
                        </tr>

                        {isOpen &&
                          g.lots.map((lot) => (
                            <tr
                              key={lot.id}
                              className={`${lot.isResilie ? 'bg-amber-50/40' : 'bg-slate-50/70'} hover:bg-slate-100/70 text-[11px]`}
                            >
                              <td className="py-2 px-3"></td>
                              <td className="py-2 pl-6 pr-3">
                                <div className="font-mono font-bold text-slate-800">
                                  {lot.marche}
                                  <span className="ml-2 font-sans font-normal text-[10px] text-slate-500">
                                    ({lot.campagne})
                                  </span>
                                  {lot.isResilie && (
                                    <span className="ml-2 font-sans font-bold text-[10px] text-rose-700">
                                      Résilié — aucune réception attendue
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {lot.dranefOwner} · {lot.pepiniere}
                                </div>
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-mono tabular-nums ${
                                  lot.isResilie ? 'text-slate-400 line-through' : 'text-slate-700'
                                }`}
                                title={lot.isResilie ? 'Marché résilié (exclu des réceptions attendues)' : undefined}
                              >
                                {fmt(lot.qteNotifiee)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums">
                                {fmt(lot.qteReceptionnee)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-500 tabular-nums">
                                {fmt(lot.qteAlloueePF)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold text-teal-800 tabular-nums">
                                {fmt(lot.restePerequation)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold text-amber-800 tabular-nums">
                                {lot.isResilie ? '0 (résilié)' : fmt(lot.resteReception)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                                {fmt(lot.sommeRestante)}
                              </td>
                              <td className="py-2 px-3 text-right text-slate-400">—</td>
                              <td className="py-2 px-3 text-right text-slate-400">—</td>
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>

              <tfoot className="sticky bottom-0 z-10 bg-slate-900 text-white text-xs font-extrabold border-t-2 border-slate-700">
                <tr>
                  <td className="py-3 px-3" colSpan={2}>
                    TOTAL GÉNÉRAL ({essenceGroups.length} essences · {totals.nbMarches} marchés)
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{fmt(totals.qteNotifiee)}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{fmt(totals.qteReceptionnee)}</td>
                  <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">{fmt(totals.qteAlloueePF)}</td>
                  <td className="py-3 px-3 text-right font-mono text-teal-300 tabular-nums">{fmt(totals.restePerequation)}</td>
                  <td className="py-3 px-3 text-right font-mono text-amber-300 tabular-nums">{fmt(totals.resteReception)}</td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-300 tabular-nums">{fmt(totals.sommeRestante)}</td>
                  <td className="py-3 px-3 text-right font-mono text-rose-300 tabular-nums">{fmt(totals.totalInsatisfait)}</td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums ${
                      totals.sommeRestante - totals.totalInsatisfait >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {totals.sommeRestante - totals.totalInsatisfait > 0
                      ? `+${fmt(totals.sommeRestante - totals.totalInsatisfait)}`
                      : fmt(totals.sommeRestante - totals.totalInsatisfait)}
                  </td>
                </tr>
              </tfoot>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-300">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                  <th className="py-3 px-3">Essence</th>
                  <th className="py-3 px-3">Marché de Fourniture</th>
                  <th className="py-3 px-3">DRANEF / Pépinière</th>
                  <th className="py-3 px-2 text-center">Camp.</th>
                  <th className="py-3 px-3 text-right">Marché (Notifié)</th>
                  <th className="py-3 px-3 text-right">Qté Réceptionnée</th>
                  <th className="py-3 px-3 text-right">Allouée PF</th>
                  <th className="py-3 px-3 text-right bg-teal-50/70 text-teal-900">Reste / Péréquation</th>
                  <th className="py-3 px-3 text-right bg-amber-50/70 text-amber-900">Reste / Réception</th>
                  <th className="py-3 px-3 text-right bg-slate-200/80 text-slate-900">Somme des deux</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredLots.map((l) => (
                  <tr
                    key={l.id}
                    className={`${l.isResilie ? 'bg-amber-50/40' : ''} hover:bg-slate-50 transition-colors`}
                  >
                    <td className="py-2.5 px-3 font-semibold italic text-slate-900">{l.essence}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-bold text-slate-800">{l.marche}</div>
                      {l.isResilie && (
                        <div className="text-[10px] font-bold text-rose-700">
                          Résilié — réception non attendue
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">{l.dranefOwner}</div>
                      <div className="text-[10px] text-slate-500">{l.pepiniere}</div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[11px] text-slate-600">{l.campagne}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                        l.isResilie ? 'text-slate-400 line-through' : ''
                      }`}
                    >
                      {fmt(l.qteNotifiee)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmt(l.qteReceptionnee)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">{fmt(l.qteAlloueePF)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-800 bg-teal-50/40 tabular-nums">
                      {fmt(l.restePerequation)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-800 bg-amber-50/40 tabular-nums">
                      {l.isResilie ? '0 (résilié)' : fmt(l.resteReception)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 bg-slate-100/80 tabular-nums">
                      {fmt(l.sommeRestante)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 z-10 bg-slate-900 text-white text-xs font-extrabold border-t-2 border-slate-700">
                <tr>
                  <td className="py-3 px-3" colSpan={4}>
                    TOTAL GÉNÉRAL ({filteredLots.length} lots)
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{fmt(totals.qteNotifiee)}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{fmt(totals.qteReceptionnee)}</td>
                  <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">{fmt(totals.qteAlloueePF)}</td>
                  <td className="py-3 px-3 text-right font-mono text-teal-300 tabular-nums">{fmt(totals.restePerequation)}</td>
                  <td className="py-3 px-3 text-right font-mono text-amber-300 tabular-nums">{fmt(totals.resteReception)}</td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-300 tabular-nums">{fmt(totals.sommeRestante)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>

      {/* SECTION 2: TICKETS — BESOINS INSATISFAITS PAR ESPÈCE */}
      <div ref={ticketsSectionRef} className="space-y-3 pt-1">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-rose-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                  Tickets : Besoins insatisfaits par Espèce ({filteredTickets.length}
                  {selectedEssences.length > 0 || selectedTicketStatuses.length > 0 || ticketSearch.trim()
                    ? ` / ${unsatisfiedTicketsAll.length}`
                    : ''}
                  )
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Déficit affiché après péréquation définitive :{' '}
                <strong className="font-mono tabular-nums text-rose-700">{fmt(totalTicketsDeficit)} plants</strong>
                {totalTicketsDeficit !== totalAllTicketsDeficit && (
                  <span className="text-slate-400"> (sur {fmt(totalAllTicketsDeficit)} au total)</span>
                )}
                . Le filtre Essence est synchronisé avec le TDC.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedTicketStatuses([])}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                  selectedTicketStatuses.length === 0
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Tous ({ticketsSyncedByEssence.length})
              </button>
              {(
                [
                  {
                    id: 'uncovered' as TicketStatus,
                    label: `Sans stock (${ticketsSyncedByEssence.filter((t) => t.status === 'uncovered').length})`,
                    activeClass: 'bg-rose-700 text-white border-rose-700',
                  },
                  {
                    id: 'partial' as TicketStatus,
                    label: `Partiels (${ticketsSyncedByEssence.filter((t) => t.status === 'partial').length})`,
                    activeClass: 'bg-amber-600 text-white border-amber-600',
                  },
                  {
                    id: 'covered' as TicketStatus,
                    label: `Couverts (${ticketsSyncedByEssence.filter((t) => t.status === 'covered').length})`,
                    activeClass: 'bg-emerald-700 text-white border-emerald-700',
                  },
                ]
              ).map((btn) => {
                const isActive = selectedTicketStatuses.includes(btn.id);
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => toggleTicketStatus(btn.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                      isActive
                        ? btn.activeClass
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}

              <MultiSelectFilter
                options={essenceOptions}
                selected={selectedEssences}
                onChange={setSelectedEssences}
                allLabel="Toutes essences"
                searchPlaceholder="Rechercher une essence..."
                align="right"
                className="w-52"
              />

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="Filtrer espèce ou DRANEF..."
                  className="w-48 pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-rose-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tickets Grid */}
        {filteredTickets.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            Aucun ticket d&apos;espèce insatisfaite ne correspond à ce filtre.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredTickets.map((ticket) => {
              const isSelectedEss = selectedEssences.includes(ticket.essKey);
              const barColor =
                ticket.status === 'covered'
                  ? 'bg-emerald-600'
                  : ticket.status === 'partial'
                  ? 'bg-amber-500'
                  : 'bg-rose-500';
              const statusLabel =
                ticket.status === 'covered'
                  ? 'Couvert par restant'
                  : ticket.status === 'partial'
                  ? 'Couverture partielle'
                  : 'Aucun stock restant';
              const statusTextClass =
                ticket.status === 'covered'
                  ? 'text-emerald-700'
                  : ticket.status === 'partial'
                  ? 'text-amber-700'
                  : 'text-rose-700';

              return (
                <button
                  key={ticket.essKey}
                  type="button"
                  onClick={() => setSelectedTicket(ticket)}
                  className={`text-left bg-white rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 group ${
                    isSelectedEss
                      ? 'border-teal-500 ring-1 ring-teal-300 bg-teal-50/20'
                      : 'border-slate-200 hover:border-rose-300'
                  }`}
                >
                  <div className="space-y-1.5 w-full">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-extrabold italic text-slate-900 leading-snug group-hover:text-rose-800 transition-colors">
                        {ticket.essence}
                      </span>
                      {ticket.status === 'covered' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : ticket.status === 'partial' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      )}
                    </div>

                    <div className={`text-[10px] font-bold uppercase tracking-wider ${statusTextClass}`}>
                      {statusLabel}
                    </div>

                    <div className="pt-1">
                      <div className="text-xl font-black text-rose-700 font-mono tabular-nums">
                        {fmt(ticket.qteManquante)}
                        <span className="text-[11px] font-semibold text-slate-500 ml-1">pl. manquants</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ticket.nbPerimetres} périmètre{ticket.nbPerimetres > 1 ? 's' : ''} ({ticket.nbInsatisfait} ins. · {ticket.nbPartiel} part.)
                      </div>
                    </div>
                  </div>

                  {/* Coverage bar */}
                  <div className="w-full space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-[10px] text-slate-600">
                      <span>Potentiel restant / déficit</span>
                      <span className="font-mono font-bold tabular-nums">{ticket.coveragePct.toFixed(0)}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColor} transition-all`}
                        style={{ width: `${Math.max(0, Math.min(100, ticket.coveragePct))}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-[10px] pt-1">
                      <div>
                        <span className="block text-slate-400">Reste PF</span>
                        <span className="font-mono font-bold text-teal-800 tabular-nums">
                          {fmt(ticket.restePerequation)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Reste Réc.</span>
                        <span className="font-mono font-bold text-amber-800 tabular-nums">
                          {fmt(ticket.resteReception)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-400">Solde</span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            ticket.soldeNet >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {ticket.soldeNet > 0 ? `+${fmt(ticket.soldeNet)}` : fmt(ticket.soldeNet)}
                        </span>
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-500 truncate pt-1 border-t border-slate-100" title={ticket.dranefs.join(', ')}>
                      {ticket.dranefs.join(' · ')}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Ticket Detail Modal */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-rose-300 font-bold">
                  Ticket besoin insatisfait
                </div>
                <h3 className="text-base font-extrabold italic">{selectedTicket.essence}</h3>
              </div>
              <div className="flex items-center gap-2">
                {selectedEssences.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleToggleSpeciesInFilter(selectedTicket.essKey)}
                    className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold whitespace-nowrap"
                  >
                    {selectedEssences.includes(selectedTicket.essKey)
                      ? 'Retirer du filtre'
                      : 'Ajouter au filtre'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleFilterToSpecies(selectedTicket.essKey)}
                  className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold whitespace-nowrap"
                >
                  Filtrer le TDC sur cette espèce
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border-b border-slate-200 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Manquant total</span>
                <span className="text-base font-black font-mono text-rose-700 tabular-nums">
                  {fmt(selectedTicket.qteManquante)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-teal-700 block">Reste / Péréquation</span>
                <span className="text-base font-black font-mono text-teal-800 tabular-nums">
                  {fmt(selectedTicket.restePerequation)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-amber-700 block">Reste / Réception</span>
                <span className="text-base font-black font-mono text-amber-800 tabular-nums">
                  {fmt(selectedTicket.resteReception)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Somme des deux</span>
                <span className="text-base font-black font-mono text-slate-900 tabular-nums">
                  {fmt(selectedTicket.sommeRestante)}
                </span>
              </div>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-100 border-b border-slate-300 text-[10px] uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="py-2.5 px-3">DRANEF / DPANEF</th>
                    <th className="py-2.5 px-3">Périmètre &amp; Code</th>
                    <th className="py-2.5 px-3">Marché</th>
                    <th className="py-2.5 px-3">État</th>
                    <th className="py-2.5 px-3 text-right">Besoin</th>
                    <th className="py-2.5 px-3 text-right">Alloué</th>
                    <th className="py-2.5 px-3 text-right">Manquant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedTicket.lines.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900">{l.dranef}</div>
                        <div className="text-[10px] text-slate-500">{l.dpanef}</div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900">{l.nomPerimetre}</div>
                        <div className="text-[10px] font-mono text-slate-500">{l.codeAction}</div>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-700">{l.numMarche}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`font-bold text-[11px] ${
                            /partiel/i.test(l.etat || '') ? 'text-amber-700' : 'text-rose-700'
                          }`}
                        >
                          {l.etat}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{fmt(l.besoinInitial)}</td>
                      <td className="py-2 px-3 text-right font-mono text-emerald-700 tabular-nums">{fmt(l.qteAllouee)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-rose-700 tabular-nums">
                        {fmt(l.qteManquante)}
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
