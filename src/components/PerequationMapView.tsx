import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import * as XLSX from 'xlsx';
import {
  Map as MapIcon,
  Search,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Crosshair,
  FileSpreadsheet,
  AlertTriangle,
  ArrowRight,
  X,
  RefreshCw,
} from 'lucide-react';
import { PerequationLigne, PepiniereGeo } from '../types/perequation';
import { StockLotRow } from '../types/stockPerequation';
import {
  buildPepiniereGeoLookup,
  resolvePepiniereGeo,
  runPerequationOptimization,
  isUnsatisfiedLine,
  normKey,
  normDranef,
  haversineKm,
} from '../utils/perequationOptimizer';

interface PerequationMapViewProps {
  lines: PerequationLigne[];
  stockLots: StockLotRow[];
  pepinieresGeo: PepiniereGeo[];
  loadingStock: boolean;
  onRefreshStock: () => void;
  focusedLineId?: string | null;
  onClearFocus?: () => void;
}

type StatusFilter = 'all' | 'satisfait' | 'partiel' | 'insatisfait';

function fmt(n: number | null | undefined): string {
  return (Number(n) || 0).toLocaleString('fr-FR');
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLineStatusKey(l: PerequationLigne): 'satisfait' | 'partiel' | 'insatisfait' {
  const st = normKey(l.etat);
  if (st.includes('partiel')) return 'partiel';
  if (st.includes('insatisfait') || (Number(l.qteAllouee) || 0) === 0 && (Number(l.qteManquante) || 0) > 0) {
    return 'insatisfait';
  }
  if ((Number(l.qteManquante) || 0) > 0) return 'partiel';
  return 'satisfait';
}

function getActualPepiniereName(l: PerequationLigne): string {
  const enlev = (l.pepiniereEnlevement || '').trim();
  if (enlev && enlev !== '-') return enlev;
  const appro = (l.pepiniereApprovisionnement || '').trim();
  if (appro && appro !== '-') return appro;
  const prev = (l.pepinierePrevue || '').trim();
  if (prev && prev !== '-') return prev;
  return '';
}

function isRealEnlevement(l: PerequationLigne): boolean {
  const enlev = (l.pepiniereEnlevement || '').trim();
  if (enlev && enlev !== '-') return true;
  const appro = (l.pepiniereApprovisionnement || '').trim();
  return Boolean(appro && appro !== '-');
}

interface EnrichedMapLine {
  line: PerequationLigne;
  statusKey: 'satisfait' | 'partiel' | 'insatisfait';
  pepName: string;
  pepSourceType: 'enlevement' | 'prevue' | 'none';
  hasPerimCoords: boolean;
  pepLat: number | null;
  pepLng: number | null;
  pepDranef: string;
  distKm: number | null;
}

interface DpanefGroup {
  key: string;
  dranef: string;
  dpanef: string;
  nbPerimetres: number;
  nbSatisfait: number;
  nbPartiel: number;
  nbInsatisfait: number;
  besoinTotal: number;
  alloueTotal: number;
  manquantTotal: number;
  pepinieresSummary: { name: string; count: number; qtyAlloue: number; isEnlevement: boolean }[];
  items: EnrichedMapLine[];
}

export const PerequationMapView: React.FC<PerequationMapViewProps> = ({
  lines,
  stockLots,
  pepinieresGeo,
  loadingStock,
  onRefreshStock,
  focusedLineId,
  onClearFocus,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const sectionRef = useRef<HTMLDivElement | null>(null);

  const [dranefFilter, setDranefFilter] = useState<string>('all');
  const [dpanefFilter, setDpanefFilter] = useState<string>('all');
  const [pepiniereFilter, setPepiniereFilter] = useState<string>('all');
  const [essenceFilter, setEssenceFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState<string>('');

  const [showRealLinks, setShowRealLinks] = useState<boolean>(true);
  const [showOptLinks, setShowOptLinks] = useState<boolean>(true);
  const [showPepinieres, setShowPepinieres] = useState<boolean>(true);

  const [expandedDpanefs, setExpandedDpanefs] = useState<Record<string, boolean>>({});
  const [activeLineId, setActiveLineId] = useState<string | null>(null);

  const pepLookup = useMemo(() => buildPepiniereGeoLookup(pepinieresGeo), [pepinieresGeo]);

  // Run optimization across all passed lines so recommendations are globally consistent (no double counting)
  const optimizationResult = useMemo(
    () => runPerequationOptimization(lines, stockLots, pepinieresGeo, 'inter_dranef', 'nearest'),
    [lines, stockLots, pepinieresGeo]
  );

  const optPlanByLineId = useMemo(() => {
    const map = new Map<string, (typeof optimizationResult.plans)[number]>();
    for (const p of optimizationResult.plans) {
      map.set(p.line.id, p);
    }
    return map;
  }, [optimizationResult.plans]);

  // Remaining stock totals per nursery (normalized key)
  const stockByPepKey = useMemo(() => {
    const map = new Map<
      string,
      { name: string; dranef: string; totalRestant: number; nbLots: number; essences: Set<string>; lat: number | null; lng: number | null }
    >();
    for (const lot of stockLots) {
      if ((lot.stockRestant || 0) <= 0) continue;
      const k = normKey(lot.pepiniere);
      if (!k) continue;
      const geo = resolvePepiniereGeo(lot.pepiniere, pepLookup);
      if (!map.has(k)) {
        map.set(k, {
          name: lot.pepiniere,
          dranef: lot.dranefOwner,
          totalRestant: 0,
          nbLots: 0,
          essences: new Set(),
          lat: geo?.lat ?? null,
          lng: geo?.lng ?? null,
        });
      }
      const entry = map.get(k)!;
      entry.totalRestant += lot.stockRestant;
      entry.nbLots++;
      if (lot.essence) entry.essences.add(lot.essence);
    }
    return map;
  }, [stockLots, pepLookup]);

  const missingStockNurseries = useMemo(() => {
    const out: { name: string; dranef: string; restant: number }[] = [];
    for (const v of stockByPepKey.values()) {
      if (v.lat == null || v.lng == null) {
        out.push({ name: v.name, dranef: v.dranef, restant: v.totalRestant });
      }
    }
    return out;
  }, [stockByPepKey]);

  // Enrich every perimeter line with resolved nursery coords
  const enrichedLines = useMemo<EnrichedMapLine[]>(() => {
    return lines.map((line) => {
      const pepName = getActualPepiniereName(line);
      const isEnlev = isRealEnlevement(line);
      const pepSourceType: 'enlevement' | 'prevue' | 'none' = pepName
        ? isEnlev
          ? 'enlevement'
          : 'prevue'
        : 'none';

      let pepLat = line.pepiniereLat ?? null;
      let pepLng = line.pepiniereLng ?? null;
      let pepDranef = '';
      if (pepName) {
        const resolved = resolvePepiniereGeo(pepName, pepLookup);
        if (resolved) {
          if (pepLat == null || pepLng == null) {
            pepLat = resolved.lat ?? null;
            pepLng = resolved.lng ?? null;
          }
          pepDranef = resolved.dranef || '';
        }
      }

      const hasPerimCoords =
        typeof line.centroidLat === 'number' &&
        typeof line.centroidLng === 'number' &&
        Number.isFinite(line.centroidLat) &&
        Number.isFinite(line.centroidLng);

      let distKm: number | null = line.distanceKm ?? null;
      if (distKm == null && hasPerimCoords && pepLat != null && pepLng != null) {
        distKm = haversineKm(line.centroidLat!, line.centroidLng!, pepLat, pepLng);
      }

      return {
        line,
        statusKey: getLineStatusKey(line),
        pepName,
        pepSourceType,
        hasPerimCoords,
        pepLat,
        pepLng,
        pepDranef,
        distKm,
      };
    });
  }, [lines, pepLookup]);

  // Filter options
  const dranefOptions = useMemo(
    () => Array.from(new Set(enrichedLines.map((e) => e.line.dranef).filter(Boolean))).sort(),
    [enrichedLines]
  );

  const dpanefOptions = useMemo(() => {
    const base =
      dranefFilter === 'all'
        ? enrichedLines
        : enrichedLines.filter((e) => e.line.dranef === dranefFilter);
    return Array.from(new Set(base.map((e) => e.line.dpanef).filter(Boolean))).sort();
  }, [enrichedLines, dranefFilter]);

  const pepiniereOptions = useMemo(() => {
    const base = enrichedLines.filter((e) => {
      if (dranefFilter !== 'all' && e.line.dranef !== dranefFilter) return false;
      if (dpanefFilter !== 'all' && e.line.dpanef !== dpanefFilter) return false;
      return Boolean(e.pepName);
    });
    return Array.from(new Set(base.map((e) => e.pepName))).sort();
  }, [enrichedLines, dranefFilter, dpanefFilter]);

  const essenceOptions = useMemo(
    () => Array.from(new Set(enrichedLines.map((e) => e.line.essence).filter(Boolean))).sort(),
    [enrichedLines]
  );

  // Reset cascading DPANEF if no longer valid
  useEffect(() => {
    if (dpanefFilter !== 'all' && !dpanefOptions.includes(dpanefFilter)) {
      setDpanefFilter('all');
    }
  }, [dpanefFilter, dpanefOptions]);

  // Filtered enriched lines
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedLines.filter((item) => {
      const l = item.line;
      if (dranefFilter !== 'all' && l.dranef !== dranefFilter) return false;
      if (dpanefFilter !== 'all' && l.dpanef !== dpanefFilter) return false;
      if (pepiniereFilter !== 'all' && normKey(item.pepName) !== normKey(pepiniereFilter)) {
        return false;
      }
      if (essenceFilter !== 'all' && l.essence !== essenceFilter) return false;
      if (statusFilter !== 'all' && item.statusKey !== statusFilter) return false;
      if (q) {
        const hay = [
          l.nomPerimetre,
          l.codeAction,
          l.numMarche,
          l.dranef,
          l.dpanef,
          l.essence,
          item.pepName,
          l.identifiantStock,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedLines, dranefFilter, dpanefFilter, pepiniereFilter, essenceFilter, statusFilter, search]);

  // DPANEF grouped breakdown table
  const dpanefGroups = useMemo<DpanefGroup[]>(() => {
    const map = new Map<
      string,
      {
        dranef: string;
        dpanef: string;
        nbSatisfait: number;
        nbPartiel: number;
        nbInsatisfait: number;
        besoinTotal: number;
        alloueTotal: number;
        manquantTotal: number;
        peps: Map<string, { name: string; count: number; qtyAlloue: number; isEnlevement: boolean }>;
        items: EnrichedMapLine[];
      }
    >();

    for (const item of filteredItems) {
      const dr = item.line.dranef || 'Non renseigné';
      const dp = item.line.dpanef || 'Non renseigné';
      const key = `${dr}::${dp}`;
      if (!map.has(key)) {
        map.set(key, {
          dranef: dr,
          dpanef: dp,
          nbSatisfait: 0,
          nbPartiel: 0,
          nbInsatisfait: 0,
          besoinTotal: 0,
          alloueTotal: 0,
          manquantTotal: 0,
          peps: new Map(),
          items: [],
        });
      }
      const g = map.get(key)!;
      if (item.statusKey === 'satisfait') g.nbSatisfait++;
      else if (item.statusKey === 'partiel') g.nbPartiel++;
      else g.nbInsatisfait++;
      g.besoinTotal += Number(item.line.besoinInitial) || 0;
      g.alloueTotal += Number(item.line.qteAllouee) || 0;
      g.manquantTotal += Number(item.line.qteManquante) || 0;
      g.items.push(item);

      if (item.pepName) {
        const pk = normKey(item.pepName);
        if (!g.peps.has(pk)) {
          g.peps.set(pk, {
            name: item.pepName,
            count: 0,
            qtyAlloue: 0,
            isEnlevement: item.pepSourceType === 'enlevement',
          });
        }
        const pe = g.peps.get(pk)!;
        pe.count++;
        pe.qtyAlloue += Number(item.line.qteAllouee) || 0;
        if (item.pepSourceType === 'enlevement') pe.isEnlevement = true;
      }
    }

    return Array.from(map.entries())
      .map(([key, g]) => ({
        key,
        dranef: g.dranef,
        dpanef: g.dpanef,
        nbPerimetres: g.items.length,
        nbSatisfait: g.nbSatisfait,
        nbPartiel: g.nbPartiel,
        nbInsatisfait: g.nbInsatisfait,
        besoinTotal: g.besoinTotal,
        alloueTotal: g.alloueTotal,
        manquantTotal: g.manquantTotal,
        pepinieresSummary: Array.from(g.peps.values()).sort((a, b) => b.qtyAlloue - a.qtyAlloue || b.count - a.count),
        items: g.items.sort((a, b) => b.line.qteManquante - a.line.qteManquante || b.line.besoinInitial - a.line.besoinInitial),
      }))
      .sort((a, b) => a.dranef.localeCompare(b.dranef, 'fr') || a.dpanef.localeCompare(b.dpanef, 'fr'));
  }, [filteredItems]);

  // Compute KPI counts
  const mapStats = useMemo(() => {
    const georef = filteredItems.filter((i) => i.hasPerimCoords).length;
    const realLinks = filteredItems.filter(
      (i) => i.hasPerimCoords && i.pepLat != null && i.pepLng != null
    ).length;
    let optLinks = 0;
    const activePepKeys = new Set<string>();
    for (const item of filteredItems) {
      if (item.pepName) activePepKeys.add(normKey(item.pepName));
      if (isUnsatisfiedLine(item.line)) {
        const plan = optPlanByLineId.get(item.line.id);
        if (plan) {
          for (const st of plan.steps) {
            if (item.hasPerimCoords && st.pepLat != null && st.pepLng != null) {
              optLinks++;
            }
          }
        }
      }
    }
    return {
      total: filteredItems.length,
      georef,
      dpanefCount: dpanefGroups.length,
      activePepCount: activePepKeys.size,
      stockPepCount: stockByPepKey.size,
      realLinks,
      optLinks,
    };
  }, [filteredItems, dpanefGroups.length, optPlanByLineId, stockByPepKey.size]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [32.2, -6.4],
      zoom: 6,
      minZoom: 4,
      maxZoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    // Ensure clean layout sizing once mounted inside tab view
    const t = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      markerMapRef.current.clear();
    };
  }, []);

  // Re-render markers and flow lines whenever filters or toggles change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markerMapRef.current.clear();

    const boundsPoints: L.LatLngExpression[] = [];

    // Track nurseries touched by filtered real flows or recommendations
    const nurseryMeta = new Map<
      string,
      {
        name: string;
        dranef: string;
        lat: number;
        lng: number;
        servedCount: number;
        servedQty: number;
        recommendedQty: number;
        stockRestant: number;
        essences: Set<string>;
      }
    >();

    const registerNursery = (
      name: string,
      dranef: string,
      lat: number,
      lng: number
    ) => {
      const k = normKey(name);
      if (!nurseryMeta.has(k)) {
        const stockInfo = stockByPepKey.get(k);
        nurseryMeta.set(k, {
          name,
          dranef: dranef || stockInfo?.dranef || '',
          lat,
          lng,
          servedCount: 0,
          servedQty: 0,
          recommendedQty: 0,
          stockRestant: stockInfo?.totalRestant || 0,
          essences: new Set(stockInfo ? Array.from(stockInfo.essences) : []),
        });
      }
      return nurseryMeta.get(k)!;
    };

    // 1. Draw real flow polylines (périmètre → pépinière)
    if (showRealLinks) {
      for (const item of filteredItems) {
        if (!item.hasPerimCoords || item.pepLat == null || item.pepLng == null) continue;
        const l = item.line;
        const color =
          item.statusKey === 'satisfait'
            ? '#059669'
            : item.statusKey === 'partiel'
            ? '#d97706'
            : '#64748b';
        const isActive = activeLineId === l.id;

        const poly = L.polyline(
          [
            [l.centroidLat!, l.centroidLng!],
            [item.pepLat, item.pepLng],
          ],
          {
            color,
            weight: isActive ? 3 : 1.4,
            opacity: isActive ? 0.95 : 0.42,
          }
        );

        poly.bindTooltip(
          `${escapeHtml(l.nomPerimetre)} → ${escapeHtml(item.pepName)} (${fmt(l.qteAllouee)} pl.)${
            item.distKm != null ? ` · ${item.distKm} km` : ''
          }`,
          { sticky: true, direction: 'top' }
        );
        poly.addTo(group);
      }
    }

    // 2. Draw optimized inter-DRANEF recommendation polylines (dashed rose)
    if (showOptLinks) {
      for (const item of filteredItems) {
        if (!item.hasPerimCoords || !isUnsatisfiedLine(item.line)) continue;
        const plan = optPlanByLineId.get(item.line.id);
        if (!plan || plan.steps.length === 0) continue;
        const isActive = activeLineId === item.line.id;

        for (const step of plan.steps) {
          if (step.pepLat == null || step.pepLng == null) continue;
          const poly = L.polyline(
            [
              [item.line.centroidLat!, item.line.centroidLng!],
              [step.pepLat, step.pepLng],
            ],
            {
              color: '#e11d48',
              weight: isActive ? 3 : 1.8,
              opacity: isActive ? 0.98 : 0.62,
              dashArray: '5, 6',
            }
          );
          poly.bindTooltip(
            `Recommandation: ${escapeHtml(item.line.nomPerimetre)} ← ${escapeHtml(
              step.pepiniere
            )} (${escapeHtml(step.dranefSource)}) · +${fmt(step.qtyProposed)} pl.${
              step.distanceKm != null ? ` · ${step.distanceKm} km` : ''
            }`,
            { sticky: true, direction: 'top' }
          );
          poly.addTo(group);

          const nm = registerNursery(step.pepiniere, step.dranefSource, step.pepLat, step.pepLng);
          nm.recommendedQty += step.qtyProposed;
          nm.essences.add(step.essence);
        }
      }
    }

    // Register nurseries from real flows & remaining stock
    for (const item of filteredItems) {
      if (item.pepName && item.pepLat != null && item.pepLng != null) {
        const nm = registerNursery(item.pepName, item.pepDranef, item.pepLat, item.pepLng);
        nm.servedCount++;
        nm.servedQty += Number(item.line.qteAllouee) || 0;
        if (item.line.essence) nm.essences.add(item.line.essence);
      }
    }

    // Include remaining-stock nurseries even if not yet linked to filtered lines (when unfiltered or opt links shown)
    if (showPepinieres && showOptLinks && pepiniereFilter === 'all') {
      for (const stockInfo of stockByPepKey.values()) {
        if (stockInfo.lat == null || stockInfo.lng == null) continue;
        if (essenceFilter !== 'all') {
          const hasEss = Array.from(stockInfo.essences).some(
            (es) => normKey(es) === normKey(essenceFilter)
          );
          if (!hasEss) continue;
        }
        registerNursery(stockInfo.name, stockInfo.dranef, stockInfo.lat, stockInfo.lng);
      }
    }

    // 3. Draw perimeter circle markers
    for (const item of filteredItems) {
      if (!item.hasPerimCoords) continue;
      const l = item.line;
      const lat = l.centroidLat!;
      const lng = l.centroidLng!;
      boundsPoints.push([lat, lng]);

      const fillColor =
        item.statusKey === 'satisfait'
          ? '#059669'
          : item.statusKey === 'partiel'
          ? '#d97706'
          : '#e11d48';
      const isFocused = activeLineId === l.id || focusedLineId === l.id;

      const marker = L.circleMarker([lat, lng], {
        radius: isFocused ? 9 : item.statusKey === 'insatisfait' ? 6.5 : 5.5,
        fillColor,
        color: isFocused ? '#0f172a' : '#ffffff',
        weight: isFocused ? 2.8 : 1.4,
        opacity: 1,
        fillOpacity: 0.9,
      });

      const plan = optPlanByLineId.get(l.id);
      const optHtml =
        plan && plan.steps.length > 0
          ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed #fda4af;">
               <div style="font-size:10px;font-weight:700;color:#be123c;text-transform:uppercase;margin-bottom:3px;">
                 Stock disponible (autres DRANEFs)
               </div>
               ${plan.steps
                 .slice(0, 3)
                 .map(
                   (s) => `<div style="font-size:11px;color:#1e293b;margin-bottom:2px;">
                     <strong>${escapeHtml(s.pepiniere)}</strong> (${escapeHtml(s.dranefSource)}) :
                     +${fmt(s.qtyProposed)} pl.${s.distanceKm != null ? ` · ${s.distanceKm} km` : ''}
                   </div>`
                 )
                 .join('')}
               ${
                 plan.steps.length > 3
                   ? `<div style="font-size:10px;color:#64748b;">+ ${plan.steps.length - 3} autre(s) lot(s)</div>`
                   : ''
               }
             </div>`
          : '';

      const statusLabel =
        item.statusKey === 'satisfait'
          ? 'Satisfait'
          : item.statusKey === 'partiel'
          ? 'Partiellement satisfait'
          : 'Insatisfait';
      const statusColor =
        item.statusKey === 'satisfait'
          ? '#065f46'
          : item.statusKey === 'partiel'
          ? '#92400e'
          : '#9f1239';

      const popupHtml = `
        <div style="min-width:230px;max-width:290px;font-family:inherit;line-height:1.35;">
          <div style="font-size:10px;font-weight:700;color:${statusColor};text-transform:uppercase;letter-spacing:0.04em;margin-bottom:2px;">
            ${escapeHtml(statusLabel)}
          </div>
          <div style="font-size:13px;font-weight:800;color:#0f172a;margin-bottom:2px;">
            ${escapeHtml(l.nomPerimetre)}
          </div>
          <div style="font-size:11px;color:#475569;margin-bottom:6px;">
            <strong>DPANEF :</strong> ${escapeHtml(l.dpanef)} · ${escapeHtml(l.dranef)}<br/>
            <strong>Code :</strong> ${escapeHtml(l.codeAction)} · <strong>Marché :</strong> ${escapeHtml(l.numMarche)}<br/>
            <strong>Essence :</strong> <em>${escapeHtml(l.essence)}</em>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:5px;font-size:11px;margin-bottom:6px;">
            <div><span style="display:block;font-size:9px;color:#64748b;">Besoin</span><strong>${fmt(l.besoinInitial)}</strong></div>
            <div><span style="display:block;font-size:9px;color:#059669;">Alloué</span><strong style="color:#065f46;">${fmt(l.qteAllouee)}</strong></div>
            <div><span style="display:block;font-size:9px;color:#be123c;">Manquant</span><strong style="color:#be123c;">${fmt(l.qteManquante)}</strong></div>
          </div>
          <div style="font-size:11px;color:#1e293b;">
            <strong>Pépinière ${item.pepSourceType === 'enlevement' ? "d'enlèvement" : 'prévue'} :</strong>
            ${escapeHtml(item.pepName || 'Non renseignée')}
            ${item.distKm != null ? `<span style="color:#64748b;"> · ${item.distKm} km</span>` : ''}
          </div>
          ${optHtml}
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => setActiveLineId(l.id));
      marker.addTo(group);
      markerMapRef.current.set(l.id, marker);
    }

    // 4. Draw nursery square icons
    if (showPepinieres) {
      for (const [k, nm] of nurseryMeta.entries()) {
        boundsPoints.push([nm.lat, nm.lng]);
        const isSelected = pepiniereFilter !== 'all' && normKey(pepiniereFilter) === k;
        const hasStock = nm.stockRestant > 0;
        const isRec = nm.recommendedQty > 0;
        const size = isSelected ? 16 : hasStock || nm.servedCount > 0 ? 12 : 9;
        const bg = isSelected
          ? '#be123c'
          : isRec
          ? '#0f172a'
          : hasStock
          ? '#0f766e'
          : '#334155';
        const border = isSelected ? '#ffe4e6' : hasStock ? '#99f6e4' : '#ffffff';

        const icon = L.divIcon({
          className: '',
          html: `<div style="width:${size}px;height:${size}px;background:${bg};border:2px solid ${border};border-radius:3px;box-shadow:0 1px 3px rgba(15,23,42,0.35);cursor:pointer;"></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const nMarker = L.marker([nm.lat, nm.lng], { icon, zIndexOffset: 200 });
        const essList = Array.from(nm.essences).slice(0, 6).join(', ');
        const nPopup = `
          <div style="min-width:210px;font-family:inherit;line-height:1.35;">
            <div style="font-size:10px;font-weight:700;color:#334155;text-transform:uppercase;letter-spacing:0.04em;">
              Pépinière
            </div>
            <div style="font-size:13px;font-weight:800;color:#0f172a;margin-bottom:2px;">
              ${escapeHtml(nm.name)}
            </div>
            <div style="font-size:11px;color:#475569;margin-bottom:6px;">
              DRANEF : <strong>${escapeHtml(nm.dranef || '—')}</strong>
            </div>
            <div style="font-size:11px;color:#1e293b;space-y:2px;">
              <div>Périmètres servis (filtre) : <strong>${nm.servedCount}</strong> (${fmt(nm.servedQty)} pl.)</div>
              <div>Stock restant disponible : <strong style="color:#0f766e;">${fmt(nm.stockRestant)} pl.</strong></div>
              ${
                nm.recommendedQty > 0
                  ? `<div>Recommandé (inter-DRANEF) : <strong style="color:#be123c;">+${fmt(nm.recommendedQty)} pl.</strong></div>`
                  : ''
              }
              ${
                essList
                  ? `<div style="margin-top:4px;font-size:10px;color:#64748b;"><em>Essences : ${escapeHtml(essList)}</em></div>`
                  : ''
              }
              <div style="margin-top:6px;font-size:10px;color:#be123c;font-weight:700;">
                Cliquez à nouveau ou utilisez le filtre pour isoler ses périmètres.
              </div>
            </div>
          </div>
        `;
        nMarker.bindPopup(nPopup);
        nMarker.on('click', () => {
          setPepiniereFilter((prev) => (normKey(prev) === k ? 'all' : nm.name));
        });
        nMarker.addTo(group);
      }
    }

    // Fit bounds automatically only when not focusing a specific perimeter
    if (!focusedLineId && !activeLineId && boundsPoints.length > 0) {
      const b = L.latLngBounds(boundsPoints);
      if (b.isValid()) {
        map.fitBounds(b, { padding: [36, 36], maxZoom: 10 });
      }
    }
  }, [
    filteredItems,
    showRealLinks,
    showOptLinks,
    showPepinieres,
    optPlanByLineId,
    stockByPepKey,
    pepiniereFilter,
    essenceFilter,
    activeLineId,
    focusedLineId,
  ]);

  // Handle external focus request from Optimization view
  useEffect(() => {
    if (!focusedLineId) return;
    const target = enrichedLines.find((e) => e.line.id === focusedLineId);
    if (!target) return;

    // Reset conflicting filters so the target perimeter is visible
    if (dranefFilter !== 'all' && dranefFilter !== target.line.dranef) setDranefFilter('all');
    if (dpanefFilter !== 'all' && dpanefFilter !== target.line.dpanef) setDpanefFilter('all');
    if (pepiniereFilter !== 'all') setPepiniereFilter('all');
    if (essenceFilter !== 'all') setEssenceFilter('all');
    if (statusFilter !== 'all') setStatusFilter('all');

    setActiveLineId(focusedLineId);
    const key = `${target.line.dranef || 'Non renseigné'}::${target.line.dpanef || 'Non renseigné'}`;
    setExpandedDpanefs((prev) => ({ ...prev, [key]: true }));

    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    const timer = window.setTimeout(() => {
      const map = mapInstanceRef.current;
      const marker = markerMapRef.current.get(focusedLineId);
      if (map && target.hasPerimCoords) {
        map.setView([target.line.centroidLat!, target.line.centroidLng!], 10, { animate: true });
        if (marker) marker.openPopup();
      }
    }, 200);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedLineId]);

  const focusPerimeterOnMap = (item: EnrichedMapLine) => {
    setActiveLineId(item.line.id);
    const map = mapInstanceRef.current;
    if (!map || !item.hasPerimCoords) return;
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    map.setView([item.line.centroidLat!, item.line.centroidLng!], 10, { animate: true });
    window.setTimeout(() => {
      markerMapRef.current.get(item.line.id)?.openPopup();
    }, 180);
  };

  const resetFilters = () => {
    setDranefFilter('all');
    setDpanefFilter('all');
    setPepiniereFilter('all');
    setEssenceFilter('all');
    setStatusFilter('all');
    setSearch('');
    setActiveLineId(null);
    onClearFocus?.();
  };

  const hasFilters =
    dranefFilter !== 'all' ||
    dpanefFilter !== 'all' ||
    pepiniereFilter !== 'all' ||
    essenceFilter !== 'all' ||
    statusFilter !== 'all' ||
    search.trim() !== '';

  const toggleAllDpanefs = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    for (const g of dpanefGroups) next[g.key] = expand;
    setExpandedDpanefs(next);
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const detailRows = filteredItems.map((item) => {
      const l = item.line;
      const plan = optPlanByLineId.get(l.id);
      const topRec = plan?.steps[0];
      return {
        DRANEF: l.dranef,
        DPANEF: l.dpanef,
        'N° Marché': l.numMarche,
        'Nom périmètre': l.nomPerimetre,
        'Code action': l.codeAction,
        Essence: l.essence,
        État: l.etat,
        'Besoin initial': l.besoinInitial,
        'Qté allouée': l.qteAllouee,
        'Qté manquante': l.qteManquante,
        'Pépinière (source)': item.pepName || '—',
        'Type source': item.pepSourceType === 'enlevement' ? "Enlèvement" : item.pepSourceType === 'prevue' ? 'Prévue' : '—',
        'Distance (km)': item.distKm ?? '',
        'Lat périmètre': l.centroidLat ?? '',
        'Lng périmètre': l.centroidLng ?? '',
        'Pépinière recommandée (autre DRANEF)': topRec ? `${topRec.pepiniere} (${topRec.dranefSource})` : '',
        'Qté recommandée': topRec ? topRec.qtyProposed : '',
      };
    });
    const dpanefRows = dpanefGroups.map((g) => ({
      DRANEF: g.dranef,
      DPANEF: g.dpanef,
      'Nb périmètres': g.nbPerimetres,
      Satisfait: g.nbSatisfait,
      Partiel: g.nbPartiel,
      Insatisfait: g.nbInsatisfait,
      'Besoin total': g.besoinTotal,
      'Alloué total': g.alloueTotal,
      'Manquant total': g.manquantTotal,
      'Pépinières utilisées': g.pepinieresSummary
        .map((p) => `${p.name} (${p.count} pér. · ${fmt(p.qtyAlloue)} pl.)`)
        .join(' | '),
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dpanefRows), 'Par DPANEF');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'Périmètres & Pépinières');
    XLSX.writeFile(wb, `Carte_Perimetres_DPANEF_Pepinieres_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const focusedLineObj = useMemo(
    () => (activeLineId ? enrichedLines.find((e) => e.line.id === activeLineId) || null : null),
    [activeLineId, enrichedLines]
  );

  // Determine whether a nursery label is inter-DRANEF vs same-DRANEF for summary chip tone
  const focusedOptPlan = focusedLineObj ? optPlanByLineId.get(focusedLineObj.line.id) : null;
  const focusedDranefNorm = focusedLineObj ? normDranef(focusedLineObj.line.dranef) : '';

  return (
    <div ref={sectionRef} className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Périmètres affichés
          </span>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {fmt(mapStats.georef)} <span className="text-xs font-semibold text-slate-400">/ {fmt(mapStats.total)}</span>
          </div>
          <span className="text-[10px] text-slate-500">géoréférencés sur la carte</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            DPANEF représentées
          </span>
          <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
            {fmt(mapStats.dpanefCount)}
          </div>
          <span className="text-[10px] text-slate-500">avec détail pépinière</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Pépinières actives
          </span>
          <div className="text-xl font-black text-teal-800 font-mono tabular-nums">
            {fmt(mapStats.activePepCount)}
          </div>
          <span className="text-[10px] text-slate-500">{fmt(mapStats.stockPepCount)} avec stock restant</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Flux réels tracés
          </span>
          <div className="text-xl font-black text-emerald-700 font-mono tabular-nums">
            {fmt(mapStats.realLinks)}
          </div>
          <span className="text-[10px] text-slate-500">périmètre → pépinière</span>
        </div>

        <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 block mb-1">
            Liens optimisés
          </span>
          <div className="text-xl font-black text-rose-700 font-mono tabular-nums">
            {fmt(mapStats.optLinks)}
          </div>
          <span className="text-[10px] text-rose-700">recos inter-DRANEF</span>
        </div>
      </div>

      {/* Filters & Layer Toggles Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              DRANEF
            </label>
            <select
              value={dranefFilter}
              onChange={(e) => setDranefFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-rose-400"
            >
              <option value="all">Toutes ({dranefOptions.length})</option>
              {dranefOptions.map((dr) => (
                <option key={dr} value={dr}>{dr}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              DPANEF
            </label>
            <select
              value={dpanefFilter}
              onChange={(e) => setDpanefFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-rose-400"
            >
              <option value="all">Toutes ({dpanefOptions.length})</option>
              {dpanefOptions.map((dp) => (
                <option key={dp} value={dp}>{dp}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Pépinière
            </label>
            <select
              value={pepiniereFilter}
              onChange={(e) => setPepiniereFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-rose-400"
            >
              <option value="all">Toutes ({pepiniereOptions.length})</option>
              {pepiniereOptions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Essence
            </label>
            <select
              value={essenceFilter}
              onChange={(e) => setEssenceFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-rose-400"
            >
              <option value="all">Toutes ({essenceOptions.length})</option>
              {essenceOptions.map((es) => (
                <option key={es} value={es}>{es}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              État
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-rose-400"
            >
              <option value="all">Tous les états</option>
              <option value="satisfait">Satisfait</option>
              <option value="partiel">Partiellement satisfait</option>
              <option value="insatisfait">Insatisfait</option>
            </select>
          </div>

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
                placeholder="Périmètre, marché, code..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-rose-400"
              />
            </div>
          </div>
        </div>

        {/* Layer toggles + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-700 font-medium whitespace-nowrap">
              <input
                type="checkbox"
                checked={showRealLinks}
                onChange={(e) => setShowRealLinks(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>Flux réels (périmètre → pépinière)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-700 font-medium whitespace-nowrap">
              <input
                type="checkbox"
                checked={showOptLinks}
                onChange={(e) => setShowOptLinks(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span>Recommandations optimisées (autres DRANEFs)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-700 font-medium whitespace-nowrap">
              <input
                type="checkbox"
                checked={showPepinieres}
                onChange={(e) => setShowPepinieres(e.target.checked)}
                className="rounded border-slate-300 text-slate-800 focus:ring-slate-500"
              />
              <span>Pépinières</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
            )}
            <button
              onClick={onRefreshStock}
              disabled={loadingStock}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStock ? 'animate-spin' : ''}`} />
              <span>Actualiser stocks</span>
            </button>
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Exporter Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Focused Perimeter Banner */}
      {focusedLineObj && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-rose-900">
            <Crosshair className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-bold">{focusedLineObj.line.nomPerimetre}</span>
            <span className="text-rose-700">
              {focusedLineObj.line.dpanef} ({focusedLineObj.line.dranef}) · {focusedLineObj.line.essence}
            </span>
            {focusedLineObj.pepName && (
              <span className="text-slate-700">
                · Source : <strong>{focusedLineObj.pepName}</strong>
              </span>
            )}
            {focusedOptPlan && focusedOptPlan.steps.length > 0 && (
              <span className="text-rose-800 font-semibold">
                · Reco : {focusedOptPlan.steps[0].pepiniere} (
                {normDranef(focusedOptPlan.steps[0].dranefSource) !== focusedDranefNorm ? 'autre DRANEF' : focusedOptPlan.steps[0].dranefSource}
                , +{fmt(focusedOptPlan.steps[0].qtyProposed)} pl.)
              </span>
            )}
          </div>
          <button
            onClick={() => {
              setActiveLineId(null);
              onClearFocus?.();
            }}
            className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-bold whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Fermer focus</span>
          </button>
        </div>
      )}

      {/* Interactive Map Container */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapIcon className="w-4 h-4 text-rose-400" />
            <span className="text-xs font-bold uppercase tracking-wider">
              Carte interactive : Périmètres, DPANEF &amp; Pépinières d&apos;approvisionnement
            </span>
          </div>
          <span className="text-[11px] text-slate-300">
            Cliquez sur une pépinière (carré) pour isoler ses périmètres
          </span>
        </div>

        {/* Explicit Non-Hue-Only Legend */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-600 border border-white inline-block" />
            <span>Satisfait</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-600 border border-white inline-block" />
            <span>Partiellement satisfait</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-600 border border-white inline-block" />
            <span>Insatisfait</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-[2px] bg-teal-700 border border-teal-200 inline-block" />
            <span>Pépinière (avec stock restant)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-[2px] bg-slate-700 border border-white inline-block" />
            <span>Pépinière (sans stock restant)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 h-0.5 bg-emerald-600 inline-block" />
            <span>Flux réel (périmètre → pépinière)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 h-0 border-t-2 border-dashed border-rose-600 inline-block" />
            <span>Recommandation optimisée (autre DRANEF)</span>
          </span>
        </div>

        <div ref={mapContainerRef} className="w-full h-[540px] z-0" />

        {missingStockNurseries.length > 0 && (
          <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              Coordonnées géographiques absentes dans Paramètres pour{' '}
              {missingStockNurseries
                .map((n) => `${n.name} (${n.dranef}, ${fmt(n.restant)} pl. restants)`)
                .join(' ; ')}{' '}
              — inclus dans le calcul d&apos;optimisation mais non positionnés sur la carte.
            </span>
          </div>
        )}
      </div>

      {/* Breakdown Table: DPANEF -> Périmètres -> Pépinières */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider">
            Répartition par DPANEF : Périmètres &amp; Pépinières d&apos;approvisionnement ({dpanefGroups.length} DPANEF)
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              onClick={() => toggleAllDpanefs(true)}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
            >
              Tout déplier
            </button>
            <button
              onClick={() => toggleAllDpanefs(false)}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
            >
              Tout replier
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-300">
              <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                <th className="py-2.5 px-3 w-8"></th>
                <th className="py-2.5 px-3">DPANEF / DRANEF</th>
                <th className="py-2.5 px-3 text-center">Périmètres</th>
                <th className="py-2.5 px-3 text-right">Besoin</th>
                <th className="py-2.5 px-3 text-right">Alloué</th>
                <th className="py-2.5 px-3 text-right">Manquant</th>
                <th className="py-2.5 px-3">Pépinière(s) source(s) utilisée(s)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dpanefGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Aucun périmètre ne correspond aux filtres sélectionnés.
                  </td>
                </tr>
              ) : (
                dpanefGroups.map((g) => {
                  const isOpen = Boolean(expandedDpanefs[g.key]);
                  return (
                    <React.Fragment key={g.key}>
                      <tr
                        onClick={() =>
                          setExpandedDpanefs((prev) => ({ ...prev, [g.key]: !prev[g.key] }))
                        }
                        className="hover:bg-rose-50/40 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 text-slate-500">
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-rose-600" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{g.dpanef}</div>
                          <div className="text-[10px] text-slate-500">{g.dranef}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="font-mono font-bold text-slate-900 tabular-nums">{g.nbPerimetres}</div>
                          <div className="text-[10px] text-slate-500 whitespace-nowrap">
                            {g.nbSatisfait} sat. · {g.nbPartiel} part. · {g.nbInsatisfait} ins.
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                          {fmt(g.besoinTotal)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                          {fmt(g.alloueTotal)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700 tabular-nums">
                          {fmt(g.manquantTotal)}
                        </td>
                        <td className="py-2.5 px-3">
                          {g.pepinieresSummary.length === 0 ? (
                            <span className="text-slate-400">Aucune pépinière renseignée</span>
                          ) : (
                            <div className="space-y-0.5">
                              {g.pepinieresSummary.slice(0, 4).map((p) => (
                                <div key={p.name} className="text-[11px] text-slate-800">
                                  <span className="font-semibold">{p.name}</span>
                                  <span className="text-slate-500">
                                    {' '}— {p.count} pér. · {fmt(p.qtyAlloue)} pl.
                                  </span>
                                </div>
                              ))}
                              {g.pepinieresSummary.length > 4 && (
                                <div className="text-[10px] text-slate-500">
                                  + {g.pepinieresSummary.length - 4} autre(s) pépinière(s)
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr>
                          <td colSpan={7} className="bg-slate-50/80 p-0">
                            <div className="border-y border-slate-200 overflow-x-auto">
                              <table className="w-full text-left border-collapse text-[11px]">
                                <thead>
                                  <tr className="bg-slate-100/90 text-[10px] uppercase tracking-wider text-slate-600 border-b border-slate-200">
                                    <th className="py-2 pl-10 pr-2">Périmètre &amp; Code</th>
                                    <th className="py-2 px-2">Essence</th>
                                    <th className="py-2 px-2">État</th>
                                    <th className="py-2 px-2 text-right">Besoin / Alloué / Manquant</th>
                                    <th className="py-2 px-2">Pépinière d&apos;origine</th>
                                    <th className="py-2 px-2">Alternative stock (autre DRANEF)</th>
                                    <th className="py-2 px-3 text-center">Carte</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200/70">
                                  {g.items.map((item) => {
                                    const l = item.line;
                                    const plan = optPlanByLineId.get(l.id);
                                    const isFocused = activeLineId === l.id;
                                    return (
                                      <tr
                                        key={l.id}
                                        className={`${isFocused ? 'bg-rose-50/80' : 'hover:bg-white'} transition-colors`}
                                      >
                                        <td className="py-2 pl-10 pr-2">
                                          <div className="font-bold text-slate-900">{l.nomPerimetre}</div>
                                          <div className="text-[10px] font-mono text-slate-500">
                                            {l.codeAction} · {l.numMarche}
                                          </div>
                                        </td>
                                        <td className="py-2 px-2 italic font-medium text-slate-800">{l.essence}</td>
                                        <td className="py-2 px-2">
                                          <span
                                            className={`font-bold ${
                                              item.statusKey === 'satisfait'
                                                ? 'text-emerald-700'
                                                : item.statusKey === 'partiel'
                                                ? 'text-amber-700'
                                                : 'text-rose-700'
                                            }`}
                                          >
                                            {l.etat}
                                          </span>
                                        </td>
                                        <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                                          <span className="text-slate-800">{fmt(l.besoinInitial)}</span>
                                          <span className="text-slate-400"> / </span>
                                          <span className="text-emerald-700 font-bold">{fmt(l.qteAllouee)}</span>
                                          <span className="text-slate-400"> / </span>
                                          <span className="text-rose-700 font-bold">{fmt(l.qteManquante)}</span>
                                        </td>
                                        <td className="py-2 px-2">
                                          {item.pepName ? (
                                            <span className="inline-flex items-center gap-1 text-slate-800">
                                              <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                                              <strong className="font-semibold">{item.pepName}</strong>
                                              {item.pepSourceType === 'prevue' && (
                                                <span className="text-[10px] text-slate-500">(prévue)</span>
                                              )}
                                              {item.distKm != null && (
                                                <span className="text-[10px] font-mono text-slate-500">
                                                  · {item.distKm} km
                                                </span>
                                              )}
                                            </span>
                                          ) : (
                                            <span className="text-slate-400">—</span>
                                          )}
                                        </td>
                                        <td className="py-2 px-2">
                                          {plan && plan.steps.length > 0 ? (
                                            <div className="space-y-0.5 text-[10px]">
                                              {plan.steps.slice(0, 2).map((s, idx) => (
                                                <div key={`${s.stockId}-${idx}`} className="text-rose-800">
                                                  <strong>{s.pepiniere}</strong> ({s.dranefSource}) · +{fmt(s.qtyProposed)} pl.
                                                  {s.distanceKm != null ? ` · ${s.distanceKm} km` : ''}
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <span className="text-slate-400">—</span>
                                          )}
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                          <button
                                            disabled={!item.hasPerimCoords}
                                            onClick={() => focusPerimeterOnMap(item)}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-700 hover:text-rose-700 font-semibold disabled:opacity-40 disabled:pointer-events-none"
                                            title={item.hasPerimCoords ? 'Localiser sur la carte' : 'Sans coordonnées SIG'}
                                          >
                                            <Crosshair className="w-3 h-3" />
                                            <span>Localiser</span>
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
