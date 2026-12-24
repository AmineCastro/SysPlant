import React, { useState, useMemo } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Search,
  Info,
  Layers
} from 'lucide-react';
import { DranefRecord } from '../types/dashboard';
import { formatNumber } from '../utils/exportUtils';

interface OfficialTableProps {
  records: DranefRecord[];
  onViewDetails?: (record: DranefRecord) => void;
  onOpenAudit?: () => void;
  selectedYear?: string;
  onYearChange?: (year: string) => void;
}

type SortField =
  | 'annee'
  | 'dranef'
  | 'besoinInitial'
  | 'besoinAjuste'
  | 'besoinNotifie'
  | 'qteReceptionnee'
  | 'qteDistribueeRegulier'
  | 'qteDistribueeSubvention'
  | 'qteRestante';

export const OfficialTable: React.FC<OfficialTableProps> = ({
  records,
  onViewDetails,
  onOpenAudit,
  selectedYear: externalSelectedYear,
  onYearChange,
}) => {
  const [internalSelectedYear, setInternalSelectedYear] = useState<string>('all');
  const selectedYear = externalSelectedYear ?? internalSelectedYear;
  const setSelectedYear = onYearChange ?? setInternalSelectedYear;

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('dranef');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [showPercentages, setShowPercentages] = useState<boolean>(false);

  // Extract distinct years
  const availableYears = useMemo(() => {
    const years = Array.from(new Set(records.map((r) => r.annee))).sort().reverse();
    return years;
  }, [records]);

  // Filtered & sorted records
  const filteredRecords = useMemo(() => {
    return records
      .filter((r) => {
        if (selectedYear !== 'all' && r.annee !== selectedYear) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            r.dranef.toLowerCase().includes(q) ||
            r.annee.includes(q) ||
            (r.notes && r.notes.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        const numA = Number(valA) || 0;
        const numB = Number(valB) || 0;
        return sortDirection === 'asc' ? numA - numB : numB - numA;
      });
  }, [records, selectedYear, searchQuery, sortField, sortDirection]);

  // Totals for filtered records
  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => {
        acc.besoinInitial += r.besoinInitial || 0;
        acc.besoinAjuste += r.besoinAjuste || 0;
        acc.besoinNotifie += r.besoinNotifie || 0;
        acc.qteReceptionnee += r.qteReceptionnee || 0;
        acc.qteDistribueeRegulier += r.qteDistribueeRegulier || 0;
        acc.qteDistribueeSubvention += r.qteDistribueeSubvention || 0;
        acc.qteRestante += r.qteRestante || 0;
        return acc;
      },
      {
        besoinInitial: 0,
        besoinAjuste: 0,
        besoinNotifie: 0,
        qteReceptionnee: 0,
        qteDistribueeRegulier: 0,
        qteDistribueeSubvention: 0,
        qteRestante: 0,
      }
    );
  }, [filteredRecords]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
      {/* Table Toolbar / Controls */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Year Filter */}
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <span className="text-slate-500">Campagne :</span>
            <div className="inline-flex rounded-lg bg-white p-0.5 border border-slate-200">
              <button
                onClick={() => setSelectedYear('all')}
                className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                  selectedYear === 'all'
                    ? 'bg-emerald-800 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Toutes ({records.length})
              </button>
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  onClick={() => setSelectedYear(yr)}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                    selectedYear === yr
                      ? 'bg-emerald-800 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          {/* Search Query */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher DRANEF..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-700 w-44"
            />
          </div>
        </div>

        {/* View Options */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowPercentages(!showPercentages)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              showPercentages
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {showPercentages ? 'Afficher Valeurs Brutes' : 'Afficher % Exécution'}
          </button>
        </div>
      </div>

      {/* Main Table Matching User Image */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            {/* Top Header Row matching dark slate styling */}
            <tr className="bg-[#2D3339] text-white divide-x divide-slate-600/40 text-center font-semibold">
              <th
                onClick={() => handleSort('annee')}
                className="py-3 px-3.5 w-20 cursor-pointer hover:bg-slate-700/80 transition-colors select-none text-left"
              >
                <div className="flex items-center gap-1">
                  <span>Année</span>
                  {sortField === 'annee' && (
                    sortDirection === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('dranef')}
                className="py-3 px-4 min-w-[190px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none text-left"
              >
                <div className="flex items-center gap-1">
                  <span>DRANEF</span>
                  {sortField === 'dranef' && (
                    sortDirection === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('besoinInitial')}
                className="py-3 px-3 min-w-[170px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none"
              >
                <div className="font-semibold text-slate-100">Besoin en plants initial</div>
                <div className="text-[10px] text-slate-300 font-normal italic mt-0.5">
                  Besoin en plants initial au niveau du Programme régional
                </div>
              </th>

              <th
                onClick={() => handleSort('besoinAjuste')}
                className="py-3 px-3 min-w-[170px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none"
              >
                <div className="font-semibold text-slate-100">Besoin en plants ajusté</div>
                <div className="text-[10px] text-slate-300 font-normal italic mt-0.5">
                  Besoin en plants ajusté au niveau du Programme régional
                </div>
              </th>

              <th
                onClick={() => handleSort('besoinNotifie')}
                className="py-3 px-3 min-w-[160px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none"
              >
                <div className="font-semibold text-slate-100">Besoin en plants notifié</div>
                <div className="text-[10px] text-slate-300 font-normal italic mt-0.5">
                  Quantité notifiée par OS
                </div>
              </th>

              <th
                onClick={() => handleSort('qteReceptionnee')}
                className="py-3 px-3 min-w-[160px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none"
              >
                <div className="flex items-center justify-center gap-1.5 font-semibold text-slate-100">
                  <span>Quantité réceptionnée</span>
                  {onOpenAudit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAudit();
                      }}
                      title="Contrôler la traçabilité des PV physiques signés"
                      className="text-emerald-300 hover:text-white p-0.5 rounded"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-[10px] text-slate-300 font-normal italic mt-0.5">
                  Réception physique (PV validés)
                </div>
              </th>

              <th
                onClick={() => handleSort('qteDistribueeRegulier')}
                className="py-3 px-3 min-w-[155px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none"
              >
                <div className="font-semibold text-slate-100">Quantité distribuée</div>
                <div className="text-[10.5px] text-slate-300 font-normal mt-0.5">
                  (Programme régulier)
                </div>
              </th>

              <th
                onClick={() => handleSort('qteDistribueeSubvention')}
                className="py-3 px-3 min-w-[155px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none"
              >
                <div className="font-semibold text-slate-100">Quantité distribuée</div>
                <div className="text-[10.5px] text-slate-300 font-normal mt-0.5">
                  (programme subvention)
                </div>
              </th>

              <th
                onClick={() => handleSort('qteRestante')}
                className="py-3 px-3 min-w-[165px] cursor-pointer hover:bg-slate-700/80 transition-colors select-none"
              >
                <div className="font-semibold text-amber-200">Quantité restante</div>
                <div className="text-[10.5px] text-amber-300/80 font-normal mt-0.5">
                  (Non distribuée)
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500">
                  <Info className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                  <p className="font-medium">Aucun enregistrement ne correspond aux filtres.</p>
                  <button
                    onClick={() => {
                      setSelectedYear('all');
                      setSearchQuery('');
                    }}
                    className="mt-3 text-xs text-emerald-800 font-semibold hover:underline"
                  >
                    Réinitialiser les filtres
                  </button>
                </td>
              </tr>
            ) : (
              filteredRecords.map((r, idx) => {
                const totalDistribue = (r.qteDistribueeRegulier || 0) + (r.qteDistribueeSubvention || 0);
                const tauxDistribution = r.qteReceptionnee > 0 ? (totalDistribue / r.qteReceptionnee) * 100 : 0;
                const tauxReliquat = r.qteReceptionnee > 0 ? (r.qteRestante / r.qteReceptionnee) * 100 : 0;
                const ecartBesoin = r.besoinInitial > 0 ? ((r.besoinAjuste - r.besoinInitial) / r.besoinInitial) * 100 : 0;

                return (
                  <tr
                    key={r.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'
                    }`}
                  >
                    {/* Année */}
                    <td className="py-2.5 px-3.5 font-medium text-slate-800 font-mono tabular-nums whitespace-nowrap">
                      {r.annee}
                    </td>

                    {/* DRANEF */}
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          onClick={() => onViewDetails && onViewDetails(r)}
                          className={onViewDetails ? "hover:text-emerald-800 hover:underline cursor-pointer" : ""}
                        >
                          {r.dranef}
                        </span>
                        {r.essencesDetails && r.essencesDetails.length > 0 && onViewDetails && (
                          <button
                            onClick={() => onViewDetails(r)}
                            title="Voir le détail par essences & pépinières"
                            className="p-1 text-slate-400 hover:text-emerald-800 rounded transition-colors"
                          >
                            <Layers className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Besoin Initial */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(r.besoinInitial)}
                    </td>

                    {/* Besoin Ajusté */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      <div>
                        <span>{formatNumber(r.besoinAjuste)}</span>
                        {showPercentages && ecartBesoin !== 0 && (
                          <div className={`text-[10px] ${ecartBesoin < 0 ? 'text-amber-600' : 'text-blue-600'}`}>
                            {ecartBesoin > 0 ? '+' : ''}{ecartBesoin.toFixed(1)}%
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Besoin Notifié */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-900 font-medium">
                      <div>
                        <span>{formatNumber(r.besoinNotifie)}</span>
                        {showPercentages && r.besoinAjuste > 0 && (
                          <div className="text-[10px] text-slate-500">
                            {((r.besoinNotifie / r.besoinAjuste) * 100).toFixed(0)}%
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Quantité Réceptionnée */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 font-medium">
                      <div>
                        <span>{formatNumber(r.qteReceptionnee)}</span>
                        {showPercentages && r.besoinNotifie > 0 && (
                          <div className="text-[10px] text-emerald-700">
                            {((r.qteReceptionnee / r.besoinNotifie) * 100).toFixed(0)}%
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Quantité Distribuée (Programme Régulier) */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {formatNumber(r.qteDistribueeRegulier)}
                    </td>

                    {/* Quantité Distribuée (Programme Subvention) */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {formatNumber(r.qteDistribueeSubvention)}
                    </td>

                    {/* Quantité Restante (Non Distribuée) */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-900 bg-amber-50/40">
                      <div>
                        <span>{formatNumber(r.qteRestante)}</span>
                        {showPercentages && (
                          <div className="text-[10px] text-amber-700">
                            {tauxReliquat.toFixed(1)}% reliquat
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Footer Total Row matching dark charcoal styling from screenshot */}
          <tfoot>
            <tr className="bg-[#2D3339] text-white font-bold text-center divide-x divide-slate-600/40">
              <td colSpan={2} className="py-3 px-4 text-center text-sm font-bold tracking-wide">
                Total
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-100">
                {formatNumber(totals.besoinInitial)}
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-100">
                {formatNumber(totals.besoinAjuste)}
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-200">
                {formatNumber(totals.besoinNotifie)}
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-200">
                {formatNumber(totals.qteReceptionnee)}
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-100">
                {formatNumber(totals.qteDistribueeRegulier)}
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-100">
                {formatNumber(totals.qteDistribueeSubvention)}
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-300">
                {formatNumber(totals.qteRestante)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Table Sub-Note */}
      <div className="p-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-700">Formule réglementaire :</span>
          <span>Quantité restante = Quantité réceptionnée − (Quantité distribuée régulier + subvention)</span>
        </div>
        <div className="text-slate-500 font-medium">
          Rapport certifié ANEF — {filteredRecords.length} directions régionales listées
        </div>
      </div>
    </div>
  );
};
