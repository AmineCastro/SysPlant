import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  AreaChart,
  BarChart,
  Line,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  RefreshCw,
  ChevronLeft,
  AlertTriangle,
  Scale,
  Sprout,
  Paperclip,
  LayoutGrid,
} from 'lucide-react';
import { PerequationApiResponse } from '../types/perequation';
import { Regarni2ApiResponse } from '../types/regarni2';
import { TrackingBeBsApiResponse } from '../types/trackingBeBs';

interface CadenceTrendsModuleProps {
  onBackToDashboard?: () => void;
  syncVersion?: number;
}

type FocusSection = 'all' | 'perequation' | 'regarnis' | 'pieces_jointes';

function normalizeKey(str: string | null | undefined): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\s-]+/g, '')
    .replace(/^l(?=oriental)/, '');
}

function fmtNum(val: number): string {
  return (Number(val) || 0).toLocaleString('fr-FR');
}

function fmtShort(val: number): string {
  const n = Number(val) || 0;
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (Math.abs(n) >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(Math.round(n));
}

function fmtDateShort(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function fmtMonthShort(ym: string): string {
  if (!ym || ym.length < 7) return ym;
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  const m = parseInt(ym.slice(5, 7), 10) - 1;
  return `${months[m] || ym.slice(5, 7)} ${ym.slice(2, 4)}`;
}

function shortDranef(name: string): string {
  const k = normalizeKey(name);
  if (k.includes('tanger')) return 'TTA';
  if (k.includes('oriental')) return 'Oriental';
  if (k.includes('fes')) return 'FM';
  if (k.includes('rabat')) return 'RSK';
  if (k.includes('benimellal')) return 'BMK';
  if (k.includes('casablanca')) return 'GCS';
  if (k.includes('marrakech')) return 'MS';
  if (k.includes('draa')) return 'DT';
  if (k.includes('souss')) return 'SM';
  if (k.includes('guelmim')) return 'GON';
  if (k.includes('laayoune')) return 'LSH';
  if (k.includes('dakhla')) return 'DAK';
  return name.slice(0, 10);
}

const CP_ORDER = [
  'Plantation avant 2024',
  'CP-2023',
  'CP-2024',
  'CP-2025',
  'CP-2026',
  'CP-2027',
];

function cpSortIndex(cp: string): number {
  const idx = CP_ORDER.indexOf(cp);
  return idx >= 0 ? idx : 99;
}

const CustomTooltip = ({ active, payload, label, unit = '' }: any) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3 py-2 text-xs">
      <div className="font-semibold text-slate-900 mb-1 pb-1 border-b border-slate-100">{label}</div>
      <div className="space-y-0.5">
        {payload.map((entry: any, idx: number) => {
          const isPct = String(entry.name || '').includes('%') || entry.unit === '%';
          const isDays = String(entry.name || '').toLowerCase().includes('jour');
          const formatted = isPct
            ? `${Number(entry.value).toFixed(1)}%`
            : isDays
            ? `${entry.value} j`
            : `${fmtNum(Number(entry.value))}${unit ? ` ${unit}` : ''}`;
          return (
            <div key={idx} className="flex items-center justify-between gap-4 font-mono tabular-nums">
              <span className="flex items-center gap-1.5 font-sans text-slate-600">
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: entry.color || entry.stroke || entry.fill }}
                />
                <span>{entry.name}</span>
              </span>
              <span className="font-semibold text-slate-900">{formatted}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CadenceTrendsModule: React.FC<CadenceTrendsModuleProps> = ({
  onBackToDashboard,
  syncVersion = 0,
}) => {
  const [pereqData, setPereqData] = useState<PerequationApiResponse | null>(null);
  const [regData, setRegData] = useState<Regarni2ApiResponse | null>(null);
  const [beBsData, setBeBsData] = useState<TrackingBeBsApiResponse | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [focus, setFocus] = useState<FocusSection>('all');
  const [selectedDranef, setSelectedDranef] = useState<string>('all');
  const [excludeCancelledReg, setExcludeCancelledReg] = useState<boolean>(true);

  const fetchAll = async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const qs = forceRefresh ? '?refresh=true' : '';
      const [pRes, rRes, bRes] = await Promise.all([
        fetch(`/api/drrce/perequations${qs}`),
        fetch(`/api/drrce/regarnis-2eme-campagne${qs}`),
        fetch(`/api/drrce/tracking-be-bs${qs}`),
      ]);
      const [pJson, rJson, bJson] = await Promise.all([
        pRes.ok ? pRes.json() : null,
        rRes.ok ? rRes.json() : null,
        bRes.ok ? bRes.json() : null,
      ]);
      if (!pJson && !rJson && !bJson) {
        throw new Error('Impossible de charger les données analytiques.');
      }
      if (pJson) setPereqData(pJson);
      if (rJson) setRegData(rJson);
      if (bJson) setBeBsData(bJson);
    } catch (e: any) {
      setError(e?.message || 'Erreur lors du chargement des courbes de tendance.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAll(false);
  }, [syncVersion]);

  const dranefOptions = useMemo(() => {
    const map = new Map<string, string>();
    const add = (name: string | undefined) => {
      if (!name || name === 'Non renseignée' || name === 'Autre') return;
      const k = normalizeKey(name);
      if (!map.has(k)) map.set(k, name);
    };
    (pereqData?.dossiers || []).forEach((d) => add(d.dranef));
    (regData?.lines || []).forEach((l) => add(l.dranef));
    (beBsData?.bonsEnlevement || []).forEach((b) => add(b.dranef));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [pereqData, regData, beBsData]);

  const matchesDranef = (name: string | undefined): boolean => {
    if (selectedDranef === 'all') return true;
    return normalizeKey(name) === normalizeKey(selectedDranef);
  };

  // =========================================================================
  // 1. PÉRÉQUATION DÉFINITIVE — Cadence cumulée, couverture DRANEF & par type
  // =========================================================================
  const pereqLinesFiltered = useMemo(
    () => (pereqData?.lines || []).filter((l) => matchesDranef(l.dranef)),
    [pereqData, selectedDranef]
  );

  const pereqDossiersFiltered = useMemo(
    () => (pereqData?.dossiers || []).filter((d) => matchesDranef(d.dranef)),
    [pereqData, selectedDranef]
  );

  const pereqCadenceSeries = useMemo(() => {
    const byDate = new Map<string, { date: string; besoin: number; alloue: number; manquant: number; dossiers: number }>();
    pereqDossiersFiltered.forEach((d) => {
      const dateIso = String(d.createdAt || '').slice(0, 10);
      if (!dateIso || dateIso.length < 10) return;
      const cur = byDate.get(dateIso) || { date: dateIso, besoin: 0, alloue: 0, manquant: 0, dossiers: 0 };
      cur.besoin += Number(d.totalBesoin) || 0;
      cur.alloue += Number(d.totalAlloue) || 0;
      cur.manquant += Number(d.totalManquant) || 0;
      cur.dossiers += 1;
      byDate.set(dateIso, cur);
    });

    const sorted = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    let cumBesoin = 0;
    let cumAlloue = 0;
    let cumDossiers = 0;
    return sorted.map((item) => {
      cumBesoin += item.besoin;
      cumAlloue += item.alloue;
      cumDossiers += item.dossiers;
      return {
        label: fmtDateShort(item.date),
        dateIso: item.date,
        besoinJour: item.besoin,
        alloueJour: item.alloue,
        cumBesoin,
        cumAlloue,
        cumDossiers,
        tauxCumule: cumBesoin > 0 ? Math.round((cumAlloue / cumBesoin) * 1000) / 10 : 0,
      };
    });
  }, [pereqDossiersFiltered]);

  const pereqDranefSeries = useMemo(() => {
    const map = new Map<string, { dranef: string; besoin: number; alloue: number; manquant: number }>();
    pereqLinesFiltered.forEach((l) => {
      const k = normalizeKey(l.dranef);
      const cur = map.get(k) || { dranef: l.dranef, besoin: 0, alloue: 0, manquant: 0 };
      cur.besoin += Number(l.besoinInitial) || 0;
      cur.alloue += Number(l.qteAllouee) || 0;
      cur.manquant += Number(l.qteManquante) || 0;
      map.set(k, cur);
    });
    return Array.from(map.values())
      .map((s) => ({
        dranef: shortDranef(s.dranef),
        fullName: s.dranef,
        besoin: s.besoin,
        alloue: s.alloue,
        manquant: s.manquant,
        tauxCouverture: s.besoin > 0 ? Math.round((s.alloue / s.besoin) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.besoin - a.besoin);
  }, [pereqLinesFiltered]);

  const pereqTypeSeries = useMemo(() => {
    const map = new Map<string, { type: string; besoin: number; alloue: number; manquant: number; lignes: number }>();
    pereqLinesFiltered.forEach((l) => {
      const t = String(l.type || 'Autre').trim();
      const cur = map.get(t) || { type: t, besoin: 0, alloue: 0, manquant: 0, lignes: 0 };
      cur.besoin += Number(l.besoinInitial) || 0;
      cur.alloue += Number(l.qteAllouee) || 0;
      cur.manquant += Number(l.qteManquante) || 0;
      cur.lignes += 1;
      map.set(t, cur);
    });
    return Array.from(map.values())
      .map((t) => ({
        type: t.type.length > 26 ? `${t.type.slice(0, 24)}…` : t.type,
        besoin: t.besoin,
        alloue: t.alloue,
        manquant: t.manquant,
        tauxCouverture: t.besoin > 0 ? Math.round((t.alloue / t.besoin) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.besoin - a.besoin);
  }, [pereqLinesFiltered]);

  const pereqTotals = useMemo(() => {
    const besoin = pereqLinesFiltered.reduce((s, l) => s + (Number(l.besoinInitial) || 0), 0);
    const alloue = pereqLinesFiltered.reduce((s, l) => s + (Number(l.qteAllouee) || 0), 0);
    return {
      besoin,
      alloue,
      taux: besoin > 0 ? Math.round((alloue / besoin) * 1000) / 10 : 0,
      dossiers: pereqDossiersFiltered.length,
    };
  }, [pereqLinesFiltered, pereqDossiersFiltered]);

  // =========================================================================
  // 2. REGARNIS 2ÈME CAMPAGNE — CP Regarnis, CP Origine & Tendance Mortalité
  // =========================================================================
  const regLinesFiltered = useMemo(() => {
    return (regData?.lines || []).filter((l) => {
      if (!matchesDranef(l.dranef)) return false;
      if (excludeCancelledReg && (l.isCancelledDpDr || String(l.etatFiche).toLowerCase().includes('rejet'))) {
        return false;
      }
      return true;
    });
  }, [regData, selectedDranef, excludeCancelledReg]);

  const regByCpRegarni = useMemo(() => {
    const map = new Map<
      string,
      { cp: string; anef: number; entreprise: number; total: number; fiches: Set<string>; reussiteSum: number; reussiteCnt: number }
    >();
    regLinesFiltered.forEach((l) => {
      const cp = l.cpRegarni || 'Non renseigné';
      if (cp === 'Non renseigné') return;
      const cur = map.get(cp) || {
        cp,
        anef: 0,
        entreprise: 0,
        total: 0,
        fiches: new Set<string>(),
        reussiteSum: 0,
        reussiteCnt: 0,
      };
      const plants = Number(l.nombreDePlants) || 0;
      if (l.fournisseur === 'Entreprise') cur.entreprise += plants;
      else cur.anef += plants;
      cur.total += plants;
      cur.fiches.add(l.besoinPlantRegarniId);
      if (l.tauxReussite !== null && !isNaN(l.tauxReussite)) {
        cur.reussiteSum += l.tauxReussite;
        cur.reussiteCnt += 1;
      }
      map.set(cp, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => cpSortIndex(a.cp) - cpSortIndex(b.cp))
      .map((item) => ({
        cp: item.cp === 'Plantation avant 2024' ? '< 2024' : item.cp,
        anef: item.anef,
        entreprise: item.entreprise,
        total: item.total,
        fiches: item.fiches.size,
        tauxReussite: item.reussiteCnt > 0 ? Math.round((item.reussiteSum / item.reussiteCnt) * 10) / 10 : null,
      }));
  }, [regLinesFiltered]);

  const regByCpOrigine = useMemo(() => {
    const map = new Map<
      string,
      { cp: string; plants: number; fiches: Set<string>; reussiteSum: number; reussiteCnt: number }
    >();
    regLinesFiltered.forEach((l) => {
      const cp = l.cpOrigine || 'Non renseigné';
      const cur = map.get(cp) || { cp, plants: 0, fiches: new Set<string>(), reussiteSum: 0, reussiteCnt: 0 };
      cur.plants += Number(l.nombreDePlants) || 0;
      cur.fiches.add(l.besoinPlantRegarniId);
      if (l.tauxReussite !== null && !isNaN(l.tauxReussite)) {
        cur.reussiteSum += l.tauxReussite;
        cur.reussiteCnt += 1;
      }
      map.set(cp, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => cpSortIndex(a.cp) - cpSortIndex(b.cp))
      .map((item) => ({
        cp: item.cp === 'Plantation avant 2024' ? '< 2024' : item.cp,
        plants: item.plants,
        fiches: item.fiches.size,
        tauxReussite: item.reussiteCnt > 0 ? Math.round((item.reussiteSum / item.reussiteCnt) * 10) / 10 : 0,
      }));
  }, [regLinesFiltered]);

  const regEvalTrendSeries = useMemo(() => {
    const map = new Map<
      string,
      { ym: string; lignes: number; reussiteSum: number; reussiteCnt: number; mortaliteSum: number; mortaliteCnt: number; plants: number }
    >();
    regLinesFiltered.forEach((l) => {
      const ym = String(l.dateEvaluationReussite || '').slice(0, 7);
      if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return;
      const cur = map.get(ym) || {
        ym,
        lignes: 0,
        reussiteSum: 0,
        reussiteCnt: 0,
        mortaliteSum: 0,
        mortaliteCnt: 0,
        plants: 0,
      };
      cur.lignes += 1;
      cur.plants += Number(l.nombreDePlants) || 0;
      if (l.tauxReussite !== null && !isNaN(l.tauxReussite)) {
        cur.reussiteSum += l.tauxReussite;
        cur.reussiteCnt += 1;
      }
      if (l.tauxMortalite !== null && !isNaN(l.tauxMortalite)) {
        cur.mortaliteSum += l.tauxMortalite;
        cur.mortaliteCnt += 1;
      }
      map.set(ym, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => a.ym.localeCompare(b.ym))
      .map((m) => ({
        label: fmtMonthShort(m.ym),
        lignes: m.lignes,
        plants: m.plants,
        tauxReussite: m.reussiteCnt > 0 ? Math.round((m.reussiteSum / m.reussiteCnt) * 10) / 10 : null,
        tauxMortalite: m.mortaliteCnt > 0 ? Math.round((m.mortaliteSum / m.mortaliteCnt) * 10) / 10 : null,
      }));
  }, [regLinesFiltered]);

  const regTotals = useMemo(() => {
    const fichesSet = new Set(regLinesFiltered.map((l) => l.besoinPlantRegarniId));
    const plants = regLinesFiltered.reduce((s, l) => s + (Number(l.nombreDePlants) || 0), 0);
    const rVals = regLinesFiltered
      .map((l) => l.tauxReussite)
      .filter((v): v is number => v !== null && !isNaN(v));
    const tauxReussiteMoy = rVals.length > 0 ? Math.round((rVals.reduce((a, b) => a + b, 0) / rVals.length) * 10) / 10 : 0;
    return { fiches: fichesSet.size, plants, tauxReussiteMoy };
  }, [regLinesFiltered]);

  // =========================================================================
  // 3. PIÈCES JOINTES (BE & BS) & CADENCE D'ÉMISSION BE -> BS
  // =========================================================================
  const beFiltered = useMemo(
    () => (beBsData?.bonsEnlevement || []).filter((b) => matchesDranef(b.dranef)),
    [beBsData, selectedDranef]
  );

  const bsFiltered = useMemo(
    () => (beBsData?.bonsSortie || []).filter((b) => matchesDranef(b.dranef)),
    [beBsData, selectedDranef]
  );

  const beBsCadenceSeries = useMemo(() => {
    const dateSet = new Set<string>();
    beFiltered.forEach((b) => {
      const d = String(b.date || '').slice(0, 10);
      if (d && d.length === 10) dateSet.add(d);
    });
    bsFiltered.forEach((b) => {
      const d = String(b.date || '').slice(0, 10);
      if (d && d.length === 10) dateSet.add(d);
    });

    const sortedDates = Array.from(dateSet).sort();
    let cumBe = 0;
    let cumBePj = 0;
    let cumBs = 0;
    let cumBsPj = 0;
    let cumPlantsBe = 0;
    let cumPlantsBs = 0;

    return sortedDates.map((d) => {
      const dayBe = beFiltered.filter((b) => String(b.date || '').slice(0, 10) === d);
      const dayBs = bsFiltered.filter((b) => String(b.date || '').slice(0, 10) === d);

      const beCount = dayBe.length;
      const bePjCount = dayBe.filter((b) => b.hasAnyAttachment).length;
      const bsCount = dayBs.length;
      const bsPjCount = dayBs.filter((b) => b.hasPieceJointe).length;

      cumBe += beCount;
      cumBePj += bePjCount;
      cumBs += bsCount;
      cumBsPj += bsPjCount;
      cumPlantsBe += dayBe.reduce((s, b) => s + (Number(b.totalQteAenlever) || 0), 0);
      cumPlantsBs += dayBs.reduce((s, b) => s + (Number(b.totalQteSortie) || 0), 0);

      return {
        label: fmtDateShort(d),
        dateIso: d,
        beJour: beCount,
        bsJour: bsCount,
        cumBe,
        cumBs,
        ecartBeSansBs: Math.max(0, cumBe - cumBs),
        cumBePj,
        cumBsPj,
        pctPjBe: cumBe > 0 ? Math.round((cumBePj / cumBe) * 1000) / 10 : 0,
        pctPjBs: cumBs > 0 ? Math.round((cumBsPj / cumBs) * 1000) / 10 : 0,
        cumPlantsBe,
        cumPlantsBs,
      };
    });
  }, [beFiltered, bsFiltered]);

  const beAgingSeries = useMemo(() => {
    const buckets = [
      { tranche: '0 – 2 jours', min: 0, max: 2, count: 0, plants: 0 },
      { tranche: '3 – 6 jours', min: 3, max: 6, count: 0, plants: 0 },
      { tranche: '7 – 14 jours', min: 7, max: 14, count: 0, plants: 0 },
      { tranche: '15 jours et +', min: 15, max: 99999, count: 0, plants: 0 },
    ];
    beFiltered
      .filter((b) => !b.hasBonSortie)
      .forEach((b) => {
        const j = b.joursSansBs ?? 0;
        const target = buckets.find((bk) => j >= bk.min && j <= bk.max);
        if (target) {
          target.count += 1;
          target.plants += Number(b.totalQteAenlever) || 0;
        }
      });
    return buckets;
  }, [beFiltered]);

  const pjDranefSeries = useMemo(() => {
    const map = new Map<
      string,
      { dranef: string; beTotal: number; bePj: number; bsTotal: number; bsPj: number; beSansBs: number }
    >();
    const ensure = (name: string) => {
      const k = normalizeKey(name);
      if (!map.has(k)) {
        map.set(k, { dranef: name, beTotal: 0, bePj: 0, bsTotal: 0, bsPj: 0, beSansBs: 0 });
      }
      return map.get(k)!;
    };
    beFiltered.forEach((b) => {
      const s = ensure(b.dranef);
      s.beTotal += 1;
      if (b.hasAnyAttachment) s.bePj += 1;
      if (!b.hasBonSortie) s.beSansBs += 1;
    });
    bsFiltered.forEach((b) => {
      const s = ensure(b.dranef);
      s.bsTotal += 1;
      if (b.hasPieceJointe) s.bsPj += 1;
    });
    return Array.from(map.values())
      .map((s) => ({
        dranef: shortDranef(s.dranef),
        beTotal: s.beTotal,
        bsTotal: s.bsTotal,
        beSansBs: s.beSansBs,
        tauxPjBe: s.beTotal > 0 ? Math.round((s.bePj / s.beTotal) * 1000) / 10 : 0,
        tauxPjBs: s.bsTotal > 0 ? Math.round((s.bsPj / s.bsTotal) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.beTotal - a.beTotal);
  }, [beFiltered, bsFiltered]);

  const beBsTotals = useMemo(() => {
    const beTotal = beFiltered.length;
    const bePj = beFiltered.filter((b) => b.hasAnyAttachment).length;
    const bsTotal = bsFiltered.length;
    const bsPj = bsFiltered.filter((b) => b.hasPieceJointe).length;
    const beSansBs = beFiltered.filter((b) => !b.hasBonSortie).length;
    return {
      beTotal,
      bePj,
      pctBePj: beTotal > 0 ? Math.round((bePj / beTotal) * 1000) / 10 : 0,
      bsTotal,
      bsPj,
      pctBsPj: bsTotal > 0 ? Math.round((bsPj / bsTotal) * 1000) / 10 : 0,
      beSansBs,
    };
  }, [beFiltered, bsFiltered]);

  if (loading && !pereqData && !regData && !beBsData) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-72 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !pereqData && !regData && !beBsData) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">Données analytiques indisponibles</h2>
        <p className="text-sm text-slate-600">{error}</p>
        <button
          onClick={() => fetchAll(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Réessayer</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {onBackToDashboard && (
              <button
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1 hover:text-slate-900 font-medium whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Tableau de bord</span>
              </button>
            )}
            <span className="text-slate-300">/</span>
            <span className="text-slate-600 font-medium">Analyse de cadence et tendances</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Courbes de tendance : Péréquation définitive, Regarnis et Pièces jointes (BE &amp; BS)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedDranef}
            onChange={(e) => setSelectedDranef(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:border-slate-400"
          >
            <option value="all">Toutes les DRANEF ({dranefOptions.length})</option>
            {dranefOptions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <button
            onClick={() => fetchAll(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Actualisation...' : 'Actualiser'}</span>
          </button>
        </div>
      </div>

      {/* Section Focus Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
          {[
            { id: 'all', label: "Vue d'ensemble", icon: LayoutGrid },
            { id: 'perequation', label: 'Péréquation définitive', icon: Scale },
            { id: 'regarnis', label: 'Regarnis 2ème campagne', icon: Sprout },
            { id: 'pieces_jointes', label: 'Pièces jointes & BE/BS', icon: Paperclip },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = focus === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFocus(tab.id as FocusSection)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {(focus === 'all' || focus === 'regarnis') && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={excludeCancelledReg}
              onChange={(e) => setExcludeCancelledReg(e.target.checked)}
              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span>Exclure regarnis annulés DP/DR et rejetés</span>
          </label>
        )}
      </div>

      {/* Executive Headline KPIs (Dynamic with DRANEF filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Couverture Péréquation</span>
            <Scale className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {pereqTotals.taux.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {pereqTotals.dossiers} dossier(s)
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {fmtShort(pereqTotals.alloue)} alloués / {fmtShort(pereqTotals.besoin)} demandés
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Regarnis 2ème campagne</span>
            <Sprout className="w-4 h-4 text-amber-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {fmtShort(regTotals.plants)}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {regTotals.fiches} fiche(s)
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Taux de réussite moyen : {regTotals.tauxReussiteMoy.toFixed(1)}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Conformité PJ (BE / BS)</span>
            <Paperclip className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {beBsTotals.pctBePj.toFixed(0)}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              BE · {beBsTotals.pctBsPj.toFixed(0)}% BS
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            BE : {beBsTotals.bePj}/{beBsTotals.beTotal} · BS : {beBsTotals.bsPj}/{beBsTotals.bsTotal}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>BE édités sans BS</span>
            <TrendingUp className="w-4 h-4 text-red-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-red-700 font-mono tabular-nums">
              {beBsTotals.beSansBs}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              / {beBsTotals.beTotal} BE
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {beBsTotals.bsTotal} BS créés au total
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SECTION 1 : PIÈCES JOINTES & CADENCE BE -> BS                     */}
      {/* ================================================================= */}
      {(focus === 'all' || focus === 'pieces_jointes') && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
            <h3 className="text-sm font-bold text-slate-900">
              01. Cadence BE → BS et conformité des pièces jointes
            </h3>
            <span className="text-xs text-slate-500">
              Suivi quotidien des émissions, des pièces importées et du retard de création des BS
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Cumul BE édités vs BS créés vs BE sans BS */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Courbe cumulée : BE édités vs BS créés vs écart en attente
                </h4>
                <p className="text-[11px] text-slate-500">
                  Visualise l&apos;accélération du rythme d&apos;enlèvement et l&apos;évolution du stock de BE sans BS
                </p>
              </div>
              <div className="h-72">
                {beBsCadenceSeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Aucune donnée temporelle pour cette sélection.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={beBsCadenceSeries} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gradCumBe" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0f172a" stopOpacity={0.14} />
                          <stop offset="95%" stopColor="#0f172a" stopOpacity={0.01} />
                        </linearGradient>
                        <linearGradient id="gradCumBs" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#15803d" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#15803d" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip content={<CustomTooltip unit="bons" />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area
                        type="monotone"
                        dataKey="cumBe"
                        name="BE édités (cumul)"
                        stroke="#0f172a"
                        strokeWidth={2.2}
                        fill="url(#gradCumBe)"
                      />
                      <Area
                        type="monotone"
                        dataKey="cumBs"
                        name="BS créés (cumul)"
                        stroke="#15803d"
                        strokeWidth={2.2}
                        fill="url(#gradCumBs)"
                      />
                      <Line
                        type="monotone"
                        dataKey="ecartBeSansBs"
                        name="Écart sans BS"
                        stroke="#dc2626"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        dot={{ r: 2.5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Cadence journalière & taux cumulé de pièces jointes */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Cadence journalière BE / BS et % cumulé de pièces jointes
                </h4>
                <p className="text-[11px] text-slate-500">
                  Nombre de bons créés par jour (barres) et progression du taux de dépôt des PJ (courbes %)
                </p>
              </div>
              <div className="h-72">
                {beBsCadenceSeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Aucune donnée temporelle pour cette sélection.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={beBsCadenceSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar yAxisId="left" dataKey="beJour" name="BE / jour" fill="#cbd5e1" radius={[3, 3, 0, 0]} />
                      <Bar yAxisId="left" dataKey="bsJour" name="BS / jour" fill="#86efac" radius={[3, 3, 0, 0]} />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="pctPjBe"
                        name="% BE avec PJ"
                        stroke="#1e40af"
                        strokeWidth={2.2}
                        dot={{ r: 2.5 }}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="pctPjBs"
                        name="% BS avec PJ"
                        stroke="#15803d"
                        strokeWidth={2.2}
                        strokeDasharray="4 3"
                        dot={{ r: 2.5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Vieillissement des BE sans BS */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Distribution d&apos;ancienneté des BE édités sans BS
                </h4>
                <p className="text-[11px] text-slate-500">
                  Identification des tranches de retard (nombre de BE et volume de plants immobilisés)
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={beAgingSeries} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="tranche" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={fmtShort}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="count" name="Nombre de BE" fill="#dc2626" radius={[4, 4, 0, 0]} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="plants"
                      name="Plants en attente"
                      stroke="#0f172a"
                      strokeWidth={2.2}
                      dot={{ r: 4 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Conformité PJ par DRANEF */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Taux de conformité des pièces jointes par DRANEF
                </h4>
                <p className="text-[11px] text-slate-500">
                  Comparatif régional : volumes émis (BE / BS) et % de pièces importées
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={pjDranefSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="dranef" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="beTotal" name="Total BE" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                    <Bar yAxisId="left" dataKey="bsTotal" name="Total BS" fill="#22c55e" radius={[3, 3, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="tauxPjBe" name="% PJ BE" stroke="#1e40af" strokeWidth={2.2} dot={{ r: 3.5 }} />
                    <Line yAxisId="right" type="monotone" dataKey="tauxPjBs" name="% PJ BS" stroke="#b45309" strokeWidth={2.2} strokeDasharray="4 3" dot={{ r: 3.5 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* SECTION 2 : PÉRÉQUATION DÉFINITIVE                                */}
      {/* ================================================================= */}
      {(focus === 'all' || focus === 'perequation') && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
            <h3 className="text-sm font-bold text-slate-900">
              02. Péréquation définitive : cadence d&apos;arbitrage et couverture
            </h3>
            <span className="text-xs text-slate-500">
              Progression cumulée des dossiers, écarts par DRANEF et répartition par type de travaux
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Cumul arbitrage péréquation */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Courbe cumulée des volumes arbitrés (besoin vs alloué)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Chronologie d&apos;ouverture des dossiers de péréquation définitive et taux de couverture cumulé
                </p>
              </div>
              <div className="h-72">
                {pereqCadenceSeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Aucun dossier daté pour cette sélection.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={pereqCadenceSeries} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gradBesoinPereq" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#e11d48" stopOpacity={0.14} />
                          <stop offset="95%" stopColor="#e11d48" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis yAxisId="left" tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area
                        yAxisId="left"
                        type="monotone"
                        dataKey="cumBesoin"
                        name="Besoin cumulé"
                        stroke="#e11d48"
                        strokeWidth={2}
                        fill="url(#gradBesoinPereq)"
                      />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="cumAlloue"
                        name="Alloué cumulé"
                        stroke="#0f172a"
                        strokeWidth={2.4}
                        dot={{ r: 3 }}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="tauxCumule"
                        name="% Couverture cumulée"
                        stroke="#15803d"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        dot={{ r: 2.5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Couverture par DRANEF */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Besoin vs Alloué et courbe de couverture (%) par DRANEF
                </h4>
                <p className="text-[11px] text-slate-500">
                  Classement décroissant des volumes demandés en péréquation définitive
                </p>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={pereqDranefSeries} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="dranef" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis yAxisId="left" tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine yAxisId="right" y={100} stroke="#94a3b8" strokeDasharray="3 3" />
                    <Bar yAxisId="left" dataKey="besoin" name="Besoin initial" fill="#fecdd3" radius={[3, 3, 0, 0]} />
                    <Bar yAxisId="left" dataKey="alloue" name="Qté allouée" fill="#e11d48" radius={[3, 3, 0, 0]} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="tauxCouverture"
                      name="% Couverture"
                      stroke="#0f172a"
                      strokeWidth={2.2}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Répartition par type de périmètre */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Arbitrage par type de périmètre (Nouvelles plantations, Regarnis, Ajournés)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Comparaison directe entre besoin initial, quantité allouée et déficit restant
                </p>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pereqTypeSeries} layout="vertical" margin={{ top: 4, right: 24, left: 40, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis type="category" dataKey="type" width={160} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip content={<CustomTooltip unit="plants" />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="alloue" name="Alloué" stackId="a" fill="#e11d48" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="manquant" name="Manquant" stackId="a" fill="#cbd5e1" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* SECTION 3 : REGARNIS 2ÈME CAMPAGNE                                */}
      {/* ================================================================= */}
      {(focus === 'all' || focus === 'regarnis') && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
            <h3 className="text-sm font-bold text-slate-900">
              03. Regarnis 2ème campagne : évolution pluriannuelle et mortalité
            </h3>
            <span className="text-xs text-slate-500">
              Dynamique par CP Regarnis, par CP d&apos;origine et courbe des évaluations de réussite
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Évolution par CP Regarnis (ANEF vs Entreprise + Taux de réussite) */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Cadence des volumes par CP Regarnis et taux de réussite moyen
                </h4>
                <p className="text-[11px] text-slate-500">
                  Plants fournis par l&apos;ANEF vs à la charge de l&apos;entreprise, avec courbe de réussite (%)
                </p>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={regByCpRegarni} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="cp" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis yAxisId="left" tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="anef" stackId="p" name="Plants ANEF" fill="#b45309" radius={[0, 0, 0, 0]} />
                    <Bar yAxisId="left" dataKey="entreprise" stackId="p" name="À charge entreprise" fill="#fcd34d" radius={[3, 3, 0, 0]} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="tauxReussite"
                      name="% Taux de réussite"
                      stroke="#15803d"
                      strokeWidth={2.4}
                      connectNulls
                      dot={{ r: 3.5 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Évolution mensuelle des évaluations (Réussite vs Mortalité) */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Courbe temporelle : réussite vs mortalité constatée
                </h4>
                <p className="text-[11px] text-slate-500">
                  Tendance mensuelle issue des dates d&apos;évaluation des fiches BR
                </p>
              </div>
              <div className="h-72">
                {regEvalTrendSeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Aucune évaluation datée pour cette sélection.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={regEvalTrendSeries} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} />
                      <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine y={50} stroke="#cbd5e1" strokeDasharray="3 3" />
                      <Line
                        type="monotone"
                        dataKey="tauxReussite"
                        name="% Réussite moyen"
                        stroke="#15803d"
                        strokeWidth={2.3}
                        connectNulls
                        dot={{ r: 2.5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="tauxMortalite"
                        name="% Mortalité moyen"
                        stroke="#dc2626"
                        strokeWidth={2.3}
                        strokeDasharray="5 4"
                        connectNulls
                        dot={{ r: 2.5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Volume par CP de la fiche d'origine */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3">
                <h4 className="text-xs font-bold text-slate-900">
                  Volume de regarnis et nombre de fiches selon le CP de la fiche d&apos;origine
                </h4>
                <p className="text-[11px] text-slate-500">
                  Identifie quelles campagnes initiales de plantation génèrent le plus de besoins en regarnis 2ème campagne
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={regByCpOrigine} margin={{ top: 8, right: 16, left: -4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="cp" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis yAxisId="left" tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="plants" name="Plants regarnis" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="fiches"
                      name="Nombre de fiches BR"
                      stroke="#0f172a"
                      strokeWidth={2.4}
                      dot={{ r: 3.5 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
