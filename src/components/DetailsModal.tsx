import React from 'react';
import { X, Trees, MapPin, FileText, CheckCircle2 } from 'lucide-react';
import { DranefRecord } from '../types/dashboard';
import { formatNumber } from '../utils/exportUtils';

interface DetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: DranefRecord | null;
}

export const DetailsModal: React.FC<DetailsModalProps> = ({ isOpen, onClose, record }) => {
  if (!isOpen || !record) return null;

  const totalDistribue = (record.qteDistribueeRegulier || 0) + (record.qteDistribueeSubvention || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[11px] font-bold bg-emerald-100 text-emerald-800 rounded">
                Campagne {record.annee}
              </span>
              <h2 className="text-base font-bold text-slate-900">
                DRANEF {record.dranef}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Fiche détaillée de distribution et répartition des plants forestiers
            </p>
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
          {/* Summary Metric Ribbon */}
          <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-semibold">Besoin Notifié</div>
              <div className="text-sm font-bold font-mono text-blue-900 mt-0.5">
                {formatNumber(record.besoinNotifie)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-semibold">Réceptionné</div>
              <div className="text-sm font-bold font-mono text-emerald-900 mt-0.5">
                {formatNumber(record.qteReceptionnee)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-semibold">Restant en Pépinière</div>
              <div className="text-sm font-bold font-mono text-amber-900 mt-0.5">
                {formatNumber(record.qteRestante)}
              </div>
            </div>
          </div>

          {/* Breakdown by Forest Species */}
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
              <Trees className="w-4 h-4 text-emerald-800" />
              <span>Répartition par Essence Forestière</span>
            </div>

            {record.essencesDetails && record.essencesDetails.length > 0 ? (
              <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Essence / Espèce</th>
                      <th className="py-2 px-3 text-right">Besoin Initial</th>
                      <th className="py-2 px-3 text-right">Réceptionné</th>
                      <th className="py-2 px-3 text-right">Distribué</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {record.essencesDetails.map((esp, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-sans font-medium text-slate-900">{esp.nom}</td>
                        <td className="py-2 px-3 text-right text-slate-600">{formatNumber(esp.besoinInitial)}</td>
                        <td className="py-2 px-3 text-right text-slate-900 font-semibold">{formatNumber(esp.receptionnee)}</td>
                        <td className="py-2 px-3 text-right text-emerald-800 font-semibold">{formatNumber(esp.distribuee)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                Données d'essences consolidées au niveau du programme global de la DRANEF.
              </div>
            )}
          </div>

          {/* Pépinières rattachées */}
          {record.pepinieres && record.pepinieres.length > 0 && (
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                <MapPin className="w-4 h-4 text-emerald-800" />
                <span>Pépinières Forestières Régionales</span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {record.pepinieres.map((p, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md font-medium"
                  >
                    Pépinière de {p}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          {record.notes && (
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                <FileText className="w-4 h-4 text-slate-600" />
                <span>Observations de la Direction Régionale</span>
              </div>
              <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                {record.notes}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 flex justify-end bg-slate-50">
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
