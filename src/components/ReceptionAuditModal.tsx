import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  FileCheck2,
  Search,
  Filter,
  Calendar,
  Layers,
  Info
} from 'lucide-react';
import { formatNumber } from '../utils/exportUtils';

interface ReceptionAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReceptionAuditModal: React.FC<ReceptionAuditModalProps> = ({ isOpen, onClose }) => {
  const [auditData, setAuditData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedCampagne, setSelectedCampagne] = useState<string>('all');
  const [filterDranef, setFilterDranef] = useState<string>('all');
  const [filterEtat, setFilterEtat] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    fetch('/api/drrce/reception-audit')
      .then((res) => res.json())
      .then((data) => {
        setAuditData(data);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Audit fetch error:', err);
        setIsLoading(false);
      });
  }, [isOpen]);

  const rawList: any[] = auditData?.auditList || [];

  const availableCampagnes = useMemo(() => {
    const set = new Set(rawList.map((i) => i.campagneOfficielle || i.annee).filter(Boolean));
    return Array.from(set).sort().reverse();
  }, [rawList]);

  const filteredList = useMemo(() => {
    return rawList.filter((item) => {
      const camp = item.campagneOfficielle || item.annee;
      if (selectedCampagne !== 'all' && camp !== selectedCampagne) return false;
      if (filterDranef !== 'all' && item.dranef !== filterDranef) return false;
      if (filterEtat !== 'all' && item.etatBon !== filterEtat) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.bonCode.toLowerCase().includes(q) ||
          item.pepiniere.toLowerCase().includes(q) ||
          item.essence.toLowerCase().includes(q) ||
          item.dranef.toLowerCase().includes(q) ||
          (item.identifiantStock && item.identifiantStock.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [rawList, selectedCampagne, filterDranef, filterEtat, searchQuery]);

  const distinctDranefs = useMemo(() => {
    return Array.from(new Set(rawList.map((i) => i.dranef))).filter(Boolean);
  }, [rawList]);

  const campagneSummary = useMemo(() => {
    const totalPrevue = filteredList.reduce((s, i) => s + (i.qtePrevue || 0), 0);
    const totalLivree = filteredList.reduce((s, i) => s + (i.qteLivreePhysique || 0), 0);
    const totalValidee = filteredList
      .filter((i) => i.etatBon === 'validé')
      .reduce((s, i) => s + (i.qteLivreePhysique || 0), 0);
    return { totalPrevue, totalLivree, totalValidee };
  }, [filteredList]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-5xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Audit de Traçabilité des Réceptions par Campagne (EspoCRM DRRCE)
              </h2>
              <p className="text-xs text-slate-500">
                Rattachement certifié par Campagne Programme (CP-XXXX) et non par simple date calendaire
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
          {/* Campaign Rule Explanation Banner */}
          <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/70 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-950 uppercase tracking-wide">
              <Calendar className="w-4 h-4 text-blue-800" />
              <span>Règle Fondamentale : Distinction entre « Date Calendaire » et « Campagne ANEF »</span>
            </div>
            <p className="text-xs text-blue-900 leading-relaxed">
              Dans la gestion forestière de l'ANEF, les livraisons s'étalent sur l'automne et l'hiver (novembre à mars).
              Une réception effectuée en <strong>décembre 2025</strong> sur un marché rattaché au <strong>Programme Régional 2025 (PR-2025)</strong>{' '}
              appartient à la <strong>Campagne 2025</strong>, tandis qu'une réception sur un marché <strong>PR-2026</strong> appartient à la{' '}
              <strong>Campagne 2026</strong>.
            </p>
            <div className="text-[11px] text-blue-800 font-mono bg-white/70 p-2 rounded border border-blue-200">
              Clé d'identification EspoCRM : <code className="font-bold text-blue-950">identifiantStock</code> (ex: <em>« Tam.A-GON-FO-01-LSH-25-<strong>PR-2025</strong> »</em> ou <em>« A.Mol-RSK-C-40/2023-<strong>PR-2026</strong> »</em>).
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
                  Toutes les Campagnes ({rawList.length})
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
                Prévu : <strong className="text-blue-900">{formatNumber(campagneSummary.totalPrevue)}</strong>
              </div>
              <div>
                Physique Validé :{' '}
                <strong className="text-emerald-800">{formatNumber(campagneSummary.totalValidee)}</strong>
              </div>
            </div>
          </div>

          {/* Sub Filters: DRANEF, Status, Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Rechercher Bon RP, essence, pépinière..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-700 w-60"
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
                value={filterEtat}
                onChange={(e) => setFilterEtat(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-800"
              >
                <option value="all">Tous les états</option>
                <option value="validé">Validé (PV signé)</option>
                <option value="En instance">En instance</option>
                <option value="annulé">Annulé</option>
              </select>
            </div>

            <div className="text-xs text-slate-500 font-mono">
              {filteredList.length} lignes de PV affichées
            </div>
          </div>

          {/* Audit Lines Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3">Campagne</th>
                    <th className="py-2.5 px-3">Bon RP</th>
                    <th className="py-2.5 px-3">Date Signature</th>
                    <th className="py-2.5 px-3">DRANEF</th>
                    <th className="py-2.5 px-3">Pépinière</th>
                    <th className="py-2.5 px-3">Essence</th>
                    <th className="py-2.5 px-3 text-right">Qté Prévue</th>
                    <th className="py-2.5 px-3 text-right">Qté Livrée Physique</th>
                    <th className="py-2.5 px-3 text-center">État PV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-mono">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 font-sans">
                        Chargement des réceptions par campagne...
                      </td>
                    </tr>
                  ) : filteredList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 font-sans">
                        Aucun procès-verbal de réception ne correspond aux filtres sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    filteredList.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        {/* Campagne Badge */}
                        <td className="py-2 px-3 font-sans">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-900">
                            CP-{row.campagneOfficielle || row.annee}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-900">{row.bonCode}</td>
                        <td className="py-2 px-3 text-slate-500">{row.dateReception}</td>
                        <td className="py-2 px-3 font-sans font-medium text-slate-800">{row.dranef}</td>
                        <td className="py-2 px-3 font-sans text-slate-600">{row.pepiniere}</td>
                        <td className="py-2 px-3 font-sans text-slate-800">{row.essence}</td>
                        <td className="py-2 px-3 text-right text-slate-500">{formatNumber(row.qtePrevue)}</td>
                        <td className="py-2 px-3 text-right font-bold text-emerald-800 bg-emerald-50/50">
                          {formatNumber(row.qteLivreePhysique)}
                        </td>
                        <td className="py-2 px-3 text-center font-sans">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              row.etatBon === 'validé'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.etatBon === 'En instance'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {row.etatBon}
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
            Intégration validée : Les réceptions suivent strictement la Campagne du Programme (CP) ANEF.
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
