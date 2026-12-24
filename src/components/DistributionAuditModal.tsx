import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldCheck,
  Truck,
  CheckCircle2,
  Search,
  Filter,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';
import { formatNumber } from '../utils/exportUtils';

interface DistributionAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DistributionAuditModal: React.FC<DistributionAuditModalProps> = ({ isOpen, onClose }) => {
  const [distData, setDistData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedCampagne, setSelectedCampagne] = useState<string>('all');
  const [filterDranef, setFilterDranef] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    fetch('/api/drrce/distribution-audit')
      .then((res) => res.json())
      .then((data) => {
        setDistData(data);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Distribution audit fetch error:', err);
        setIsLoading(false);
      });
  }, [isOpen]);

  const rawList: any[] = distData?.auditList || [];

  const availableCampagnes = useMemo(() => {
    const set = new Set(rawList.map((i) => i.campagneOfficielle || i.annee).filter(Boolean));
    return Array.from(set).sort().reverse();
  }, [rawList]);

  const filteredList = useMemo(() => {
    return rawList.filter((item) => {
      const camp = item.campagneOfficielle || item.annee;
      if (selectedCampagne !== 'all' && camp !== selectedCampagne) return false;
      if (filterDranef !== 'all' && item.dranef !== filterDranef) return false;
      if (filterType !== 'all' && item.typeProgramme !== filterType) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.bonSortieCode.toLowerCase().includes(q) ||
          item.bonEnlevementCode.toLowerCase().includes(q) ||
          item.pepiniere.toLowerCase().includes(q) ||
          item.essence.toLowerCase().includes(q) ||
          item.dranef.toLowerCase().includes(q) ||
          (item.perimetre && item.perimetre.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [rawList, selectedCampagne, filterDranef, filterType, searchQuery]);

  const distinctDranefs = useMemo(() => {
    return Array.from(new Set(rawList.map((i) => i.dranef))).filter(Boolean);
  }, [rawList]);

  const totals = useMemo(() => {
    const totalRegulier = filteredList
      .filter((i) => i.typeProgramme === 'Régulier')
      .reduce((s, i) => s + (i.qteSortie || i.qteRecue || 0), 0);
    const totalSubvention = filteredList
      .filter((i) => i.typeProgramme === 'Subvention')
      .reduce((s, i) => s + (i.qteSortie || i.qteRecue || 0), 0);
    return { totalRegulier, totalSubvention, total: totalRegulier + totalSubvention };
  }, [filteredList]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-5xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Audit des Enlèvements & Sorties de Pépinière (EspoCRM DRRCE)
              </h2>
              <p className="text-xs text-slate-500">
                Contrôle des Bons d'Enlèvement (BE) et Bons de Sortie (BS) avec exclusion stricte des éléments supprimés
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Explanation Banner */}
          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-950 uppercase tracking-wide">
              <ShieldCheck className="w-4 h-4 text-emerald-800" />
              <span>Règle d'Intégrité Référentielle : Enlèvement vs Distribution</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              <strong>Oui, la règle s'applique exactement de la même manière aux Enlèvements et aux Distributions :</strong>
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <div className="font-bold text-slate-900">1. Bons d'Enlèvement (CBonEnlevement)</div>
                <div className="text-[11px] text-slate-600 mt-1">
                  Autorisation de prélèvement sur pépinière. Si un bon d'enlèvement est supprimé dans EspoCRM,
                  toutes ses lignes (<code className="bg-slate-100 px-1 rounded">CLigneEnlevement</code>) orphelines sont <strong>rejetées</strong>.
                </div>
              </div>
              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <div className="font-bold text-slate-900">2. Bons de Sortie (CBonSortie)</div>
                <div className="text-[11px] text-slate-600 mt-1">
                  Sortie physique effective des plants. Seuls les bons actifs et non supprimés alimentent les colonnes
                  <em>« Quantité distribuée (Programme régulier) »</em> et <em>« (programme subvention) »</em>.
                </div>
              </div>
            </div>
          </div>

          {/* Campaign Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Filtrer par Campagne :</span>
              <div className="inline-flex rounded-lg bg-white p-0.5 border border-slate-200">
                <button
                  onClick={() => setSelectedCampagne('all')}
                  className={`px-3 py-1 text-xs rounded-md font-semibold transition-colors ${
                    selectedCampagne === 'all'
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Toutes ({rawList.length})
                </button>
                {availableCampagnes.map((camp) => (
                  <button
                    key={camp}
                    onClick={() => setSelectedCampagne(camp)}
                    className={`px-3 py-1 text-xs rounded-md font-semibold transition-colors ${
                      selectedCampagne === camp
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Campagne {camp}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono">
              <div>
                Régulier : <strong className="text-emerald-900">{formatNumber(totals.totalRegulier)}</strong>
              </div>
              <div>
                Subvention : <strong className="text-amber-800">{formatNumber(totals.totalSubvention)}</strong>
              </div>
              <div>
                Total Sorti : <strong className="text-slate-900">{formatNumber(totals.total)}</strong>
              </div>
            </div>
          </div>

          {/* Sub Filters: DRANEF, Type, Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Rechercher Bon BS, BE, essence, périmètre..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-700 w-64"
                />
              </div>

              <select
                value={filterDranef}
                onChange={(e) => setFilterDranef(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-800"
              >
                <option value="all">Toutes les DRANEF ({distinctDranefs.length})</option>
                {distinctDranefs.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-800"
              >
                <option value="all">Tous types (Régulier & Subvention)</option>
                <option value="Régulier">Programme Régulier</option>
                <option value="Subvention">Programme Subvention</option>
              </select>
            </div>

            <div className="text-xs text-slate-500 font-mono">
              {filteredList.length} lignes de sortie actives
            </div>
          </div>

          {/* Table of Active Distribution Lines */}
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3">Campagne</th>
                    <th className="py-2.5 px-3">Bon Sortie (BS)</th>
                    <th className="py-2.5 px-3">Bon Enlèvement (BE)</th>
                    <th className="py-2.5 px-3">DRANEF</th>
                    <th className="py-2.5 px-3">Périmètre / Chantier</th>
                    <th className="py-2.5 px-3">Essence</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3 text-right">Quantité Sortie</th>
                    <th className="py-2.5 px-3 text-center">État BS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-mono">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 font-sans">
                        Chargement de l'audit des distributions...
                      </td>
                    </tr>
                  ) : filteredList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 font-sans">
                        Aucun bon de sortie actif ne correspond aux filtres.
                      </td>
                    </tr>
                  ) : (
                    filteredList.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-sans">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-900">
                            CP-{row.campagneOfficielle || row.annee}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-900">{row.bonSortieCode}</td>
                        <td className="py-2 px-3 text-slate-600 font-sans">{row.bonEnlevementCode}</td>
                        <td className="py-2 px-3 font-sans font-medium text-slate-800">{row.dranef}</td>
                        <td className="py-2 px-3 font-sans text-slate-600">{row.perimetre}</td>
                        <td className="py-2 px-3 font-sans text-slate-800">{row.essence}</td>
                        <td className="py-2 px-3 font-sans">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              row.typeProgramme === 'Subvention'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {row.typeProgramme}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900 bg-slate-50">
                          {formatNumber(row.qteSortie || row.qteRecue)}
                        </td>
                        <td className="py-2 px-3 text-center font-sans">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                            {row.etatBonSortie}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="text-xs text-slate-500">
            Intégrité référentielle garantie : Seuls les bons de sortie et d'enlèvement actifs sont comptabilisés.
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Fermer l'Audit
          </button>
        </div>
      </div>
    </div>
  );
};
