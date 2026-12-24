import React, { useState, useEffect } from 'react';
import { X, Check, Calculator, AlertCircle } from 'lucide-react';
import { DranefRecord } from '../types/dashboard';
import { MOROCCAN_DRANEFS } from '../data/fallbackData';
import { formatNumber } from '../utils/exportUtils';

interface EditRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: DranefRecord) => void;
  recordToEdit: DranefRecord | null;
}

export const EditRecordModal: React.FC<EditRecordModalProps> = ({
  isOpen,
  onClose,
  onSave,
  recordToEdit,
}) => {
  const [annee, setAnnee] = useState('2026');
  const [dranef, setDranef] = useState(MOROCCAN_DRANEFS[0]);
  const [besoinInitial, setBesoinInitial] = useState<number>(0);
  const [besoinAjuste, setBesoinAjuste] = useState<number>(0);
  const [besoinNotifie, setBesoinNotifie] = useState<number>(0);
  const [qteReceptionnee, setQteReceptionnee] = useState<number>(0);
  const [qteDistribueeRegulier, setQteDistribueeRegulier] = useState<number>(0);
  const [qteDistribueeSubvention, setQteDistribueeSubvention] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (recordToEdit) {
      setAnnee(recordToEdit.annee);
      setDranef(recordToEdit.dranef);
      setBesoinInitial(recordToEdit.besoinInitial);
      setBesoinAjuste(recordToEdit.besoinAjuste);
      setBesoinNotifie(recordToEdit.besoinNotifie);
      setQteReceptionnee(recordToEdit.qteReceptionnee);
      setQteDistribueeRegulier(recordToEdit.qteDistribueeRegulier);
      setQteDistribueeSubvention(recordToEdit.qteDistribueeSubvention);
      setNotes(recordToEdit.notes || '');
    } else {
      setAnnee('2026');
      setDranef(MOROCCAN_DRANEFS[0]);
      setBesoinInitial(2500000);
      setBesoinAjuste(2500000);
      setBesoinNotifie(2350000);
      setQteReceptionnee(2200000);
      setQteDistribueeRegulier(1800000);
      setQteDistribueeSubvention(320000);
      setNotes('');
    }
  }, [recordToEdit, isOpen]);

  if (!isOpen) return null;

  // Auto-calculated fields
  const totalDistribue = (qteDistribueeRegulier || 0) + (qteDistribueeSubvention || 0);
  const qteRestante = Math.max(0, (qteReceptionnee || 0) - totalDistribue);
  const isOverDistributed = totalDistribue > (qteReceptionnee || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: DranefRecord = {
      id: recordToEdit?.id || `dranef-${annee}-${Date.now()}`,
      annee,
      dranef,
      besoinInitial: Number(besoinInitial) || 0,
      besoinAjuste: Number(besoinAjuste) || 0,
      besoinNotifie: Number(besoinNotifie) || 0,
      qteReceptionnee: Number(qteReceptionnee) || 0,
      qteDistribueeRegulier: Number(qteDistribueeRegulier) || 0,
      qteDistribueeSubvention: Number(qteDistribueeSubvention) || 0,
      qteRestante,
      notes: notes.trim() || undefined,
      source: recordToEdit?.source || 'ajustement_dg',
      lastUpdated: new Date().toISOString(),
      essencesDetails: recordToEdit?.essencesDetails,
      pepinieres: recordToEdit?.pepinieres,
    };
    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {recordToEdit ? `Modifier les données : ${recordToEdit.dranef} (${recordToEdit.annee})` : 'Ajouter une ligne de suivi DRANEF'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Programme régional de distribution de plants forestiers (ANEF)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Année / Campagne
              </label>
              <select
                value={annee}
                onChange={(e) => setAnnee(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 focus:ring-1 focus:ring-emerald-700 focus:outline-none"
              >
                <option value="2027">2027 (Prévisionnel)</option>
                <option value="2026">2026 (Campagne en cours)</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
                <option value="2023">2023</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                DRANEF (Direction Régionale)
              </label>
              <select
                value={dranef}
                onChange={(e) => setDranef(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 focus:ring-1 focus:ring-emerald-700 focus:outline-none"
              >
                {MOROCCAN_DRANEFS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
              1. Besoins & Programmation
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Besoin en plants initial
                </label>
                <input
                  type="number"
                  value={besoinInitial}
                  onChange={(e) => setBesoinInitial(Number(e.target.value))}
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-emerald-700 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Programme régional</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Besoin en plants ajusté
                </label>
                <input
                  type="number"
                  value={besoinAjuste}
                  onChange={(e) => setBesoinAjuste(Number(e.target.value))}
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-emerald-700 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Après arbitrage hydrique/terrain</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Besoin notifié
                </label>
                <input
                  type="number"
                  value={besoinNotifie}
                  onChange={(e) => setBesoinNotifie(Number(e.target.value))}
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-emerald-700 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Quantité notifiée par OS</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
              2. Réception & Distribution
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantité réceptionnée
                </label>
                <input
                  type="number"
                  value={qteReceptionnee}
                  onChange={(e) => setQteReceptionnee(Number(e.target.value))}
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-emerald-700 focus:outline-none font-semibold text-emerald-900"
                />
                <span className="text-[10px] text-slate-400">Pépinières de transit / chantier</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Distribuée (Régulier)
                </label>
                <input
                  type="number"
                  value={qteDistribueeRegulier}
                  onChange={(e) => setQteDistribueeRegulier(Number(e.target.value))}
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-emerald-700 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Périmètres domaniaux</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Distribuée (Subvention)
                </label>
                <input
                  type="number"
                  value={qteDistribueeSubvention}
                  onChange={(e) => setQteDistribueeSubvention(Number(e.target.value))}
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-emerald-700 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Privés & associations</span>
              </div>
            </div>
          </div>

          {/* Computed Remaining Quantity Card */}
          <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Calculator className="w-5 h-5 text-amber-800 shrink-0" />
              <div>
                <div className="text-xs font-bold text-amber-950">
                  Quantité restante calculée (Non distribuée)
                </div>
                <div className="text-[11px] text-amber-800">
                  {formatNumber(qteReceptionnee)} − ({formatNumber(qteDistribueeRegulier)} + {formatNumber(qteDistribueeSubvention)})
                </div>
              </div>
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-900">
              {formatNumber(qteRestante)}
            </div>
          </div>

          {isOverDistributed && (
            <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Attention : La somme des quantités distribuées dépasse la quantité réceptionnée !</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Observations / Notes pour la Direction Générale
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Rallonge budgétaire accordée, contraintes météo pépinière..."
              className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-1 focus:ring-emerald-700 focus:outline-none text-slate-800"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>Enregistrer les données</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
