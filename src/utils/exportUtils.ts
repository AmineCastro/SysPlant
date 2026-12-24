import * as XLSX from 'xlsx';
import { DranefRecord } from '../types/dashboard';

export function exportToExcel(records: DranefRecord[], title = 'Tableau_de_Bord_ANEF_Distribution_Plants') {
  // Format table data for Excel export matching the official format
  const rows = records.map((r) => ({
    'Année': r.annee,
    'DRANEF': r.dranef,
    'Besoin en plants initial': r.besoinInitial,
    'Besoin en plants ajusté': r.besoinAjuste,
    'Besoin en plants notifié (OS)': r.besoinNotifie,
    'Quantité réceptionnée': r.qteReceptionnee,
    'Quantité distribuée (Programme régulier)': r.qteDistribueeRegulier,
    'Quantité distribuée (programme subvention)': r.qteDistribueeSubvention,
    'Quantité restante (Non distribuée)': r.qteRestante,
  }));

  // Add Total Row
  const totalBesoinInitial = records.reduce((s, r) => s + r.besoinInitial, 0);
  const totalBesoinAjuste = records.reduce((s, r) => s + r.besoinAjuste, 0);
  const totalBesoinNotifie = records.reduce((s, r) => s + r.besoinNotifie, 0);
  const totalReceptionnee = records.reduce((s, r) => s + r.qteReceptionnee, 0);
  const totalDistribReg = records.reduce((s, r) => s + r.qteDistribueeRegulier, 0);
  const totalDistribSub = records.reduce((s, r) => s + r.qteDistribueeSubvention, 0);
  const totalRestante = records.reduce((s, r) => s + r.qteRestante, 0);

  rows.push({
    'Année': 'TOTAL',
    'DRANEF': 'Toutes DRANEF confondues',
    'Besoin en plants initial': totalBesoinInitial,
    'Besoin en plants ajusté': totalBesoinAjuste,
    'Besoin en plants notifié (OS)': totalBesoinNotifie,
    'Quantité réceptionnée': totalReceptionnee,
    'Quantité distribuée (Programme régulier)': totalDistribReg,
    'Quantité distribuée (programme subvention)': totalDistribSub,
    'Quantité restante (Non distribuée)': totalRestante,
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);

  // Set column widths
  worksheet['!cols'] = [
    { wch: 10 }, // Année
    { wch: 28 }, // DRANEF
    { wch: 25 }, // Besoin initial
    { wch: 25 }, // Besoin ajusté
    { wch: 25 }, // Besoin notifié
    { wch: 24 }, // Réceptionnée
    { wch: 30 }, // Distribuée régulier
    { wch: 30 }, // Distribuée subvention
    { wch: 30 }, // Quantité restante
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Suivi Plants ANEF');

  const filename = `${title}_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, filename);
}

export function exportToCSV(records: DranefRecord[], filename = 'ANEF_Suivi_Plants.csv') {
  const headers = [
    'Année',
    'DRANEF',
    'Besoin initial',
    'Besoin ajusté',
    'Besoin notifié (OS)',
    'Quantité réceptionnée',
    'Quantité distribuée (Régulier)',
    'Quantité distribuée (Subvention)',
    'Quantité restante (Non distribuée)',
  ];

  const lines = records.map((r) => [
    r.annee,
    `"${r.dranef}"`,
    r.besoinInitial,
    r.besoinAjuste,
    r.besoinNotifie,
    r.qteReceptionnee,
    r.qteDistribueeRegulier,
    r.qteDistribueeSubvention,
    r.qteRestante,
  ].join(';'));

  const totalLine = [
    'TOTAL',
    '"National"',
    records.reduce((s, r) => s + r.besoinInitial, 0),
    records.reduce((s, r) => s + r.besoinAjuste, 0),
    records.reduce((s, r) => s + r.besoinNotifie, 0),
    records.reduce((s, r) => s + r.qteReceptionnee, 0),
    records.reduce((s, r) => s + r.qteDistribueeRegulier, 0),
    records.reduce((s, r) => s + r.qteDistribueeSubvention, 0),
    records.reduce((s, r) => s + r.qteRestante, 0),
  ].join(';');

  const csvContent = '\uFEFF' + [headers.join(';'), ...lines, totalLine].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('fr-FR').format(num);
}
