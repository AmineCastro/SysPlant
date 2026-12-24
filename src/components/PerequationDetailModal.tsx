import React from 'react';
import { PerequationLigne } from '../types/perequation';
import {
  X,
  ShieldCheck,
  TreePine,
  MapPin,
  Building2,
  FileText,
  Calendar,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Hash,
  Scale,
  Compass,
  Navigation
} from 'lucide-react';

interface PerequationDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  ligne: PerequationLigne | null;
}

export const PerequationDetailModal: React.FC<PerequationDetailModalProps> = ({
  isOpen,
  onClose,
  ligne,
}) => {
  if (!isOpen || !ligne) return null;

  const besoin = ligne.besoinInitial ?? ligne.qteBesoinReel ?? ligne.qteBesoinInitial ?? 0;
  const isSatisfait = ligne.qteAllouee >= besoin && besoin > 0;
  const isPartiel = ligne.qteAllouee > 0 && ligne.qteAllouee < besoin;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative bg-white rounded-xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-500 text-white flex items-center justify-center shadow-xs">
              <Scale className="w-5 h-5 text-rose-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-rose-950 text-rose-200 border border-rose-500/50">
                  {ligne.dossierCode}
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  Campagne {ligne.campagne}
                </span>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  {ligne.type || ligne.typeTravaux}
                </span>
              </div>
              <h3 className="text-base font-extrabold text-white tracking-tight mt-0.5">
                {ligne.nomPerimetre}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto text-slate-800 text-xs">
          {/* Status Banner */}
          <div
            className={`p-4 rounded-lg border flex items-center justify-between ${
              isSatisfait
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : isPartiel
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-center gap-3">
              {isSatisfait ? (
                <CheckCircle2 className="w-5 h-5 text-rose-500 shrink-0" />
              ) : isPartiel ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <div>
                <span className="font-extrabold text-sm block">
                  {isSatisfait
                    ? 'Besoin entièrement satisfait par péréquation'
                    : isPartiel
                    ? 'Besoin partiellement couvert'
                    : 'Besoin non satisfait (Reliquat en attente)'}
                </span>
                <span className="text-[11px] opacity-80">
                  Taux de couverture : {ligne.tauxSatisfaction}% ({ligne.qteAllouee.toLocaleString('fr-FR')} sur {besoin.toLocaleString('fr-FR')} plants)
                </span>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${
                isSatisfait
                  ? 'bg-rose-200/80 text-rose-900'
                  : isPartiel
                  ? 'bg-amber-200/80 text-amber-900'
                  : 'bg-red-200/80 text-red-900'
              }`}
            >
              {ligne.etat}
            </span>
          </div>

          {/* Grid Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Box 1: Localisation & Rattachement */}
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2.5">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                Localisation & Territorialité
              </span>
              <div className="space-y-1.5 pt-1 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">DRANEF :</span>
                  <span className="font-bold text-slate-900">{ligne.dranef}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">DPANEF :</span>
                  <span className="font-semibold text-slate-900">{ligne.dpanef}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Périmètre :</span>
                  <span className="font-semibold text-slate-900">{ligne.nomPerimetre}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Superficie Concer. :</span>
                  <span className="font-mono font-bold text-slate-900">{ligne.supConcernee} Ha</span>
                </div>
              </div>
            </div>

            {/* Box 2: Marché & Fiche Action */}
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2.5">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-rose-500" />
                Marché & Références Travaux
              </span>
              <div className="space-y-1.5 pt-1 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">N° Marché :</span>
                  <span className="font-mono font-bold text-slate-900">{ligne.numMarche}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">État Marché :</span>
                  <span className="font-semibold text-slate-800">{ligne.etatMarche}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Code Action :</span>
                  <span className="font-mono font-semibold text-slate-900">{ligne.codeAction}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Type :</span>
                  <span className="font-bold text-slate-900">{ligne.type || ligne.typeTravaux}</span>
                </div>
              </div>
            </div>

            {/* Box 3: Arbitrage des Pépinières */}
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2.5">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-rose-500" />
                Pépinières Concernées
              </span>
              <div className="space-y-1.5 pt-1 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Pépinière Prévue :</span>
                  <span className="font-bold text-slate-900">{ligne.pepinierePrevue}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Pépinière d’Enlèvement :</span>
                  <span className="font-bold text-rose-700">{ligne.pepiniereEnlevement || ligne.pepiniereApprovisionnement}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Fournisseur :</span>
                  {(ligne.fournisseur || '').toLowerCase().includes('entreprise') ? (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded text-[11px]">
                      À la charge de l'entreprise (Exclu péréquation)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-rose-800 bg-rose-100/90 border border-rose-300 px-2 py-0.5 rounded text-[11px]">
                      ANEF (Pépinières de l'État)
                    </span>
                  )}
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Identifiant Stock :</span>
                  <span className="font-mono text-[10px] text-slate-700">{ligne.identifiantStock || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">État Avancement :</span>
                  <span className="font-semibold text-slate-900">{ligne.etatAvancement}</span>
                </div>
              </div>
            </div>

            {/* Box 4: Volumes & Quantités de Plants */}
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2.5">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <TreePine className="w-3.5 h-3.5 text-rose-500" />
                Bilan Quantitatif (Plants)
              </span>
              <div className="space-y-1.5 pt-1 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Essence Forestière :</span>
                  <span className="font-bold text-rose-900">{ligne.essence}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Besoin Initial :</span>
                  <span className="font-mono font-bold text-slate-900">{besoin.toLocaleString('fr-FR')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-700 font-bold">Qté Allouée (Péréquée) :</span>
                  <span className="font-mono font-black text-rose-700">{ligne.qteAllouee.toLocaleString('fr-FR')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-700 font-medium">Qté Enlevée :</span>
                  <span className="font-mono font-bold text-blue-700">{ligne.qteEnlevee ? ligne.qteEnlevee.toLocaleString('fr-FR') : '0'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Qté Récupérée :</span>
                  <span className="font-mono text-slate-700">{ligne.qteRecuperee ? ligne.qteRecuperee.toLocaleString('fr-FR') : '0'}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-red-700 font-bold">Qté Manquante :</span>
                  <span className="font-mono font-black text-red-700">{ligne.qteManquante.toLocaleString('fr-FR')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Geospatial SIG Distance Card: Polygon Centroid <-> Paramètres Pépinière */}
          {(ligne.centroidLat != null || ligne.distanceKm != null || ligne.nearestPepiniere) && (
            <div className="bg-rose-50/40 p-4 rounded-lg border border-rose-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-rose-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-rose-500" />
                  Analyse Géospatiale SIG (Centroïde Périmètre ↔ Pépinière)
                </span>
                {ligne.epsgCode && (
                  <span className="px-2 py-0.5 rounded bg-white border border-rose-200 font-mono text-[10px] font-bold text-rose-700">
                    Projection source : EPSG:{ligne.epsgCode} → WGS84
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <span className="text-slate-500 font-semibold block mb-1">Centroïde Polygone</span>
                  {ligne.centroidLat != null && ligne.centroidLng != null ? (
                    <span className="font-mono font-bold text-slate-900">
                      {ligne.centroidLat.toFixed(5)}° N, {ligne.centroidLng.toFixed(5)}° E
                    </span>
                  ) : (
                    <span className="text-slate-400">Non géoréférencé</span>
                  )}
                </div>

                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <span className="text-slate-500 font-semibold block mb-1">
                    Pépinière Affectée {ligne.pepiniereMatchedName ? `(${ligne.pepiniereMatchedName})` : ''}
                  </span>
                  {ligne.pepiniereLat != null && ligne.pepiniereLng != null ? (
                    <div className="space-y-0.5">
                      <span className="font-mono text-slate-700 block">
                        {ligne.pepiniereLat.toFixed(5)}° N, {ligne.pepiniereLng.toFixed(5)}° E
                      </span>
                      <span className="font-mono font-black text-rose-700 text-xs block">
                        Distance : {ligne.distanceKm !== null && ligne.distanceKm !== undefined ? `${ligne.distanceKm.toLocaleString('fr-FR')} km` : '-'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-400">Coordonnées non renseignées en Paramètres</span>
                  )}
                </div>

                <div className="bg-white p-3 rounded-lg border border-rose-200">
                  <span className="text-rose-700 font-bold flex items-center gap-1 mb-1">
                    <Compass className="w-3 h-3" />
                    Pépinière la Plus Proche
                  </span>
                  {ligne.nearestPepiniere ? (
                    <div className="space-y-0.5">
                      <span className="font-bold text-slate-900 block">
                        {ligne.nearestPepiniere} {ligne.nearestPepiniereDranef ? `(${ligne.nearestPepiniereDranef})` : ''}
                      </span>
                      <span className="font-mono font-black text-emerald-700 text-xs block">
                        {ligne.nearestDistanceKm?.toLocaleString('fr-FR')} km
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Polygon / WKT Footprint if available */}
          {ligne.wkt && (
            <div className="bg-slate-100 p-3.5 rounded-lg border border-slate-200 space-y-1">
              <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <Layers className="w-3 h-3 text-rose-500" />
                Emprise Géographique SIG (WKT MULTIPOLYGON)
              </span>
              <p className="font-mono text-[10px] text-slate-600 break-all line-clamp-3 bg-white p-2 rounded border border-slate-200 select-all">
                {ligne.wkt}
              </p>
            </div>
          )}

          {/* Footer Decision Notice */}
          <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-lg flex items-center justify-between text-[11px] text-rose-900">
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-rose-500 shrink-0" />
              <span>Dossier officiel de péréquation validé au niveau central DRRCE / Direction Générale.</span>
            </span>
            <span className="font-mono font-bold text-rose-700">
              Ref : {ligne.dossierCode}
            </span>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors shadow-xs"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
