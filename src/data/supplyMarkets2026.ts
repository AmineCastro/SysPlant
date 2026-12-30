import { SupplyMarketRow } from '../types/perequation';

/**
 * Programme notifié par Marché de fourniture de plants (2026) — Source officielle jointe
 * Total national vérifié : 19 417 297 plants sur 24 marchés et 11 DRANEFs
 */
export const SUPPLY_MARKETS_2026: SupplyMarketRow[] = [
  // Béni Mellal-Khénifra (2 104 175)
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 01/2024/DRANEF-BMK', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azilal', essence: 'Cupressus arizonica', qteNotifiee: 460000 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 01/2024/DRANEF-BMK', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azilal', essence: 'Pinus halepensis', qteNotifiee: 150000 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 01/2024/DRANEF-BMK', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azilal', essence: 'Pinus pinaster maghrebiana', qteNotifiee: 56175 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 01/2024/DRANEF-BMK', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azilal', essence: 'Quercus rotundifolia', qteNotifiee: 0 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 01/2024/DRANEF-BMK', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azilal', essence: 'Tetraclinis articulata', qteNotifiee: 138000 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 01/2026/DRANEF-BMK', titulaire: 'Sté SATASN SARL', pepiniere: 'Aghbal', essence: 'Cedrus atlantica', qteNotifiee: 215000, isResilie: true, statut: 'Résilié' },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 01/2026/DRANEF-BMK', titulaire: 'Sté SATASN SARL', pepiniere: 'Aghbal', essence: 'Tetraclinis articulata', qteNotifiee: 285000, isResilie: true, statut: 'Résilié' },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 02/2026/DRANEF-BMK', titulaire: 'STE PEPINIERE GREEN ZONE SARL', pepiniere: 'Oued Zem', essence: 'Acacia cyanophylla', qteNotifiee: 32000 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 02/2026/DRANEF-BMK', titulaire: 'STE PEPINIERE GREEN ZONE SARL', pepiniere: 'Oued Zem', essence: 'Eucalyptus rudis', qteNotifiee: 360000 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 02/2026/DRANEF-BMK', titulaire: 'STE PEPINIERE GREEN ZONE SARL', pepiniere: 'Oued Zem', essence: 'Eucalyptus sideroxylon', qteNotifiee: 362000 },
  { dranef: 'Béni Mellal-Khénifra', marche: 'M 02/2026/DRANEF-BMK', titulaire: 'STE PEPINIERE GREEN ZONE SARL', pepiniere: 'Oued Zem', essence: 'Eucalyptus torquata', qteNotifiee: 46000 },

  // Grand Casablanca-Settat (1 761 836)
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Acacia gummifera', qteNotifiee: 273145 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Eucalyptus cladocalyx', qteNotifiee: 0 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Eucalyptus gomphocephala', qteNotifiee: 110514 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Eucalyptus sideroxylon', qteNotifiee: 52218 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Eucalyptus torquata', qteNotifiee: 439507 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Pinus halepensis', qteNotifiee: 98000 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Quercus suber', qteNotifiee: 0 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Schinus molle', qteNotifiee: 16773 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 01/2026/DRANEF-CS', titulaire: 'KADRI AHMED', pepiniere: 'MACHRAA BEN ABOU', essence: 'Tetraclinis articulata', qteNotifiee: 201969 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Acacia cyanophylla', qteNotifiee: 57658 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Acacia gummifera', qteNotifiee: 0 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Acacia horrida', qteNotifiee: 8085 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Argania spinosa', qteNotifiee: 200000 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Ceratonia siliqua', qteNotifiee: 24805 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Eucalyptus sideroxylon', qteNotifiee: 144000 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Prosopis juliflora', qteNotifiee: 0 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Schinus molle', qteNotifiee: 28600 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Schinus terebinthifolius', qteNotifiee: 0 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Tamarix aphylla', qteNotifiee: 6562 },
  { dranef: 'Grand Casablanca-Settat', marche: 'M 02/2026/DRANEF-CS', titulaire: 'Société DEUX S AGRO', pepiniere: 'Ain Tizgha', essence: 'Tetraclinis articulata', qteNotifiee: 100000 },

  // Drâa-Tafilalet (1 450 000)
  { dranef: 'Drâa-Tafilalet', marche: 'M 01/2026/DRANEF-DT', titulaire: 'SOCATRAFOR', pepiniere: 'Midelt, Zaouiat Sidi Hamza et Telouat', essence: 'Cupressus arizonica', qteNotifiee: 610000 },
  { dranef: 'Drâa-Tafilalet', marche: 'M 01/2026/DRANEF-DT', titulaire: 'SOCATRAFOR', pepiniere: 'Midelt, Zaouiat Sidi Hamza et Telouat', essence: 'Cupressus atlantica', qteNotifiee: 90000 },
  { dranef: 'Drâa-Tafilalet', marche: 'M 01/2026/DRANEF-DT', titulaire: 'SOCATRAFOR', pepiniere: 'Midelt, Zaouiat Sidi Hamza et Telouat', essence: 'Pinus halepensis', qteNotifiee: 300000 },
  { dranef: 'Drâa-Tafilalet', marche: 'M 01/2026/DRANEF-DT', titulaire: 'SOCATRAFOR', pepiniere: 'Midelt, Zaouiat Sidi Hamza et Telouat', essence: 'Quercus rotundifolia', qteNotifiee: 0 },
  { dranef: 'Drâa-Tafilalet', marche: 'M 02/2026/DRANEF-DT', titulaire: 'OUK FOREST', pepiniere: 'Errachidia et Zagora', essence: 'Acacia raddiana', qteNotifiee: 404000 },
  { dranef: 'Drâa-Tafilalet', marche: 'M 02/2026/DRANEF-DT', titulaire: 'OUK FOREST', pepiniere: 'Errachidia et Zagora', essence: 'Eucalyptus torquata', qteNotifiee: 46000 },

  // Fès-Meknès (2 600 000)
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Bab Azhar', essence: 'Cedrus atlantica', qteNotifiee: 61250 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Bab Azhar', essence: 'Ceratonia siliqua', qteNotifiee: 13000 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Bab Azhar', essence: 'Pinus pinaster maghrebiana', qteNotifiee: 300000 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Bab Azhar', essence: 'Quercus rotundifolia', qteNotifiee: 100000 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Bab Azhar', essence: 'Quercus suber', qteNotifiee: 0 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Bab Azhar', essence: 'Tetraclinis articulata', qteNotifiee: 170000 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Bouhlou', essence: 'Pinus halepensis', qteNotifiee: 355750 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sahel Boutaher', essence: 'Ceratonia siliqua', qteNotifiee: 0 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sahel Boutaher', essence: 'Pinus halepensis', qteNotifiee: 0 },
  { dranef: 'Fès-Meknès', marche: 'M 01/2026/DRANEF-FM', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sahel Boutaher', essence: 'Tetraclinis articulata', qteNotifiee: 0 },
  { dranef: 'Fès-Meknès', marche: 'M 02/2026/DRANEF-FM', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azrou', essence: 'Cedrus atlantica', qteNotifiee: 400000 },
  { dranef: 'Fès-Meknès', marche: 'M 02/2026/DRANEF-FM', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azrou', essence: 'Cupressus arizonica', qteNotifiee: 23000 },
  { dranef: 'Fès-Meknès', marche: 'M 02/2026/DRANEF-FM', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azrou', essence: 'Pinus halepensis', qteNotifiee: 189000 },
  { dranef: 'Fès-Meknès', marche: 'M 02/2026/DRANEF-FM', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azrou', essence: 'Quercus rotundifolia', qteNotifiee: 300000 },
  { dranef: 'Fès-Meknès', marche: 'M 02/2026/DRANEF-FM', titulaire: 'HARRONI MY BRAHIM', pepiniere: 'Azrou', essence: 'Tetraclinis articulata', qteNotifiee: 88000 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Acacia cyanophylla', qteNotifiee: 5000 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Cedrus atlantica', qteNotifiee: 159810 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Ceratonia siliqua', qteNotifiee: 2600 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Cupressus arizonica', qteNotifiee: 60000 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Eucalyptus torquata', qteNotifiee: 6090 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Pinus halepensis', qteNotifiee: 183000 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Quercus rotundifolia', qteNotifiee: 40000 },
  { dranef: 'Fès-Meknès', marche: 'M 03/2026/DRANEF-FM', titulaire: 'Sté SATASN SARL', pepiniere: 'TADDOUTE', essence: 'Tetraclinis articulata', qteNotifiee: 143500 },

  // Guelmim-Oued Noun / GON (300 000)
  { dranef: 'Guelmim-Oued Noun', marche: 'M 19/GON/2025', titulaire: 'TRFAS LASIAD', pepiniere: 'Guelmim', essence: 'Acacia raddiana', qteNotifiee: 130000 },
  { dranef: 'Guelmim-Oued Noun', marche: 'M 19/GON/2025', titulaire: 'TRFAS LASIAD', pepiniere: 'Guelmim', essence: 'Argania spinosa', qteNotifiee: 170000 },
  { dranef: 'Guelmim-Oued Noun', marche: 'M 19/GON/2025', titulaire: 'TRFAS LASIAD', pepiniere: 'Guelmim', essence: 'Tamarix aphylla', qteNotifiee: 0 },

  // Laâyoune-Sakia El Hamra / LSH (500 000)
  { dranef: 'Laâyoune-Sakia El Hamra', marche: 'M 01/2026/DRANEF-LSH', titulaire: 'STE GLATRO', pepiniere: 'Foum El Oued', essence: 'Acacia raddiana', qteNotifiee: 160000 },
  { dranef: 'Laâyoune-Sakia El Hamra', marche: 'M 01/2026/DRANEF-LSH', titulaire: 'STE GLATRO', pepiniere: 'Foum El Oued', essence: 'Nitraria retusa', qteNotifiee: 12600 },
  { dranef: 'Laâyoune-Sakia El Hamra', marche: 'M 01/2026/DRANEF-LSH', titulaire: 'STE GLATRO', pepiniere: 'Foum El Oued', essence: 'Prosopis juliflora', qteNotifiee: 39000 },
  { dranef: 'Laâyoune-Sakia El Hamra', marche: 'M 01/2026/DRANEF-LSH', titulaire: 'STE GLATRO', pepiniere: 'Foum El Oued', essence: 'Tamarix aphylla', qteNotifiee: 38400 },
  { dranef: 'Laâyoune-Sakia El Hamra', marche: 'M 02/2026/DRANEF-LSH', titulaire: 'STE RICHE TRAVAUX', pepiniere: 'Rbieb', essence: 'Acacia raddiana', qteNotifiee: 232000 },
  { dranef: 'Laâyoune-Sakia El Hamra', marche: 'M 02/2026/DRANEF-LSH', titulaire: 'STE RICHE TRAVAUX', pepiniere: 'Rbieb', essence: 'Balanites aegyptiaca', qteNotifiee: 0 },
  { dranef: 'Laâyoune-Sakia El Hamra', marche: 'M 02/2026/DRANEF-LSH', titulaire: 'STE RICHE TRAVAUX', pepiniere: 'Rbieb', essence: 'Tamarix aphylla', qteNotifiee: 18000 },

  // Marrakech-Safi (1 822 602)
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Talilite', essence: 'Cedrus atlantica', qteNotifiee: 49585 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Talilite', essence: 'Cupressus arizonica', qteNotifiee: 200000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Talilite', essence: 'Cupressus atlantica', qteNotifiee: 80000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Talilite', essence: 'Pinus pinaster maghrebiana', qteNotifiee: 100000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Talilite', essence: 'Quercus rotundifolia', qteNotifiee: 0 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Talilite', essence: 'Robinia pseudoacacia', qteNotifiee: 0 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Acacia gummifera', qteNotifiee: 60000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Acacia horrida', qteNotifiee: 22000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Argania spinosa', qteNotifiee: 178000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Eucalyptus torquata', qteNotifiee: 20000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Pinus halepensis', qteNotifiee: 300000 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Schinus molle', qteNotifiee: 31342 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Schinus terebinthifolius', qteNotifiee: 0 },
  { dranef: 'Marrakech-Safi', marche: 'M 01/2026/DRANEF-MS', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Palmeraie', essence: 'Tipuana speciosa', qteNotifiee: 0 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Acacia cyanophylla', qteNotifiee: 57000 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Acacia cyclops', qteNotifiee: 15000 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Acacia gummifera', qteNotifiee: 0 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Argania spinosa', qteNotifiee: 400000 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Casuarina cunninghamiana', qteNotifiee: 0 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Ceratonia siliqua', qteNotifiee: 15000 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Eucalyptus gomphocephalla', qteNotifiee: 71000 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Eucalyptus torquata', qteNotifiee: 130000 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Lycium intricatum', qteNotifiee: 27500 },
  { dranef: 'Marrakech-Safi', marche: 'M 02/2026/DRANEF-MS', titulaire: 'Sté SATASN SARL', pepiniere: 'Ounagha', essence: 'Tetraclinis articulata', qteNotifiee: 66175 },

  // Oriental (2 124 400)
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Acacia cyanophylla', qteNotifiee: 50400 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Argania spinosa', qteNotifiee: 19000 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Casuarina cunninghamiana', qteNotifiee: 0 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Ceratonia siliqua', qteNotifiee: 8000 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Cupressus sempervirens', qteNotifiee: 25000 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Eucalyptus torquata', qteNotifiee: 370000 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Pinus halepensis', qteNotifiee: 239000 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Quercus rotundifolia', qteNotifiee: 0 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Schinus molle', qteNotifiee: 60000 },
  { dranef: 'Oriental', marche: 'M 03/2026/DRANEF-O', titulaire: 'KADRI AHMED', pepiniere: 'El Hamri', essence: 'Tetraclinis articulata', qteNotifiee: 463000 },
  { dranef: 'Oriental', marche: 'M 04/2026/DRANEF-O', titulaire: 'SOKATRAFOR', pepiniere: 'Taourirt', essence: 'Ceratonia siliqua', qteNotifiee: 0 },
  { dranef: 'Oriental', marche: 'M 04/2026/DRANEF-O', titulaire: 'SOKATRAFOR', pepiniere: 'Taourirt', essence: 'Eucalyptus torquata', qteNotifiee: 250000 },
  { dranef: 'Oriental', marche: 'M 04/2026/DRANEF-O', titulaire: 'SOKATRAFOR', pepiniere: 'Taourirt', essence: 'Pinus halepensis', qteNotifiee: 400000 },
  { dranef: 'Oriental', marche: 'M 04/2026/DRANEF-O', titulaire: 'SOKATRAFOR', pepiniere: 'Taourirt', essence: 'Tetraclinis articulata', qteNotifiee: 240000 },

  // Rabat-Salé-Kénitra (3 692 742)
  { dranef: 'Rabat-Salé-Kénitra', marche: '39/2023', titulaire: 'KADRI AHMED', pepiniere: 'Dar Salem', essence: 'Acacia mollissima', qteNotifiee: 150000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '39/2023', titulaire: 'KADRI AHMED', pepiniere: 'Dar Salem', essence: 'Eucalyptus camaldulensis', qteNotifiee: 200000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '39/2023', titulaire: 'KADRI AHMED', pepiniere: 'Dar Salem', essence: 'Eucalyptus sideroxylon', qteNotifiee: 68000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '39/2023', titulaire: 'KADRI AHMED', pepiniere: 'Dar Salem', essence: 'Pinus pinaster var atlantica', qteNotifiee: 110000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '39/2023', titulaire: 'KADRI AHMED', pepiniere: 'Dar Salem', essence: 'Quercus suber', qteNotifiee: 310000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Acacia cyanophylla', qteNotifiee: 72000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Acacia cyclops', qteNotifiee: 28000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Acacia mollissima', qteNotifiee: 491000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Eucalyptus camaldulensis', qteNotifiee: 320000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Eucalyptus gomphocephalla', qteNotifiee: 25000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Eucalyptus sideroxylon', qteNotifiee: 150000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Pinus halepensis', qteNotifiee: 400000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '40/2023', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Tetraclinis articulata', qteNotifiee: 280000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '41/2023', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sidi Amira', essence: 'Acacia cyanophylla', qteNotifiee: 3000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '41/2023', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sidi Amira', essence: 'Acacia cyclops', qteNotifiee: 7000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '41/2023', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sidi Amira', essence: 'Acacia mollissima', qteNotifiee: 12000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '41/2023', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sidi Amira', essence: 'Casuarina cunninghamiana', qteNotifiee: 62000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '41/2023', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sidi Amira', essence: 'Cupressus sempervirens', qteNotifiee: 40000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '41/2023', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sidi Amira', essence: 'Eucalyptus camaldulensis', qteNotifiee: 203000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: '41/2023', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Sidi Amira', essence: 'Eucalyptus gomphocephalla', qteNotifiee: 162000 },
  { dranef: 'Rabat-Salé-Kénitra', marche: 'Engagement AHOUZY', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Acacia mollissima', qteNotifiee: 25750 },
  { dranef: 'Rabat-Salé-Kénitra', marche: 'Engagement AHOUZY', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Eucalyptus sideroxylon', qteNotifiee: 72134 },
  { dranef: 'Rabat-Salé-Kénitra', marche: 'Engagement AHOUZY', titulaire: 'Sté SATASN SARL', pepiniere: 'Chetba', essence: 'Pinus halepensis', qteNotifiee: 501858 },

  // Souss-Massa (1 835 968)
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Acacia cyanophylla', qteNotifiee: 365366 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Acacia cyclops', qteNotifiee: 154710 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Acacia gummifera', qteNotifiee: 8190 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Acacia raddiana', qteNotifiee: 29852 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Argania spinosa', qteNotifiee: 1190847 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Balanites aegyptiaca', qteNotifiee: 525 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Cassia sp.', qteNotifiee: 525 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Ceratonia siliqua', qteNotifiee: 9828 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Cupressus arizonica', qteNotifiee: 49875 },
  { dranef: 'Souss-Massa', marche: 'M 01/2026/DRANEF-SM', titulaire: 'Ecofertlizing', pepiniere: 'Ait Hammadi', essence: 'Retama monosperma', qteNotifiee: 26250 },

  // Tanger-Tetouan-Al Hoceima (1 225 574)
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Ceratonia siliqua', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Eucalyptus camaldulensis', qteNotifiee: 198437 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Eucalyptus globulus', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Eucalyptus gomphocephalla', qteNotifiee: 106725 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Pinus halepensis', qteNotifiee: 150000 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Pinus pinaster var atlantica', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Pinus pinea', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 01/2026/DRANEF-TTA', titulaire: 'RGUIBI MOAHMMED', pepiniere: 'Larache', essence: 'Quercus suber', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Acacia cyanophylla', qteNotifiee: 24740 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Acacia cyclops', qteNotifiee: 22907 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Acacia mollissima', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Ceratonia siliqua', qteNotifiee: 100065 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Eucalyptus camaldulensis', qteNotifiee: 98449 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Eucalyptus gomphocephalla', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Eucalyptus torquata', qteNotifiee: 22907 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Pinus canariensis', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Pinus halepensis', qteNotifiee: 279124 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Pinus pinaster maghrebiana', qteNotifiee: 99211 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Pinus pinaster var atlantica', qteNotifiee: 68000 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Quercus rotundifolia', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Quercus suber', qteNotifiee: 0 },
  { dranef: 'Tanger-Tetouan-Al Hoceima', marche: 'M 02/2026/DRANEF-TTA', titulaire: 'STE TTOBA TRAVAUX', pepiniere: 'Tétouan', essence: 'Tetraclinis articulata', qteNotifiee: 55009 },
];

export function canonicalDranefName(name: string): string {
  const norm = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’\s-]+/g, '')
    .replace(/^l(?=oriental)/, '');

  if (norm === 'gon' || norm.includes('guelmim')) return 'Guelmim-Oued Noun';
  if (norm === 'lsh' || norm.includes('laayoune')) return 'Laâyoune-Sakia El Hamra';
  if (norm.includes('oriental')) return 'Oriental';
  if (norm.includes('tanger')) return 'Tanger-Tetouan-Al Hoceima';
  if (norm.includes('draa')) return 'Drâa-Tafilalet';
  if (norm.includes('fes')) return 'Fès-Meknès';
  if (norm.includes('beni') || norm.includes('khenifra')) return 'Béni Mellal-Khénifra';
  if (norm.includes('casablanca')) return 'Grand Casablanca-Settat';
  if (norm.includes('marrakech')) return 'Marrakech-Safi';
  if (norm.includes('rabat')) return 'Rabat-Salé-Kénitra';
  if (norm.includes('souss')) return 'Souss-Massa';
  if (norm.includes('dakhla')) return 'Dakhla-Oued Ed-Dahab';
  return name;
}

export function normalizeEssenceKey(name: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/gomphocephalla/g, 'gomphocephala')
    .replace(/\bsp\.?$/g, 'sp')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
