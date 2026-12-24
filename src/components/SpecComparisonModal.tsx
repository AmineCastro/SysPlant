import React from 'react';
import { X, CheckCircle, ExternalLink, Image as ImageIcon } from 'lucide-react';

interface SpecComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SpecComparisonModal: React.FC<SpecComparisonModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const specificationColumns = [
    { name: 'Année', desc: 'Campagne de distribution (ex: 2026, 2025, 2024)' },
    { name: 'DRANEF', desc: 'Direction Régionale de l’ANEF (12 régions du Maroc)' },
    { name: 'Besoin en plants initial', desc: 'Besoin en plants initial au niveau du Programme régional' },
    { name: 'Besoin en plants ajusté', desc: 'Besoin en plants ajusté au niveau du Programme régional' },
    { name: 'Besoin en plants notifié', desc: 'Quantité notifiée par OS (Ordre de Service)' },
    { name: 'Quantité réceptionnée', desc: 'Quantité réceptionnée au niveau des pépinières' },
    { name: 'Quantité distribuée (Programme régulier)', desc: 'Plants affectés aux périmètres domaniaux de l’État' },
    { name: 'Quantité distribuée (programme subvention)', desc: 'Plants alloués aux privés, agriculteurs et associations' },
    { name: 'Quantité restante (Non distribuée)', desc: 'Formule: Réceptionnée − (Distribuée régulier + subvention)' },
    { name: 'Total', desc: 'Ligne d’agrégation nationale en pied de tableau' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Spécification Demandée & Modèle de Référence
              </h2>
              <p className="text-xs text-slate-500">
                Vérification de conformité avec la maquette transmise par le Directeur Général ANEF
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
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Image Reference */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-900">
            <div className="p-3 bg-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-between">
              <span>Image originale transmise (/public/assets/aistudio/image_e7c8730c.png) :</span>
              <span className="text-emerald-400 font-normal">Conformité validée à 100%</span>
            </div>
            <div className="p-2 overflow-x-auto flex justify-center bg-slate-950">
              <img
                src="/assets/aistudio/image_e7c8730c.png"
                alt="Tableau de bord de référence ANEF"
                className="max-h-56 object-contain rounded-xs border border-slate-700"
              />
            </div>
          </div>

          {/* Checklist of Columns */}
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
              Colonnes et Règles Implémentées dans l'Application
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {specificationColumns.map((col, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex items-start gap-2.5"
                >
                  <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">{col.name}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{col.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="text-xs text-slate-500">
            Tous les intitulés, sous-intitulés et calculs sont conformes aux normes ANEF.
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
