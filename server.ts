import express, { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import proj4 from 'proj4';
import { INITIAL_ANEF_RECORDS } from './src/data/fallbackData.ts';
import { DranefRecord, DrrceApiStatus } from './src/types/dashboard.ts';

// Official Morocco Merchich Lambert Conic Conformal Zones & WebMercator/WGS84
proj4.defs('EPSG:26191', '+proj=lcc +lat_1=33.3 +lat_0=33.3 +lon_0=-5.4 +k_0=0.999625769 +x_0=500000 +y_0=300000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs');
proj4.defs('EPSG:26192', '+proj=lcc +lat_1=29.7 +lat_0=29.7 +lon_0=-5.4 +k_0=0.999615596 +x_0=500000 +y_0=300000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs');
proj4.defs('EPSG:26193', '+proj=lcc +lat_1=26.1 +lat_0=26.1 +lon_0=-5.4 +k_0=0.9996 +x_0=1200000 +y_0=400000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs');
proj4.defs('EPSG:26194', '+proj=lcc +lat_1=26.1 +lat_0=26.1 +lon_0=-5.4 +k_0=0.999616304 +x_0=1200000 +y_0=400000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs');
proj4.defs('EPSG:26195', '+proj=lcc +lat_1=22.5 +lat_0=22.5 +lon_0=-5.4 +k_0=0.999616437 +x_0=1500000 +y_0=400000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Use port 3000 as required by the dev environment, or respect --port from CLI
const portArgIndex = process.argv.indexOf('--port');
const cliPort = portArgIndex !== -1 ? parseInt(process.argv[portArgIndex + 1], 10) : NaN;
const PORT = !isNaN(cliPort)
  ? cliPort
  : (process.env.PORT && process.env.PORT !== '8080' ? parseInt(process.env.PORT, 10) : 3000);

app.use(express.json({ limit: '10mb' }));

const DRRCE_HOST = process.env.DRRCE_HOST || 'app.drrce.com';
const DRRCE_PORT = parseInt(process.env.DRRCE_PORT || '80', 10);
const DRRCE_USER = process.env.DRRCE_USER || 'Halim';
const DRRCE_PASS = process.env.DRRCE_PASS || '02121981';
const AUTH_HEADER = 'Basic ' + Buffer.from(`${DRRCE_USER}:${DRRCE_PASS}`).toString('base64');
const ESPO_AUTH_HEADER = Buffer.from(`${DRRCE_USER}:${DRRCE_PASS}`).toString('base64');

// Directory paths: Bundled read-only repository files vs Writable /tmp in Vercel Serverless
const BUNDLED_DATA_DIR = fs.existsSync(path.resolve(process.cwd(), 'data'))
  ? path.resolve(process.cwd(), 'data')
  : path.resolve(__dirname, 'data');

const WRITABLE_DATA_DIR = process.env.VERCEL ? path.resolve('/tmp', 'data') : BUNDLED_DATA_DIR;

const WRITABLE_DATA_FILE = path.resolve(WRITABLE_DATA_DIR, 'anef_records.json');
const BUNDLED_DATA_FILE = path.resolve(BUNDLED_DATA_DIR, 'anef_records.json');

const WRITABLE_PEREQUATIONS_FILE = path.resolve(WRITABLE_DATA_DIR, 'perequations_cache.json');
const BUNDLED_PEREQUATIONS_FILE = path.resolve(BUNDLED_DATA_DIR, 'perequations_cache.json');

const WRITABLE_REGARNIS2_FILE = path.resolve(WRITABLE_DATA_DIR, 'regarnis2_cache.json');
const BUNDLED_REGARNIS2_FILE = path.resolve(BUNDLED_DATA_DIR, 'regarnis2_cache.json');

const WRITABLE_BE_BS_FILE = path.resolve(WRITABLE_DATA_DIR, 'tracking_be_bs_cache.json');
const BUNDLED_BE_BS_FILE = path.resolve(BUNDLED_DATA_DIR, 'tracking_be_bs_cache.json');

const WRITABLE_STOCK_PEREQ_FILE = path.resolve(WRITABLE_DATA_DIR, 'stock_pereq_cache.json');
const BUNDLED_STOCK_PEREQ_FILE = path.resolve(BUNDLED_DATA_DIR, 'stock_pereq_cache.json');

try {
  if (!fs.existsSync(WRITABLE_DATA_DIR)) {
    fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
  }
} catch (e) {
  // Read-only filesystem fallback
}

// In-memory records initialized from disk (checking /tmp then bundled repo file)
function loadInitialRecords(): DranefRecord[] {
  if (fs.existsSync(WRITABLE_DATA_FILE)) {
    try {
      const raw = fs.readFileSync(WRITABLE_DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
  }
  if (fs.existsSync(BUNDLED_DATA_FILE)) {
    try {
      const raw = fs.readFileSync(BUNDLED_DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        try {
          if (!fs.existsSync(WRITABLE_DATA_DIR)) fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
          fs.writeFileSync(WRITABLE_DATA_FILE, JSON.stringify(parsed, null, 2));
        } catch (e) {}
        return parsed;
      }
    } catch (e) {}
  }
  return [...INITIAL_ANEF_RECORDS];
}

let currentRecords: DranefRecord[] = loadInitialRecords();

function persistRecords() {
  try {
    if (!fs.existsSync(WRITABLE_DATA_DIR)) {
      fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(WRITABLE_DATA_FILE, JSON.stringify(currentRecords, null, 2));
  } catch (err) {
    // Graceful warning for read-only serverless lambda environments
    console.warn('Note: Persistent disk save skipped in serverless environment.');
  }
}

// Standard ANEF DRANEF Regional Directorate Codes (aligned with EspoCRM identifiantStock segments)
const DRANEF_CODES: Record<string, string> = {
  RSK: 'Rabat-Salé-Kénitra',
  K: 'Rabat-Salé-Kénitra',
  BMK: 'Béni Mellal-Khénifra',
  GON: 'Guelmim-Oued Noun',
  LSH: 'Laâyoune-Sakia El Hamra',
  FM: 'Fès-Meknès',
  SM: 'Souss-Massa',
  O: "L'Oriental",
  OR: "L'Oriental",
  TTH: 'Tanger-Tétouan-Al Hoceïma',
  TTA: 'Tanger-Tétouan-Al Hoceïma',
  MS: 'Marrakech-Safi',
  CS: 'Grand Casablanca-Settat',
  GCS: 'Grand Casablanca-Settat',
  DT: 'Drâa-Tafilalet',
  DAK: 'Dakhla-Oued Ed-Dahab',
};

const CANONICAL_DRANEFS: string[] = [
  'Tanger-Tétouan-Al Hoceïma',
  "L'Oriental",
  'Fès-Meknès',
  'Rabat-Salé-Kénitra',
  'Béni Mellal-Khénifra',
  'Grand Casablanca-Settat',
  'Marrakech-Safi',
  'Drâa-Tafilalet',
  'Souss-Massa',
  'Guelmim-Oued Noun',
  'Laâyoune-Sakia El Hamra',
  'Dakhla-Oued Ed-Dahab',
];

function canonicalizeDranef(name: string | null | undefined): string {
  const raw = String(name || '').trim();
  if (!raw) return 'Autre';
  const norm = normalizeDranefKey(raw);
  const match = CANONICAL_DRANEFS.find((c) => normalizeDranefKey(c) === norm);
  return match || raw;
}

// Helper to make requests to DRRCE EspoCRM API
function fetchDrrce(endpoint: string, timeoutMs = 15000): Promise<{ status: number; data: any; latencyMs: number }> {
  return new Promise((resolve) => {
    const start = Date.now();
    const req = http.request(
      {
        host: DRRCE_HOST,
        port: DRRCE_PORT,
        path: endpoint.startsWith('/') ? endpoint : `/${endpoint}`,
        method: 'GET',
        headers: {
          Authorization: AUTH_HEADER,
          'Espo-Authorization': ESPO_AUTH_HEADER,
          Accept: 'application/json',
          'User-Agent': 'ANEF-DG-Dashboard/1.0',
        },
        timeout: timeoutMs,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          const latencyMs = Date.now() - start;
          try {
            const parsed = JSON.parse(body);
            resolve({ status: res.statusCode || 200, data: parsed, latencyMs });
          } catch (e) {
            resolve({ status: res.statusCode || 500, data: body, latencyMs });
          }
        });
      }
    );

    req.on('error', (err) => {
      resolve({ status: 500, data: { error: err.message }, latencyMs: Date.now() - start });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 504, data: { error: 'Timeout connecting to DRRCE server' }, latencyMs: Date.now() - start });
    });

    req.end();
  });
}

// Helper to fetch binary files (attachments) from DRRCE EspoCRM server-side
function fetchDrrceBinary(
  endpoint: string,
  timeoutMs = 20000
): Promise<{ status: number; contentType: string; buffer: Buffer }> {
  return new Promise((resolve) => {
    const req = http.request(
      {
        host: DRRCE_HOST,
        port: DRRCE_PORT,
        path: endpoint.startsWith('/') ? endpoint : `/${endpoint}`,
        method: 'GET',
        headers: {
          Authorization: AUTH_HEADER,
          'Espo-Authorization': ESPO_AUTH_HEADER,
          'User-Agent': 'ANEF-DG-Dashboard/1.0',
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 200,
            contentType: String(res.headers['content-type'] || 'application/octet-stream'),
            buffer: Buffer.concat(chunks),
          });
        });
      }
    );

    req.on('error', () => {
      resolve({ status: 502, contentType: 'text/plain', buffer: Buffer.alloc(0) });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 504, contentType: 'text/plain', buffer: Buffer.alloc(0) });
    });

    req.end();
  });
}

// In-depth reception audit cache
let cachedPvAudit: any[] = [];
let cachedDistributionAudit: any[] = [];

// Build Reception Audit with strict referential integrity (full pagination via fetchAllDrrce)
async function buildReceptionAudit() {
  try {
    const [brList, pvList, pepList, osList] = await Promise.all([
      fetchAllDrrce('/api/v1/CBonReceptionPlants', 12000),
      fetchAllDrrce('/api/v1/CPvReceptionLigne', 15000),
      fetchAllDrrce('/api/v1/Pepiniere', 10000),
      fetchAllDrrce('/api/v1/CCOrdreDeServicePlants', 10000),
    ]);

    // Filter out deleted or non-existent Bons de Réception
    const activeBrMap: Record<string, any> = {};
    brList.forEach((b: any) => {
      if (!b.deleted) {
        activeBrMap[b.id] = b;
      }
    });

    const pepMap: Record<string, any> = {};
    pepList.forEach((p: any) => {
      pepMap[p.id] = p;
      if (p.name) pepMap[p.name] = p;
    });

    const osMap: Record<string, any> = {};
    osList.forEach((o: any) => {
      osMap[o.id] = o;
    });

    // ONLY retain PV lines whose parent Bon de Réception exists and is NOT deleted!
    const activePvList = pvList.filter((pv: any) => {
      if (pv.deleted) return false;
      return !!activeBrMap[pv.cBonReceptionPlantsId];
    });

    cachedPvAudit = activePvList.map((pv: any) => {
      const br = activeBrMap[pv.cBonReceptionPlantsId];
      const os = br ? osMap[br.cCOrdreDeServicePlantsId] : null;
      const pep = br ? (pepMap[br.pepiniereId] || pepMap[br.pepiniereName]) : null;
      const stockId = pv.identifiantStock || '';

      // Campagne Programme
      let campagne = '2025';
      const campMatch = stockId.match(/(?:PR|CP)-?(\d{4})/i);
      if (campMatch) {
        campagne = campMatch[1];
      } else if (os && os.programmeName) {
        campagne = os.programmeName.replace('CP-', '').trim();
      } else if (br && br.dateReception) {
        campagne = br.dateReception.slice(0, 4);
      }

      // DRANEF: authoritative nursery region (`pep.dRANEF`) FIRST,
      // fallback to `identifiantStock` code (because nurseries like Foum El Oued / Rbieb use -GON- stock codes)
      let dranefRaw: string | null = pep?.dRANEF || pep?.dRANEFName || null;
      if (!dranefRaw && stockId) {
        for (const code in DRANEF_CODES) {
          const regex = new RegExp(`[-_]${code}[-_]`, 'i');
          if (regex.test(stockId)) {
            dranefRaw = DRANEF_CODES[code];
            break;
          }
        }
      }
      if (!dranefRaw && br && br.pepiniereName) dranefRaw = br.pepiniereName;
      const dranef = canonicalizeDranef(dranefRaw);

      return {
        id: pv.id,
        bonReceptionId: pv.cBonReceptionPlantsId,
        bonCode: br ? (br.code || br.name) : 'RP-INCONNU',
        etatBon: br ? br.etat : 'Non renseigné',
        dateReception: br?.dateReception || '2025-12-10',
        campagneOfficielle: campagne,
        annee: campagne,
        pepiniere: br?.pepiniereName || 'Non spécifiée',
        dranef: dranef,
        essence: pv.essenceName || 'Essence forestière',
        qtePrevue: Number(pv.qtePrevue) || 0,
        qteLivreePhysique: Number(pv.qteLivree) || 0,
        qteTotaleALivrer: Number(pv.qteTotaleALivrer) || Number(pv.qtePrevue) || 0,
        identifiantStock: stockId,
      };
    });

    return cachedPvAudit;
  } catch (err) {
    console.error('Error building reception audit:', err);
    return cachedPvAudit;
  }
}

// Build Distribution & Enlèvement Audit with strict referential integrity (full pagination via fetchAllDrrce)
async function buildDistributionAudit() {
  try {
    const [bsListRaw, bslListRaw, beListRaw] = await Promise.all([
      fetchAllDrrce('/api/v1/CBonSortie', 12000),
      fetchAllDrrce('/api/v1/CBonSortieLigne', 12000),
      fetchAllDrrce('/api/v1/CBonEnlevement', 12000),
    ]);

    const bsList: any[] = bsListRaw.filter((b: any) => !b.deleted);
    const bslList: any[] = bslListRaw.filter((l: any) => !l.deleted);
    const beList: any[] = beListRaw.filter((b: any) => !b.deleted);

    const activeBsMap: Record<string, any> = {};
    bsList.forEach((b: any) => { activeBsMap[b.id] = b; });

    const activeBeMap: Record<string, any> = {};
    beList.forEach((b: any) => { activeBeMap[b.id] = b; });

    // CRITICAL: Filter out any child sortie lines whose parent Bon de Sortie was deleted or missing,
    // AND if linked to a Bon d'Enlèvement, ensure the parent Bon d'Enlèvement was not deleted!
    const activeSortieLines = bslList.filter((l: any) => {
      const bs = activeBsMap[l.cBonSortieId];
      if (!bs) return false;
      // If linked to an enlevement, verify the enlevement is active and not deleted
      if (bs.cBonEnlevementId && !activeBeMap[bs.cBonEnlevementId]) {
        // Parent Bon d'Enlèvement was deleted in EspoCRM!
        return false;
      }
      return true;
    });

    cachedDistributionAudit = activeSortieLines.map((l: any) => {
      const bs = activeBsMap[l.cBonSortieId];
      const be = bs?.cBonEnlevementId ? activeBeMap[bs.cBonEnlevementId] : null;

      const isSubvention = (bs.typeProgramme && bs.typeProgramme.toLowerCase().includes('subvention')) ||
                           (be && be.typeProgramme && be.typeProgramme.toLowerCase().includes('subvention')) ||
                           !!be?.subventionId;

      // Extract Campagne
      let campagne = '2025';
      if (be && be.programmeName) {
        campagne = be.programmeName.replace('CP-', '').trim();
      } else if (l.identifiantStock) {
        const campMatch = l.identifiantStock.match(/(?:PR|CP)-?(\d{4})/i);
        if (campMatch) campagne = campMatch[1];
      } else if (bs.date) {
        campagne = bs.date.slice(0, 4);
      }

      // Extract DRANEF (normalized to canonical name)
      let dranefRaw: string | null = be?.dRANEFName || be?.dranef || null;
      if (!dranefRaw && l.identifiantStock) {
        for (const code in DRANEF_CODES) {
          const regex = new RegExp(`[-_]${code}[-_]`, 'i');
          if (regex.test(l.identifiantStock)) {
            dranefRaw = DRANEF_CODES[code];
            break;
          }
        }
      }
      if (!dranefRaw && bs.pepinieres) {
        dranefRaw = bs.pepinieres;
      }
      const dranef = canonicalizeDranef(dranefRaw);

      return {
        id: l.id,
        bonSortieId: bs.id,
        bonSortieCode: bs.code || bs.name || 'BS-INCONNU',
        etatBonSortie: bs.etat || 'En instance',
        dateSortie: bs.date || bs.createdAt,
        bonEnlevementId: be?.id || null,
        bonEnlevementCode: be ? (be.code || be.name) : (bs.numBonEnlevement || 'N/A'),
        etatBonEnlevement: be ? be.etat : 'N/A',
        campagneOfficielle: campagne,
        annee: campagne,
        dranef,
        pepiniere: bs.pepiniereName || bs.pepinieres || 'N/A',
        essence: l.essenceName || 'Essence',
        perimetre: l.perimetre || 'Chantier domanial',
        typeProgramme: isSubvention ? 'Subvention' : 'Régulier',
        qteSortie: Number(l.qteSortie) || 0,
        qteRecue: Number(l.qteRecue) || 0,
        identifiantStock: l.identifiantStock || '',
      };
    });

    return cachedDistributionAudit;
  } catch (err) {
    console.error('Error building distribution audit:', err);
    return cachedDistributionAudit;
  }
}

// Check DRRCE API status
app.get('/api/drrce/status', async (_req: Request, res: Response) => {
  try {
    const userResult = await fetchDrrce('/api/v1/App/user', 6000);
    const connected = userResult.status === 200 && !!userResult.data?.user;

    let counts = {
      programmes: 17,
      lignesProgramme: 494,
      ordresDeService: 37,
      especesOS: 367,
      bonsReception: 0,
      lignesReception: 0,
      bonsSortie: 10,
      lignesSortie: 18,
      bonsEnlevement: 16,
      lignesEnlevement: 26,
    };

    if (connected) {
      const [pRes, osRes, brRes, bsRes, beRes] = await Promise.all([
        fetchDrrce('/api/v1/CProgrammeRgionalBesoinsEnPlants?maxSize=1', 5000),
        fetchDrrce('/api/v1/CCOrdreDeServicePlants?maxSize=1', 5000),
        fetchDrrce('/api/v1/CBonReceptionPlants?maxSize=1', 5000),
        fetchDrrce('/api/v1/CBonSortie?maxSize=1', 5000),
        fetchDrrce('/api/v1/CBonEnlevement?maxSize=1', 5000),
      ]);

      if (pRes.data?.total !== undefined) counts.programmes = pRes.data.total;
      if (osRes.data?.total !== undefined) counts.ordresDeService = osRes.data.total;
      if (brRes.data?.total !== undefined) counts.bonsReception = brRes.data.total;
      if (bsRes.data?.total !== undefined) counts.bonsSortie = bsRes.data.total;
      if (beRes.data?.total !== undefined) counts.bonsEnlevement = beRes.data.total;
    }

    const status: DrrceApiStatus = {
      connected,
      user: connected
        ? {
            name: userResult.data.user.name || 'Halim Ouahaddou',
            userName: userResult.data.user.userName || 'halim',
            email: userResult.data.user.emailAddress || 'halimouhaddou3@gmail.com',
            title: userResult.data.user.title || 'Cadre ANEF / Administrateur DRRCE',
            anefType: userResult.data.user.cAnefType || 'ANEF',
          }
        : null,
      serverUrl: `http://${DRRCE_HOST}`,
      latencyMs: userResult.latencyMs,
      lastSyncTime: new Date().toISOString(),
      entityCounts: counts,
      liveSyncAvailable: connected,
      message: connected
        ? `Serveur DRRCE connecté (Réceptions actives: ${counts.bonsReception}, Bons Sortie: ${counts.bonsSortie}, Bons Enlèvement: ${counts.bonsEnlevement})`
        : 'Impossible de joindre le serveur DRRCE',
    };

    res.json(status);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Endpoint for Detailed Physical Reception Audit strictly aligned by Campagne
app.get('/api/drrce/reception-audit', async (_req: Request, res: Response) => {
  const audit = await buildReceptionAudit();

  const summaryByDranefAndCampaign: Record<string, {
    dranef: string;
    annee: string;
    totalLivreePhysique: number;
    totalPrevue: number;
    valideLivree: number;
    enInstancePrevue: number;
    nbLignes: number;
    pepinieres: string[];
    bonsCodes: string[];
  }> = {};

  audit.forEach((item) => {
    const key = `${item.annee}-${item.dranef}`;
    if (!summaryByDranefAndCampaign[key]) {
      summaryByDranefAndCampaign[key] = {
        dranef: item.dranef,
        annee: item.annee,
        totalLivreePhysique: 0,
        totalPrevue: 0,
        valideLivree: 0,
        enInstancePrevue: 0,
        nbLignes: 0,
        pepinieres: [],
        bonsCodes: [],
      };
    }
    summaryByDranefAndCampaign[key].totalLivreePhysique += item.qteLivreePhysique;
    summaryByDranefAndCampaign[key].totalPrevue += item.qtePrevue;
    if (item.etatBon === 'validé') {
      summaryByDranefAndCampaign[key].valideLivree += item.qteLivreePhysique;
    } else {
      summaryByDranefAndCampaign[key].enInstancePrevue += item.qtePrevue;
    }
    summaryByDranefAndCampaign[key].nbLignes++;
    if (!summaryByDranefAndCampaign[key].pepinieres.includes(item.pepiniere)) {
      summaryByDranefAndCampaign[key].pepinieres.push(item.pepiniere);
    }
    if (!summaryByDranefAndCampaign[key].bonsCodes.includes(item.bonCode)) {
      summaryByDranefAndCampaign[key].bonsCodes.push(item.bonCode);
    }
  });

  res.json({
    totalLines: audit.length,
    auditList: audit,
    summaryByDranef: Object.values(summaryByDranefAndCampaign),
    totalPhysiqueValidee: audit.filter((a) => a.etatBon === 'validé').reduce((s, a) => s + a.qteLivreePhysique, 0),
    totalPrevueMarches: audit.reduce((s, a) => s + a.qtePrevue, 0),
  });
});

// Endpoint for Detailed Distribution & Enlèvement Audit
app.get('/api/drrce/distribution-audit', async (_req: Request, res: Response) => {
  const audit = await buildDistributionAudit();

  const summaryByDranefAndCampaign: Record<string, {
    dranef: string;
    annee: string;
    totalRegulier: number;
    totalSubvention: number;
    totalDistribue: number;
    nbLignes: number;
    bonsSortieCodes: string[];
    bonsEnlevementCodes: string[];
  }> = {};

  audit.forEach((item) => {
    const key = `${item.annee}-${item.dranef}`;
    if (!summaryByDranefAndCampaign[key]) {
      summaryByDranefAndCampaign[key] = {
        dranef: item.dranef,
        annee: item.annee,
        totalRegulier: 0,
        totalSubvention: 0,
        totalDistribue: 0,
        nbLignes: 0,
        bonsSortieCodes: [],
        bonsEnlevementCodes: [],
      };
    }
    const qte = item.qteSortie || item.qteRecue || 0;
    if (item.typeProgramme === 'Subvention') {
      summaryByDranefAndCampaign[key].totalSubvention += qte;
    } else {
      summaryByDranefAndCampaign[key].totalRegulier += qte;
    }
    summaryByDranefAndCampaign[key].totalDistribue += qte;
    summaryByDranefAndCampaign[key].nbLignes++;
    if (!summaryByDranefAndCampaign[key].bonsSortieCodes.includes(item.bonSortieCode)) {
      summaryByDranefAndCampaign[key].bonsSortieCodes.push(item.bonSortieCode);
    }
    if (!summaryByDranefAndCampaign[key].bonsEnlevementCodes.includes(item.bonEnlevementCode)) {
      summaryByDranefAndCampaign[key].bonsEnlevementCodes.push(item.bonEnlevementCode);
    }
  });

  res.json({
    totalLines: audit.length,
    auditList: audit,
    summaryByDranef: Object.values(summaryByDranefAndCampaign),
    totalRegulier: audit.filter((a) => a.typeProgramme === 'Régulier').reduce((s, a) => s + (a.qteSortie || a.qteRecue || 0), 0),
    totalSubvention: audit.filter((a) => a.typeProgramme === 'Subvention').reduce((s, a) => s + (a.qteSortie || a.qteRecue || 0), 0),
  });
});

let cachedPerequationsData: any = null;
let lastPereqFetchedAt = 0;
let inFlightPereqPromise: Promise<any> | null = null;
const PEREQUATION_CACHE_TTL_MS = 30_000;

function normalizeDranefKey(name: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\s-]+/g, '')
    .replace(/^l(?=oriental)/, '')
    .replace(/^eddakhla/, 'dakhla');
}

function loadCachedPerequations() {
  if (cachedPerequationsData) return cachedPerequationsData;
  // 1. Try writable /tmp
  if (fs.existsSync(WRITABLE_PEREQUATIONS_FILE)) {
    try {
      const raw = fs.readFileSync(WRITABLE_PEREQUATIONS_FILE, 'utf-8');
      cachedPerequationsData = JSON.parse(raw);
      if (cachedPerequationsData && Array.isArray(cachedPerequationsData.lines) && cachedPerequationsData.lines.length > 0) {
        return cachedPerequationsData;
      }
    } catch (err) {
      console.error('Error reading writable perequations cache file:', err);
    }
  }
  // 2. Try bundled repository file
  if (fs.existsSync(BUNDLED_PEREQUATIONS_FILE)) {
    try {
      const raw = fs.readFileSync(BUNDLED_PEREQUATIONS_FILE, 'utf-8');
      cachedPerequationsData = JSON.parse(raw);
      try {
        if (!fs.existsSync(WRITABLE_DATA_DIR)) fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
        fs.writeFileSync(WRITABLE_PEREQUATIONS_FILE, JSON.stringify(cachedPerequationsData, null, 2));
      } catch (e) {}
      return cachedPerequationsData;
    } catch (err) {
      console.error('Error reading bundled perequations file:', err);
    }
  }
  return null;
}

async function fetchAllDrrce(basePath: string, timeoutMs = 12000): Promise<any[]> {
  const sep = basePath.includes('?') ? '&' : '?';
  const first = await fetchDrrce(`${basePath}${sep}maxSize=1000&offset=0`, timeoutMs);
  if (first.status !== 200 || !Array.isArray(first.data?.list)) {
    throw new Error(`DRRCE error ${first.status} on ${basePath}`);
  }
  const items: any[] = [...first.data.list];
  const rawTotal = first.data.total;
  const hasExplicitTotal = rawTotal !== undefined && rawTotal !== null && Number(rawTotal) > 0;
  const total = hasExplicitTotal ? Number(rawTotal) : items.length;

  if (hasExplicitTotal && total > items.length) {
    const offsets: number[] = [];
    for (let off = 1000; off < total && off < 25000; off += 1000) {
      offsets.push(off);
    }
    const pages = await Promise.all(
      offsets.map((off) => fetchDrrce(`${basePath}${sep}maxSize=1000&offset=${off}`, timeoutMs))
    );
    pages.forEach((p) => {
      if (p.status === 200 && Array.isArray(p.data?.list)) {
        items.push(...p.data.list);
      }
    });
  } else if (!hasExplicitTotal && first.data.list.length === 1000) {
    // EspoCRM sometimes returns total = -1 / -2 on large collections: keep paging sequentially until < 1000 rows
    for (let off = 1000; off < 25000; off += 1000) {
      const nextPage = await fetchDrrce(`${basePath}${sep}maxSize=1000&offset=${off}`, timeoutMs);
      if (nextPage.status !== 200 || !Array.isArray(nextPage.data?.list) || nextPage.data.list.length === 0) {
        break;
      }
      items.push(...nextPage.data.list);
      if (nextPage.data.list.length < 1000) break;
    }
  }
  return items;
}

function isCancelledRegarniByDpOrDr(etat?: string | null): boolean {
  if (!etat) return false;
  const norm = etat
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  return norm.includes('annul') && (norm.includes('le dp') || norm.includes('le dr'));
}

function normalizePepiniereKey(name: string): string {
  const cleaned = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\bpepinieres?\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (cleaned === 'tetouan') return 'torreta';
  if (cleaned === 'chetba') return 'chatba';
  if (cleaned === 'talilite') return 'tallilte';
  if (cleaned === 'palmeraie') return 'palemeraie';
  if (cleaned === 'telouat') return 'telouate';
  return cleaned;
}

function isValidMoroccoLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 20.0 &&
    lat <= 36.5 &&
    lng >= -18.0 &&
    lng <= -0.5
  );
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function parseRingPoints(ringStr: string): [number, number][] {
  const pts: [number, number][] = [];
  const pairs = ringStr.split(',');
  for (const pair of pairs) {
    const parts = pair.trim().split(/\s+/);
    if (parts.length >= 2) {
      const x = parseFloat(parts[0]);
      const y = parseFloat(parts[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pts.push([x, y]);
      }
    }
  }
  return pts;
}

function ringAreaAndCentroid(pts: [number, number][]): { area: number; cx: number; cy: number } {
  if (pts.length === 0) return { area: 0, cx: 0, cy: 0 };
  let signedArea = 0;
  let cxSum = 0;
  let cySum = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % n];
    const cross = x0 * y1 - x1 * y0;
    signedArea += cross;
    cxSum += (x0 + x1) * cross;
    cySum += (y0 + y1) * cross;
  }
  signedArea *= 0.5;
  if (Math.abs(signedArea) < 1e-10) {
    const avgX = pts.reduce((s, p) => s + p[0], 0) / n;
    const avgY = pts.reduce((s, p) => s + p[1], 0) / n;
    return { area: 0, cx: avgX, cy: avgY };
  }
  return {
    area: Math.abs(signedArea),
    cx: cxSum / (6 * signedArea),
    cy: cySum / (6 * signedArea),
  };
}

function splitTopLevelParens(content: string): string[] {
  const groups: string[] = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (ch === '(') {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth === 0 && start >= 0) {
        groups.push(content.slice(start, i));
        start = -1;
      }
    }
  }
  return groups;
}

function polygonCentroid(polyContent: string): { area: number; cx: number; cy: number } | null {
  const ringsRaw = splitTopLevelParens(polyContent);
  const rings = ringsRaw.length > 0 ? ringsRaw : [polyContent];
  const extPts = parseRingPoints(rings[0]);
  if (extPts.length === 0) return null;
  const ext = ringAreaAndCentroid(extPts);

  let netArea = ext.area;
  let weightedX = ext.cx * ext.area;
  let weightedY = ext.cy * ext.area;

  for (let i = 1; i < rings.length; i++) {
    const holePts = parseRingPoints(rings[i]);
    if (holePts.length > 0) {
      const hole = ringAreaAndCentroid(holePts);
      netArea -= hole.area;
      weightedX -= hole.cx * hole.area;
      weightedY -= hole.cy * hole.area;
    }
  }

  if (netArea <= 1e-10) {
    const avgX = extPts.reduce((s, p) => s + p[0], 0) / extPts.length;
    const avgY = extPts.reduce((s, p) => s + p[1], 0) / extPts.length;
    return { area: 1, cx: avgX, cy: avgY };
  }
  return { area: netArea, cx: weightedX / netArea, cy: weightedY / netArea };
}

function computeWktCentroid(wkt?: string | null): { cx: number; cy: number } | null {
  if (!wkt || typeof wkt !== 'string') return null;
  const upper = wkt.trim().toUpperCase();
  const firstParen = wkt.indexOf('(');
  const lastParen = wkt.lastIndexOf(')');
  if (firstParen < 0 || lastParen <= firstParen) return null;

  const inner = wkt.slice(firstParen + 1, lastParen).trim();

  if (upper.startsWith('MULTIPOLYGON')) {
    const polys = splitTopLevelParens(inner);
    let totalArea = 0;
    let sumX = 0;
    let sumY = 0;
    const fallbackPts: { cx: number; cy: number }[] = [];
    for (const p of polys) {
      const res = polygonCentroid(p);
      if (res) {
        totalArea += res.area;
        sumX += res.cx * res.area;
        sumY += res.cy * res.area;
        fallbackPts.push({ cx: res.cx, cy: res.cy });
      }
    }
    if (totalArea > 0) return { cx: sumX / totalArea, cy: sumY / totalArea };
    if (fallbackPts.length > 0) {
      return {
        cx: fallbackPts.reduce((s, p) => s + p.cx, 0) / fallbackPts.length,
        cy: fallbackPts.reduce((s, p) => s + p.cy, 0) / fallbackPts.length,
      };
    }
    return null;
  }

  if (upper.startsWith('POLYGON')) {
    const res = polygonCentroid(inner);
    return res ? { cx: res.cx, cy: res.cy } : null;
  }

  // Fallback for POINT / LINESTRING / MULTIPOINT
  const cleaned = inner.replace(/[()]/g, ' ');
  const pts = parseRingPoints(cleaned);
  if (pts.length === 0) return null;
  return {
    cx: pts.reduce((s, p) => s + p[0], 0) / pts.length,
    cy: pts.reduce((s, p) => s + p[1], 0) / pts.length,
  };
}

function projectCoordsToWgs84(
  x: number,
  y: number,
  epsgHint?: string | null,
  dranef?: string
): { lat: number; lng: number; epsgUsed: string } | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

  // Already WGS84 geographic degrees?
  if (isValidMoroccoLatLng(y, x)) {
    return { lat: Math.round(y * 1e6) / 1e6, lng: Math.round(x * 1e6) / 1e6, epsgUsed: '4326' };
  }
  if (isValidMoroccoLatLng(x, y)) {
    return { lat: Math.round(x * 1e6) / 1e6, lng: Math.round(y * 1e6) / 1e6, epsgUsed: '4326' };
  }

  // Web Mercator (EPSG:3857): X roughly -2M..0, Y roughly 2.2M..4.5M
  if (x < 0 && y > 2000000) {
    try {
      const [lng, lat] = proj4('EPSG:3857', 'EPSG:4326', [x, y]);
      if (isValidMoroccoLatLng(lat, lng)) {
        return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, epsgUsed: '3857' };
      }
    } catch {}
  }

  const hintClean = (epsgHint || '').replace(/[^0-9]/g, '');
  const dKey = normalizeDranefKey(dranef || '');
  const defaultOrder = dKey.includes('dakhla')
    ? ['26195', '26194', '26193', '26192', '26191']
    : dKey.includes('laayoune') ||
      dKey.includes('souss') ||
      dKey.includes('guelmim') ||
      dKey.includes('draa') ||
      dKey.includes('marrakech')
    ? ['26192', '26191', '26194', '26193', '26195']
    : ['26191', '26192', '26194', '26193', '26195'];

  const candidates = hintClean && ['26191', '26192', '26193', '26194', '26195'].includes(hintClean)
    ? [hintClean, ...defaultOrder.filter((c) => c !== hintClean)]
    : defaultOrder;

  for (const code of candidates) {
    try {
      const [lng, lat] = proj4(`EPSG:${code}`, 'EPSG:4326', [x, y]);
      if (isValidMoroccoLatLng(lat, lng)) {
        return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, epsgUsed: code };
      }
    } catch {}
  }

  return null;
}

async function buildPerequationsFromDrrce(): Promise<any> {
  if (inFlightPereqPromise) return inFlightPereqPromise;

  inFlightPereqPromise = (async () => {
    try {
      const [
        rawDossiers,
        rawLines,
        bsLinesList,
        beLinesList,
        entLbpList,
        allRegList,
        cancelledReganiList,
        cancelledBprList,
        rawPepinieres,
        rawFichesAction,
        rawReganisGeo,
        rawBprGeo,
      ] = await Promise.all([
        fetchAllDrrce('/api/v1/CPerequationFinale', 10000),
        fetchAllDrrce('/api/v1/CPerequationFinaleLigne', 15000),
        fetchAllDrrce('/api/v1/CBonSortieLigne', 10000).catch(() => [] as any[]),
        fetchAllDrrce('/api/v1/CLigneEnlevement', 10000).catch(() => [] as any[]),
        fetchAllDrrce('/api/v1/LigneBesoinPlants?where[0][type]=contains&where[0][attribute]=fournisseurDePlants&where[0][value]=entreprise', 10000),
        fetchAllDrrce('/api/v1/LignePlantRegarnis', 10000),
        fetchAllDrrce('/api/v1/Regani?where[0][type]=contains&where[0][attribute]=etat&where[0][value]=Annul', 10000).catch(() => [] as any[]),
        fetchAllDrrce('/api/v1/BesoinPlantRegarni?where[0][type]=contains&where[0][attribute]=etat&where[0][value]=Annul', 10000).catch(() => [] as any[]),
        fetchAllDrrce('/api/v1/Pepiniere', 10000).catch(() => [] as any[]),
        fetchAllDrrce('/api/v1/FicheAction?select=id,codeAction,dRANEF,ePSG,ePSGCODE', 12000).catch(() => [] as any[]),
        fetchAllDrrce('/api/v1/Regani?select=id,code,dRANEF,ePSG,ePSGCODE,ficheActionId', 10000).catch(() => [] as any[]),
        fetchAllDrrce('/api/v1/BesoinPlantRegarni?select=id,code,ficheActionId', 10000).catch(() => [] as any[]),
      ]);

      if (!Array.isArray(rawDossiers) || rawDossiers.length === 0) {
        return loadCachedPerequations();
      }

    // Build Paramètres EspoCRM Pepiniere geolocation catalog
    const pepGeoList: Array<{
      id: string;
      name: string;
      dranef: string;
      dpanef?: string;
      type?: string;
      lat: number | null;
      lng: number | null;
    }> = [];
    const pepById = new Map<string, typeof pepGeoList[number]>();
    const pepByKey = new Map<string, Array<typeof pepGeoList[number]>>();

    (rawPepinieres || []).forEach((p: any) => {
      if (p.deleted) return;
      if ((p.name || '').toLowerCase().includes('entreprise')) return;

      let lat: number | null = null;
      let lng: number | null = null;
      const rawLat = p.latitude !== null && p.latitude !== undefined && p.latitude !== '' ? Number(p.latitude) : NaN;
      const rawLng = p.longitude !== null && p.longitude !== undefined && p.longitude !== '' ? Number(p.longitude) : NaN;

      if (Number.isFinite(rawLat) && Number.isFinite(rawLng)) {
        if (isValidMoroccoLatLng(rawLat, rawLng)) {
          lat = Math.round(rawLat * 1e6) / 1e6;
          lng = Math.round(rawLng * 1e6) / 1e6;
        } else if (Math.abs(rawLat) > 50000 && Math.abs(rawLng) > 50000) {
          // Handle projected Merchich coordinates (e.g. Bouskoura stored as 292531, 322304)
          const proj = projectCoordsToWgs84(rawLat, rawLng, '26191', p.dRANEF);
          if (proj) {
            lat = proj.lat;
            lng = proj.lng;
          }
        }
      }

      const item = {
        id: p.id,
        name: p.name || '-',
        dranef: p.dRANEF || '-',
        dpanef: p.dPANEF || '-',
        type: p.type || '-',
        lat,
        lng,
      };
      pepGeoList.push(item);
      pepById.set(item.id, item);

      const nKey = normalizePepiniereKey(item.name);
      if (nKey) {
        if (!pepByKey.has(nKey)) pepByKey.set(nKey, []);
        pepByKey.get(nKey)!.push(item);
      }
    });

    const pepGeoWithCoords = pepGeoList.filter((p) => p.lat !== null && p.lng !== null);

    // Map FicheAction / Regani / BesoinPlantRegarni -> EPSG code
    const faEpsgMap = new Map<string, string>();
    (rawFichesAction || []).forEach((fa: any) => {
      const code = String(fa.ePSGCODE || fa.ePSG || '').replace(/[^0-9]/g, '');
      if (code) faEpsgMap.set(fa.id, code);
    });

    const reganiEpsgMap = new Map<string, string>();
    (rawReganisGeo || []).forEach((r: any) => {
      const code = String(r.ePSGCODE || r.ePSG || '').replace(/[^0-9]/g, '') || (r.ficheActionId ? faEpsgMap.get(r.ficheActionId) || '' : '');
      if (code) reganiEpsgMap.set(r.id, code);
    });

    const bprEpsgMap = new Map<string, string>();
    (rawBprGeo || []).forEach((b: any) => {
      const code = b.ficheActionId ? faEpsgMap.get(b.ficheActionId) || '' : '';
      if (code) bprEpsgMap.set(b.id, code);
    });

    function resolveEpsgForLine(l: any): string | null {
      const entName = (l.ficheEntityName || '').toLowerCase();
      const entId = l.ficheEntityId;
      if (entId) {
        if (entName === 'ficheaction' && faEpsgMap.has(entId)) return faEpsgMap.get(entId)!;
        if (entName === 'besoinplantregarni' && bprEpsgMap.has(entId)) return bprEpsgMap.get(entId)!;
        if (entName === 'regani' && reganiEpsgMap.has(entId)) return reganiEpsgMap.get(entId)!;
        if (faEpsgMap.has(entId)) return faEpsgMap.get(entId)!;
        if (bprEpsgMap.has(entId)) return bprEpsgMap.get(entId)!;
        if (reganiEpsgMap.has(entId)) return reganiEpsgMap.get(entId)!;
      }
      return null;
    }

    function resolvePepiniereForLine(l: any, dranef: string): typeof pepGeoList[number] | null {
      const idCandidates = [l.pepiniereEnlevementId, l.pepiniereProposeeId].filter(Boolean);
      for (const id of idCandidates) {
        const hit = pepById.get(id);
        if (hit && hit.lat !== null && hit.lng !== null) return hit;
      }

      const nameCandidates = [
        l.pepiniereEnlevementName,
        l.pepiniereProposeeName,
        l.pepinierePrevue,
      ].filter((v) => v && v !== '-');

      const dKey = normalizeDranefKey(dranef);

      for (const rawName of nameCandidates) {
        const nKey = normalizePepiniereKey(rawName);
        if (!nKey) continue;
        let candidates = pepByKey.get(nKey) || [];
        if (candidates.length === 0) {
          for (const [k, list] of pepByKey.entries()) {
            if (k.includes(nKey) || nKey.includes(k)) {
              candidates = [...candidates, ...list];
            }
          }
        }
        const withCoords = candidates.filter((c) => c.lat !== null && c.lng !== null);
        if (withCoords.length === 0) continue;

        // Disambiguate same-name nurseries (e.g. AGHBAL duplicate pointing to Oujda coords 34.667, -1.902)
        const sameDranef = withCoords.filter((c) => {
          const cKey = normalizeDranefKey(c.dranef);
          return cKey === dKey || (cKey && dKey && (cKey.includes(dKey.slice(0, 6)) || dKey.includes(cKey.slice(0, 6))));
        });
        const pool = sameDranef.length > 0 ? sameDranef : withCoords;
        if (pool.length === 1) return pool[0];

        // If duplicate in BMK (Aghbal copy has Oujda lng > -2.5), prefer true western coordinate
        if (dKey.includes('beni') || dKey.includes('khenifra')) {
          const trueLocal = pool.find((c) => c.lng !== null && c.lng < -3.0);
          if (trueLocal) return trueLocal;
        }
        return pool[0];
      }
      return null;
    }

    const dossierMap: Record<string, any> = {};
    rawDossiers.forEach((d: any) => {
      if (d.deleted) return;
      const camp = d.programmeName ? d.programmeName.replace('CP-', '').trim() : '2026';
      dossierMap[d.id] = {
        id: d.id,
        code: d.code || 'PF-AUTO',
        campagne: camp,
        programmeName: d.programmeName || 'CP-' + camp,
        dranef: d.dRANEFName || 'Autre',
        etat: d.etat || 'draft',
        autoriserComblementManques: !!d.autoriserComblementManques,
        createdByName: d.createdByName || 'Cadre DRRCE',
        createdAt: d.createdAt,
        lignesCount: 0,
        totalBesoin: 0,
        totalAlloue: 0,
        totalManquant: 0,
        tauxCouverture: 0,
      };
    });

    // Cancelled parent Regarnis fiches ("Annulée par le DP" or "Annulée par le DR")
    const cancelledParentReganiIds = new Set<string>();
    (cancelledReganiList || []).forEach((r: any) => {
      if (!r.deleted && isCancelledRegarniByDpOrDr(r.etat)) {
        cancelledParentReganiIds.add(r.id);
      }
    });
    const cancelledParentBprIds = new Set<string>();
    (cancelledBprList || []).forEach((b: any) => {
      if (!b.deleted && isCancelledRegarniByDpOrDr(b.etat)) {
        cancelledParentBprIds.add(b.id);
      }
    });

    // Exact source IDs (both Fiches de Plantations LigneBesoinPlants AND Fiches de Regarnis LignePlantRegarnis)
    // where fournisseurDePlants is "à la charge de l'entreprise" / "entreprise"
    // PLUS Regarnis lines whose fiche state is "Annulée par le DP" or "Annulée par le DR"
    const entrepriseNeedIds = new Set<string>();
    const cancelledRegarnisIds = new Set<string>();
    entLbpList.forEach((l: any) => entrepriseNeedIds.add(l.id));
    allRegList.forEach((r: any) => {
      if ((r.fournisseurDePlants || '').toLowerCase().includes('entreprise')) {
        entrepriseNeedIds.add(r.id);
      }
      if (
        isCancelledRegarniByDpOrDr(r.etat) ||
        (r.reganiId && cancelledParentReganiIds.has(r.reganiId)) ||
        (r.besoinPlantRegarniId && cancelledParentBprIds.has(r.besoinPlantRegarniId))
      ) {
        cancelledRegarnisIds.add(r.id);
      }
    });

    // Deduplicate by line ID
    const uniqueMap = new Map<string, any>();
    rawLines.forEach((l: any) => {
      if (!l.deleted) uniqueMap.set(l.id, l);
    });
    const uniqueRawLines = Array.from(uniqueMap.values());

    // CRITICAL: Filter out orphaned lines whose parent CPerequationFinale dossier was deleted in EspoCRM,
    // strictly exclude any line whose source ligneBesoinsPlantId is marked "à la charge de l'entreprise",
    // AND strictly exclude Regarnis lines whose fiche state is "Annulée par le DP" or "Annulée par le DR"
    const activeRawLines = uniqueRawLines.filter((l: any) => {
      if (!dossierMap[l.cPerequationFinaleId]) return false;
      if (l.ligneBesoinsPlantId && entrepriseNeedIds.has(l.ligneBesoinsPlantId)) return false;
      if (l.ligneBesoinsPlantId && cancelledRegarnisIds.has(l.ligneBesoinsPlantId)) return false;
      return true;
    });

    // Deduplicate exact duplicate copies pointing to the same ligneBesoinsPlantId within a campaign
    const dedupMap = new Map<string, any>();
    activeRawLines.forEach((l: any) => {
      const parent = dossierMap[l.cPerequationFinaleId];
      const camp = parent ? parent.campagne : '2026';
      const key = `${l.dRANEFName}|${l.nomPerimetre}|${l.essenceName}|${l.type}|${l.numMarche || l.cMarcheName}|${l.codeAction}|${camp}|${l.ligneBesoinsPlantId || l.id}`.toLowerCase();
      if (!dedupMap.has(key)) {
        dedupMap.set(key, l);
      }
    });
    const cleanRawLines = Array.from(dedupMap.values());

    // Map exact BE removal orders (CLigneEnlevement.qteAenlever) and real BS exits
    // (CBonSortieLigne.qteSortie -> cLigneEnlevementId -> CLigneEnlevement.cPerequationFinaleLigneId)
    // strictly by CPerequationFinaleLigne.id to prevent empty lookups or double counting across shared stock lots.
    const belById = new Map<string, any>();
    const aEnleverByPflId: Record<string, number> = {};
    (beLinesList || []).forEach((bl: any) => {
      if (!bl || bl.deleted) return;
      if (bl.id) belById.set(String(bl.id), bl);
      if (bl.cPerequationFinaleLigneId) {
        const pflId = String(bl.cPerequationFinaleLigneId);
        const q = Number(bl.qteAenlever) || Number(bl.quantite) || 0;
        if (q > 0) {
          aEnleverByPflId[pflId] = (aEnleverByPflId[pflId] || 0) + q;
        }
      }
    });

    const enleveeByPflId: Record<string, number> = {};
    (bsLinesList || []).forEach((sl: any) => {
      if (!sl || sl.deleted) return;
      const q = Number(sl.qteSortie) || Number(sl.qteRecue) || 0;
      if (q <= 0) return;
      const bel = sl.cLigneEnlevementId ? belById.get(String(sl.cLigneEnlevementId)) : null;
      if (bel && bel.cPerequationFinaleLigneId) {
        const pflId = String(bel.cPerequationFinaleLigneId);
        enleveeByPflId[pflId] = (enleveeByPflId[pflId] || 0) + q;
      }
    });

    const lines = cleanRawLines.map((l: any) => {
      const parent = dossierMap[l.cPerequationFinaleId];
      // Respect exact user instruction: for Regarni 2ème campagne, take the mortality percentage
      // recorded in the DRANEF's péréquation dossier (e.g. 15,435 plants) and NOT the full initial plantation need
      const besoin = Number(l.qteBesoinInitial) || Number(l.qteBesoinReel) || 0;
      const qAll = Number(l.qteAllouee) || 0;
      const qManq = l.qteManquanteApresPerequation !== undefined && l.qteManquanteApresPerequation !== null
        ? Number(l.qteManquanteApresPerequation)
        : Math.max(0, besoin - qAll);
      const qRecup = Number(l.qteRecuperee) || 0;
      const stockId = l.identifiantStock || l.cStockEssenceName || '';
      const qAenlever = aEnleverByPflId[String(l.id)] || 0;
      const qEnlevee = enleveeByPflId[String(l.id)] || (Number(l.qteEnlevee) || 0);
      const taux = besoin > 0 ? (qAll / besoin) * 100 : 0;
      let st = l.etat;
      if (!st || st === 'draft') {
        st = qAll >= besoin && besoin > 0 ? 'Satisfait' : qAll > 0 ? 'Partiellement satisfait' : 'Insatisfait';
      }

      if (parent) {
        parent.lignesCount++;
        parent.totalBesoin += besoin;
        parent.totalAlloue += qAll;
        parent.totalManquant += qManq;
      }

      const pepApprov = l.pepiniereEnlevementName || l.pepiniereProposeeName || l.pepinierePrevue || '-';
      const dranefName = l.dRANEFName || (parent ? parent.dranef : 'Non spécifiée');

      // Compute Polygon Centroid -> WGS84 & Haversine distance to Paramètres Pepiniere
      const epsgHint = resolveEpsgForLine(l);
      const rawCentroid = computeWktCentroid(l.wkt);
      const wgsCentroid = rawCentroid
        ? projectCoordsToWgs84(rawCentroid.cx, rawCentroid.cy, epsgHint, dranefName)
        : null;

      const centroidLat = wgsCentroid ? wgsCentroid.lat : null;
      const centroidLng = wgsCentroid ? wgsCentroid.lng : null;
      const epsgCode = wgsCentroid ? wgsCentroid.epsgUsed : epsgHint;

      const matchedPep = resolvePepiniereForLine(l, dranefName);
      const pepiniereLat = matchedPep ? matchedPep.lat : null;
      const pepiniereLng = matchedPep ? matchedPep.lng : null;
      const pepiniereMatchedName = matchedPep ? matchedPep.name : null;

      const distanceKm =
        centroidLat !== null && centroidLng !== null && pepiniereLat !== null && pepiniereLng !== null
          ? haversineKm(centroidLat, centroidLng, pepiniereLat, pepiniereLng)
          : null;

      let nearestPepiniere: string | null = null;
      let nearestPepiniereDranef: string | null = null;
      let nearestDistanceKm: number | null = null;

      if (centroidLat !== null && centroidLng !== null) {
        const lineDKey = normalizeDranefKey(dranefName);
        let bestSameDranef = false;
        let bestIsMatched = false;

        for (const pGeo of pepGeoWithCoords) {
          if (pGeo.lat === null || pGeo.lng === null) continue;
          const d = haversineKm(centroidLat, centroidLng, pGeo.lat, pGeo.lng);
          const pDKey = normalizeDranefKey(pGeo.dranef);
          const sameDranef =
            !!pDKey &&
            !!lineDKey &&
            (pDKey === lineDKey || pDKey.includes(lineDKey.slice(0, 6)) || lineDKey.includes(pDKey.slice(0, 6)));
          const isMatched = !!matchedPep && pGeo.id === matchedPep.id;

          const isBetter =
            nearestDistanceKm === null ||
            d < nearestDistanceKm - 0.1 ||
            (Math.abs(d - nearestDistanceKm) <= 0.1 &&
              ((isMatched && !bestIsMatched) || (sameDranef && !bestSameDranef && !bestIsMatched)));

          if (isBetter) {
            nearestDistanceKm = d;
            nearestPepiniere = pGeo.name;
            nearestPepiniereDranef = pGeo.dranef;
            bestSameDranef = sameDranef;
            bestIsMatched = isMatched;
          }
        }
      }

      return {
        id: l.id,
        dossierId: l.cPerequationFinaleId || '',
        dossierCode: parent ? parent.code : 'PF-DRRCE',
        campagne: parent ? parent.campagne : (l.programmeName ? l.programmeName.replace('CP-', '').trim() : '2026'),

        // 19 exact columns from template:
        dranef: dranefName,
        dpanef: l.dPANEFName || '-',
        numMarche: l.numMarche || l.cMarcheName || '-',
        etatMarche: l.etatMarche || '-',
        nomPerimetre: l.nomPerimetre || 'Périmètre sans nom',
        codeAction: l.codeAction || '-',
        supConcernee: Number(l.supConcernee) || 0,
        etatAvancement: l.etatAvancement || '-',
        essence: l.essenceName || 'Essence forestière',
        type: l.type || 'Nouvelle Plantation',
        pepinierePrevue: l.pepinierePrevue || '-',
        pepiniereEnlevement: pepApprov,
        pepiniereApprovisionnement: pepApprov,
        fournisseur: 'ANEF',
        identifiantStock: stockId || '-',
        besoinInitial: besoin,
        qteAllouee: qAll,
        qteAenlever: qAenlever,
        qteEnlevee: qEnlevee,
        qteRecuperee: qRecup,
        qteManquante: qManq,
        etat: st,

        // Compat aliases
        typeTravaux: l.type || 'Nouvelle Plantation',
        pepiniereProposee: l.pepiniereProposeeName || '-',
        qteBesoinInitial: besoin,
        qteBesoinReel: besoin,
        tauxSatisfaction: Math.round(taux * 10) / 10,
        wkt: l.wkt || '',
        motif: l.motif || '',
        order: Number(l.order) || 0,

        // Geospatial Centroid & Nursery Distance
        centroidLat,
        centroidLng,
        epsgCode,
        pepiniereLat,
        pepiniereLng,
        pepiniereMatchedName,
        distanceKm,
        nearestPepiniere,
        nearestPepiniereDranef,
        nearestDistanceKm,
      };
    });

    Object.values(dossierMap).forEach((d) => {
      d.tauxCouverture = d.totalBesoin > 0 ? Math.round((d.totalAlloue / d.totalBesoin) * 1000) / 10 : 0;
    });

    let totalBesoins = 0;
    let totalAlloue = 0;
    let totalManquant = 0;
    let totalSuperficie = 0;
    const byDranef: Record<string, any> = {};
    const byEssence: Record<string, any> = {};
    const byCampagne: Record<string, any> = {};

    const byCampagneDossiers: Record<string, Set<string>> = {};

    lines.forEach((l) => {
      totalBesoins += l.qteBesoinReel;
      totalAlloue += l.qteAllouee;
      totalManquant += l.qteManquante;
      totalSuperficie += l.supConcernee;

      // Key strictly by campaign + DRANEF so 2025 and 2026 totals are never mixed
      const dranefCampKey = `${l.campagne}|${l.dranef}`;
      if (!byDranef[dranefCampKey]) {
        byDranef[dranefCampKey] = {
          dranef: l.dranef,
          codeDossier: l.dossierCode,
          campagne: l.campagne,
          lignesCount: 0,
          besoinInitial: 0,
          besoinReel: 0,
          alloue: 0,
          manquant: 0,
          superficie: 0,
          tauxSatisfaction: 0,
          statut: 'En arbitrage',
        };
      }
      byDranef[dranefCampKey].lignesCount++;
      byDranef[dranefCampKey].besoinInitial += l.qteBesoinInitial;
      byDranef[dranefCampKey].besoinReel += l.qteBesoinReel;
      byDranef[dranefCampKey].alloue += l.qteAllouee;
      byDranef[dranefCampKey].manquant += l.qteManquante;
      byDranef[dranefCampKey].superficie += l.supConcernee;

      if (!byEssence[l.essence]) {
        byEssence[l.essence] = {
          essence: l.essence,
          lignesCount: 0,
          besoinTotal: 0,
          alloueTotal: 0,
          manquantTotal: 0,
          tauxSatisfaction: 0,
        };
      }
      byEssence[l.essence].lignesCount++;
      byEssence[l.essence].besoinTotal += l.qteBesoinReel;
      byEssence[l.essence].alloueTotal += l.qteAllouee;
      byEssence[l.essence].manquantTotal += l.qteManquante;

      if (!byCampagne[l.campagne]) {
        byCampagne[l.campagne] = {
          campagne: l.campagne,
          dossiersCount: 0,
          lignesCount: 0,
          besoinTotal: 0,
          alloueTotal: 0,
          manquantTotal: 0,
        };
        byCampagneDossiers[l.campagne] = new Set<string>();
      }
      if (l.dossierId) {
        byCampagneDossiers[l.campagne].add(l.dossierId);
        byCampagne[l.campagne].dossiersCount = byCampagneDossiers[l.campagne].size;
      }
      byCampagne[l.campagne].lignesCount++;
      byCampagne[l.campagne].besoinTotal += l.qteBesoinReel;
      byCampagne[l.campagne].alloueTotal += l.qteAllouee;
      byCampagne[l.campagne].manquantTotal += l.qteManquante;
    });

    Object.values(byDranef).forEach((d) => {
      d.tauxSatisfaction = d.besoinReel > 0 ? Math.round((d.alloue / d.besoinReel) * 1000) / 10 : 0;
      d.statut = d.tauxSatisfaction >= 100 ? 'Satisfait' : d.tauxSatisfaction > 0 ? 'Partiellement satisfait' : 'Insatisfait';
    });

    Object.values(byEssence).forEach((e) => {
      e.tauxSatisfaction = e.besoinTotal > 0 ? Math.round((e.alloueTotal / e.besoinTotal) * 1000) / 10 : 0;
    });

    const dranefStats = Object.values(byDranef).sort((a, b) => b.besoinReel - a.besoinReel);
    const essenceStats = Object.values(byEssence).sort((a, b) => b.besoinTotal - a.besoinTotal);
    const campagneStats = Object.values(byCampagne).sort((a, b) => b.campagne.localeCompare(a.campagne));

    const summary = {
      totalDossiers: Object.keys(dossierMap).length,
      totalLignes: lines.length,
      totalBesoins,
      totalAlloue,
      totalManquant,
      totalSuperficie,
      tauxSatisfactionGlobal: totalBesoins > 0 ? Math.round((totalAlloue / totalBesoins) * 1000) / 10 : 0,
      dranefStats,
      essenceStats,
      campagneStats,
    };

    const payload = {
      success: true,
      dossiers: Object.values(dossierMap),
      lines,
      pepinieresGeo: pepGeoList,
      summary,
      lastUpdated: new Date().toISOString(),
      source: 'espo_live',
    };

    cachedPerequationsData = payload;
    lastPereqFetchedAt = Date.now();
    try {
      if (!fs.existsSync(WRITABLE_DATA_DIR)) {
        fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(WRITABLE_PEREQUATIONS_FILE, JSON.stringify(payload, null, 2));
    } catch (e) {
      // Serverless fallback
    }

    return payload;
    } catch (err: any) {
      console.error('Error fetching live perequations from EspoCRM:', err);
      return loadCachedPerequations();
    } finally {
      inFlightPereqPromise = null;
    }
  })();

  return inFlightPereqPromise;
}

// GET all perequations data (always checks live EspoCRM when TTL expires or ?refresh=true, falls back to cache)
app.get('/api/drrce/perequations', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
  const cached = loadCachedPerequations();
  const isCacheFresh =
    cached &&
    lastPereqFetchedAt > 0 &&
    Date.now() - lastPereqFetchedAt < PEREQUATION_CACHE_TTL_MS;

  let data = cached;
  if (!data || forceRefresh || !isCacheFresh) {
    const liveData = await buildPerequationsFromDrrce();
    if (liveData) {
      data = liveData;
    }
  }

  if (!data) {
    res.status(503).json({ success: false, message: 'Données de péréquation indisponibles.' });
    return;
  }
  res.json(data);
});

// POST to trigger fresh sync of all perequations
app.post('/api/drrce/perequations/sync', async (_req: Request, res: Response) => {
  const fresh = await buildPerequationsFromDrrce();
  if (fresh) {
    res.json(fresh);
  } else {
    res.status(500).json({ success: false, message: 'Échec de synchronisation des péréquations.' });
  }
});

// ============================================================================
// MODULE REGARNIS DEUXIÈME CAMPAGNE (BesoinPlantRegarni + LignePlantRegarnis + FicheAction Origine)
// ============================================================================
let cachedRegarnis2Data: any = null;
let lastRegarnis2FetchedAt = 0;
let inFlightRegarnis2Promise: Promise<any> | null = null;
const REGARNIS2_CACHE_TTL_MS = 30_000;

function loadCachedRegarnis2() {
  if (cachedRegarnis2Data) return cachedRegarnis2Data;
  if (fs.existsSync(WRITABLE_REGARNIS2_FILE)) {
    try {
      const raw = fs.readFileSync(WRITABLE_REGARNIS2_FILE, 'utf-8');
      cachedRegarnis2Data = JSON.parse(raw);
      if (cachedRegarnis2Data && Array.isArray(cachedRegarnis2Data.lines)) {
        return cachedRegarnis2Data;
      }
    } catch {}
  }
  if (fs.existsSync(BUNDLED_REGARNIS2_FILE)) {
    try {
      const raw = fs.readFileSync(BUNDLED_REGARNIS2_FILE, 'utf-8');
      cachedRegarnis2Data = JSON.parse(raw);
      try {
        if (!fs.existsSync(WRITABLE_DATA_DIR)) fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
        fs.writeFileSync(WRITABLE_REGARNIS2_FILE, JSON.stringify(cachedRegarnis2Data, null, 2));
      } catch {}
      return cachedRegarnis2Data;
    } catch {}
  }
  return null;
}

async function buildRegarnis2FromDrrce(): Promise<any> {
  if (inFlightRegarnis2Promise) return inFlightRegarnis2Promise;

  inFlightRegarnis2Promise = (async () => {
    try {
      const [rawBpr, rawLpr, rawFichesAction, rawPereqDossiers, rawPereqLines] = await Promise.all([
        fetchAllDrrce('/api/v1/BesoinPlantRegarni', 12000),
        fetchAllDrrce('/api/v1/LignePlantRegarnis', 12000),
        fetchAllDrrce(
          '/api/v1/FicheAction?select=id,name,codeAction,programmeName,cP,dRANEF,dPANEF,secteur,zDF,foretName,projetName,natureJuridiqueDuTerrain,action,refContratconvention,dernierAO,superficieareboiser,etatAvancement',
          15000
        ),
        fetchAllDrrce('/api/v1/CPerequationFinale?select=id,code', 10000).catch(() => [] as any[]),
        fetchAllDrrce(
          '/api/v1/CPerequationFinaleLigne?select=id,ligneBesoinsPlantId,cPerequationFinaleId,qteAllouee,qteManquanteApresPerequation,numMarche,etat',
          12000
        ).catch(() => [] as any[]),
      ]);

      if (!Array.isArray(rawBpr) || rawBpr.length === 0) {
        return loadCachedRegarnis2();
      }

      const faMap = new Map<string, any>();
      (rawFichesAction || []).forEach((fa: any) => {
        if (!fa.deleted) faMap.set(fa.id, fa);
      });

      const bprMap = new Map<string, any>();
      (rawBpr || []).forEach((b: any) => {
        if (!b.deleted) bprMap.set(b.id, b);
      });

      const pereqDossierCodeMap = new Map<string, string>();
      (rawPereqDossiers || []).forEach((d: any) => {
        if (!d.deleted && d.id) pereqDossierCodeMap.set(d.id, d.code || 'PF-DRRCE');
      });

      const pereqByLbpId = new Map<string, any>();
      (rawPereqLines || []).forEach((pl: any) => {
        if (pl.deleted || !pl.ligneBesoinsPlantId) return;
        if (!pereqDossierCodeMap.has(pl.cPerequationFinaleId)) return;
        if (!pereqByLbpId.has(pl.ligneBesoinsPlantId)) {
          pereqByLbpId.set(pl.ligneBesoinsPlantId, pl);
        }
      });

      const lprByBpr = new Map<string, any[]>();
      (rawLpr || []).forEach((l: any) => {
        if (l.deleted || !l.besoinPlantRegarniId) return;
        if (!bprMap.has(l.besoinPlantRegarniId)) return;
        if (!lprByBpr.has(l.besoinPlantRegarniId)) lprByBpr.set(l.besoinPlantRegarniId, []);
        lprByBpr.get(l.besoinPlantRegarniId)!.push(l);
      });

      const lines: any[] = [];

      const buildEntry = (b: any, l: any | null) => {
        const fa = b.ficheActionId ? faMap.get(b.ficheActionId) : null;
        const cpOrigine = (fa?.programmeName || fa?.cP || 'Non renseigné').trim();
        const cpRegarni = (b.programmeName || l?.prrogramme || 'Non renseigné').trim();
        const campMatch = cpRegarni.match(/(\d{4})/);
        const campagneRegarni = campMatch ? campMatch[1] : cpRegarni;

        const rawFour = (l?.fournisseurDePlants || 'ANEF').trim();
        const fournisseur = rawFour.toLowerCase().includes('entreprise') ? 'Entreprise' : 'ANEF';

        const tauxReussite =
          b.tauxDeReussite !== null && b.tauxDeReussite !== undefined && b.tauxDeReussite !== ''
            ? Number(b.tauxDeReussite)
            : null;
        const tauxMortalite =
          tauxReussite !== null && Number.isFinite(tauxReussite)
            ? Math.round((100 - tauxReussite) * 10) / 10
            : null;

        const etatFiche = (b.etat || 'Draft').trim();
        const isCancelledDpDr = isCancelledRegarniByDpOrDr(etatFiche);

        const pereqLine = l ? pereqByLbpId.get(l.id) : null;
        const dossierPerequation = pereqLine
          ? pereqDossierCodeMap.get(pereqLine.cPerequationFinaleId) || ''
          : '';

        return {
          id: l ? l.id : `bpr-shell-${b.id}`,
          besoinPlantRegarniId: b.id,
          codeBR: b.code || '-',
          codeBesoin: l?.codeBesoin || '-',
          hasDetailLine: !!l,

          // Origine (FicheAction)
          ficheActionId: b.ficheActionId || '',
          codeFicheOrigine: fa?.codeAction || '-',
          cpOrigine,
          nomPerimetre: b.ficheActionName || fa?.name || l?.perimetre || 'Périmètre sans nom',
          foret: fa?.foretName || '-',
          projet: fa?.projetName || l?.projet || '-',
          natureJuridique: fa?.natureJuridiqueDuTerrain || '-',
          actionOrigine: fa?.action || l?.action || '-',
          numMarche: pereqLine?.numMarche || fa?.refContratconvention || fa?.dernierAO || '-',

          // Campagne Regarnis 2ème Campagne
          cpRegarni,
          campagneRegarni,
          refDepense: b.refDepense || '-',
          niveau: b.niveau || '-',

          // Territorialité
          dranef: b.dRANEF || fa?.dRANEF || l?.dRANEF || 'Non spécifiée',
          dpanef: b.dPANEF || fa?.dPANEF || l?.dPANEF || '-',
          secteur: b.secteur || fa?.secteur || l?.secteur || '-',
          zdf: b.zDF || fa?.zDF || l?.zDF || '-',

          // Statuts & Évaluation
          etatFiche,
          etatLigne: l?.etat || etatFiche,
          etatAvancement: b.etatAvancement || fa?.etatAvancement || l?.etape || '-',
          isCancelledDpDr,
          tauxReussite: tauxReussite !== null && Number.isFinite(tauxReussite) ? tauxReussite : null,
          tauxMortalite,
          dateEvaluationReussite: b.dateEvaluationReussite || '',

          // Essences, Surfaces & Volumes
          essence: l ? (l.essenceName || 'Essence non précisée') : 'Aucune ligne saisie',
          groupeDessence: l?.groupeDessence || '-',
          fournisseur,
          fournisseurRaw: rawFour,
          pepiniere: l?.pepiniereName || '-',
          superficieTotaleFiche: Number(b.superficie) || Number(fa?.superficieareboiser) || 0,
          supNet: Number(b.supnette) || 0,
          supConcernee: Number(l?.supConcernee) || 0,
          nombreDePlants: l ? (Number(l.nombreDePlants) || 0) : (Number(b.nombreTotalDePlants) || 0),
          nombreTotalPlantsFiche: Number(b.nombreTotalDePlants) || 0,
          nombrePlantsHR: Number(b.nombreDePlantsHR) || 0,
          categorie: l?.categorie || 'Regarni',
          plantation: l?.plantation || 'Plant',

          // Péréquation
          dansPerequation: !!pereqLine,
          dossierPerequation,
          qteAlloueePerequation: Number(pereqLine?.qteAllouee) || 0,
          qteManquantePerequation: Number(pereqLine?.qteManquanteApresPerequation) || 0,
          etatPerequation: pereqLine?.etat || '-',
        };
      };

      bprMap.forEach((b) => {
        const childLines = lprByBpr.get(b.id) || [];
        if (childLines.length > 0) {
          childLines.forEach((l) => lines.push(buildEntry(b, l)));
        } else {
          lines.push(buildEntry(b, null));
        }
      });

      // Summary calculations
      const fichesSeen = new Set<string>();
      const fichesApprouveesSet = new Set<string>();
      const fichesAnnuleesSet = new Set<string>();
      const reussiteValues: number[] = [];
      const cpOrigMap = new Map<string, { cpOrigine: string; fiches: Set<string>; lignesCount: number; plantsTotal: number; plantsAnef: number; plantsEntreprise: number }>();
      const cpRegMap = new Map<string, { cpRegarni: string; fiches: Set<string>; lignesCount: number; plantsTotal: number }>();

      let totalPlants = 0;
      let totalPlantsAnef = 0;
      let totalPlantsEntreprise = 0;
      let totalSuperficieConcernee = 0;

      lines.forEach((row) => {
        const isNewFiche = !fichesSeen.has(row.besoinPlantRegarniId);
        if (isNewFiche) {
          fichesSeen.add(row.besoinPlantRegarniId);
          if (row.etatFiche.toLowerCase().includes('approuv')) fichesApprouveesSet.add(row.besoinPlantRegarniId);
          if (row.isCancelledDpDr) fichesAnnuleesSet.add(row.besoinPlantRegarniId);
          if (row.tauxReussite !== null) reussiteValues.push(row.tauxReussite);
        }

        if (row.hasDetailLine) {
          totalPlants += row.nombreDePlants;
          if (row.fournisseur === 'Entreprise') totalPlantsEntreprise += row.nombreDePlants;
          else totalPlantsAnef += row.nombreDePlants;
          totalSuperficieConcernee += row.supConcernee;
        }

        if (!cpOrigMap.has(row.cpOrigine)) {
          cpOrigMap.set(row.cpOrigine, {
            cpOrigine: row.cpOrigine,
            fiches: new Set<string>(),
            lignesCount: 0,
            plantsTotal: 0,
            plantsAnef: 0,
            plantsEntreprise: 0,
          });
        }
        const o = cpOrigMap.get(row.cpOrigine)!;
        o.fiches.add(row.besoinPlantRegarniId);
        o.lignesCount++;
        if (row.hasDetailLine) {
          o.plantsTotal += row.nombreDePlants;
          if (row.fournisseur === 'Entreprise') o.plantsEntreprise += row.nombreDePlants;
          else o.plantsAnef += row.nombreDePlants;
        }

        if (!cpRegMap.has(row.cpRegarni)) {
          cpRegMap.set(row.cpRegarni, {
            cpRegarni: row.cpRegarni,
            fiches: new Set<string>(),
            lignesCount: 0,
            plantsTotal: 0,
          });
        }
        const r = cpRegMap.get(row.cpRegarni)!;
        r.fiches.add(row.besoinPlantRegarniId);
        r.lignesCount++;
        if (row.hasDetailLine) {
          r.plantsTotal += row.nombreDePlants;
        }
      });

      const summary = {
        totalFiches: fichesSeen.size,
        totalLignes: lines.length,
        totalPlants,
        totalPlantsAnef,
        totalPlantsEntreprise,
        totalSuperficieConcernee: Math.round(totalSuperficieConcernee * 100) / 100,
        fichesApprouvees: fichesApprouveesSet.size,
        fichesAnnuleesDpDr: fichesAnnuleesSet.size,
        tauxReussiteMoyen:
          reussiteValues.length > 0
            ? Math.round((reussiteValues.reduce((s, v) => s + v, 0) / reussiteValues.length) * 10) / 10
            : null,
        cpOrigineStats: Array.from(cpOrigMap.values())
          .map((x) => ({
            cpOrigine: x.cpOrigine,
            fichesCount: x.fiches.size,
            lignesCount: x.lignesCount,
            plantsTotal: x.plantsTotal,
            plantsAnef: x.plantsAnef,
            plantsEntreprise: x.plantsEntreprise,
          }))
          .sort((a, b) => b.cpOrigine.localeCompare(a.cpOrigine)),
        cpRegarniStats: Array.from(cpRegMap.values())
          .map((x) => ({
            cpRegarni: x.cpRegarni,
            fichesCount: x.fiches.size,
            lignesCount: x.lignesCount,
            plantsTotal: x.plantsTotal,
          }))
          .sort((a, b) => b.cpRegarni.localeCompare(a.cpRegarni)),
      };

      const payload = {
        success: true,
        lines,
        summary,
        lastUpdated: new Date().toISOString(),
        source: 'espo_live',
      };

      cachedRegarnis2Data = payload;
      lastRegarnis2FetchedAt = Date.now();
      try {
        if (!fs.existsSync(WRITABLE_DATA_DIR)) fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
        fs.writeFileSync(WRITABLE_REGARNIS2_FILE, JSON.stringify(payload, null, 2));
      } catch {}

      return payload;
    } catch (err: any) {
      console.error('Error building Regarnis 2eme campagne:', err);
      return loadCachedRegarnis2();
    } finally {
      inFlightRegarnis2Promise = null;
    }
  })();

  return inFlightRegarnis2Promise;
}

app.get('/api/drrce/regarnis-2eme-campagne', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
  const cached = loadCachedRegarnis2();
  const isCacheFresh =
    cached &&
    lastRegarnis2FetchedAt > 0 &&
    Date.now() - lastRegarnis2FetchedAt < REGARNIS2_CACHE_TTL_MS;

  let data = cached;
  if (!data || forceRefresh || !isCacheFresh) {
    const liveData = await buildRegarnis2FromDrrce();
    if (liveData) data = liveData;
  }

  if (!data) {
    res.status(503).json({ success: false, message: 'Données Regarnis 2ème Campagne indisponibles.' });
    return;
  }
  res.json(data);
});

app.post('/api/drrce/regarnis-2eme-campagne/sync', async (_req: Request, res: Response) => {
  const fresh = await buildRegarnis2FromDrrce();
  if (fresh) {
    res.json(fresh);
  } else {
    res.status(500).json({ success: false, message: 'Échec de synchronisation Regarnis 2ème Campagne.' });
  }
});

// ============================================================
// MODULE : Suivi Pièces Jointes (BE & BS) + BE Édités sans BS
// ============================================================
let cachedBeBsData: any = null;
let lastBeBsFetchedAt = 0;
let inFlightBeBsPromise: Promise<any> | null = null;
const BE_BS_CACHE_TTL_MS = 30 * 1000;

function loadCachedBeBs(): any {
  if (cachedBeBsData) return cachedBeBsData;
  for (const filePath of [WRITABLE_BE_BS_FILE, BUNDLED_BE_BS_FILE]) {
    if (fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.bonsEnlevement)) {
          cachedBeBsData = { ...parsed, source: 'cache' };
          return cachedBeBsData;
        }
      } catch {}
    }
  }
  return null;
}

function daysBetween(fromDateStr: string | null | undefined, toDateMs: number): number | null {
  if (!fromDateStr) return null;
  const normalized = String(fromDateStr).replace(' ', 'T');
  const parsed = Date.parse(normalized);
  if (isNaN(parsed)) return null;
  return Math.max(0, Math.floor((toDateMs - parsed) / (1000 * 60 * 60 * 24)));
}

function parseDateMs(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const parsed = Date.parse(String(dateStr).replace(' ', 'T'));
  return isNaN(parsed) ? null : parsed;
}

async function fetchWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function buildBeBsTrackingFromDrrce() {
  if (inFlightBeBsPromise) return inFlightBeBsPromise;

  inFlightBeBsPromise = (async () => {
    try {
      const [beListRaw, bsListRaw, belListRaw, bslListRaw] = await Promise.all([
        fetchAllDrrce('/api/v1/CBonEnlevement', 12000),
        fetchAllDrrce('/api/v1/CBonSortie', 12000),
        fetchAllDrrce('/api/v1/CLigneEnlevement', 12000),
        fetchAllDrrce('/api/v1/CBonSortieLigne', 12000),
      ]);

      const activeBeList = (Array.isArray(beListRaw) ? beListRaw : []).filter((b: any) => !b.deleted);
      const activeBsList = (Array.isArray(bsListRaw) ? bsListRaw : []).filter((b: any) => !b.deleted);
      const activeBelList = (Array.isArray(belListRaw) ? belListRaw : []).filter((l: any) => !l.deleted);
      const activeBslList = (Array.isArray(bslListRaw) ? bslListRaw : []).filter((l: any) => !l.deleted);

      // Fetch individual BE details to capture attachmentMultiple field `pieceJointeIds` / `pieceJointeNames`
      const beDetailEntries = await fetchWithConcurrency(activeBeList, 8, async (be: any) => {
        const res = await fetchDrrce(`/api/v1/CBonEnlevement/${encodeURIComponent(String(be.id))}`, 8000);
        return {
          id: be.id,
          detail: res.status === 200 && res.data && typeof res.data === 'object' ? res.data : null,
        };
      });
      const beDetailMap = new Map<string, any>();
      beDetailEntries.forEach((entry) => {
        if (entry.detail) beDetailMap.set(entry.id, entry.detail);
      });

      // Index BE by id and normalized code
      const beById = new Map<string, any>();
      const beByCode = new Map<string, any>();
      activeBeList.forEach((be: any) => {
        beById.set(be.id, be);
        const codeKey = String(be.code || be.name || '').trim().toUpperCase();
        if (codeKey) beByCode.set(codeKey, be);
      });

      // Index CLigneEnlevement by BE id
      const belByBeId = new Map<string, any[]>();
      activeBelList.forEach((l: any) => {
        if (!l.cBonEnlevementId) return;
        const arr = belByBeId.get(l.cBonEnlevementId) || [];
        arr.push(l);
        belByBeId.set(l.cBonEnlevementId, arr);
      });

      // Index CBonSortieLigne by BS id
      const bslByBsId = new Map<string, any[]>();
      activeBslList.forEach((l: any) => {
        if (!l.cBonSortieId) return;
        const arr = bslByBsId.get(l.cBonSortieId) || [];
        arr.push(l);
        bslByBsId.set(l.cBonSortieId, arr);
      });

      // Build TrackedBonSortie records and map them to parent BE
      const bsByBeId = new Map<string, any[]>();
      let bsOrphelins = 0;

      const trackedBsList = activeBsList.map((bs: any) => {
        const directBe = bs.cBonEnlevementId ? beById.get(bs.cBonEnlevementId) : null;
        const codeKey = String(bs.numBonEnlevement || bs.cBonEnlevementName || '').trim().toUpperCase();
        const parentBe = directBe || (codeKey ? beByCode.get(codeKey) : null) || null;
        if (!parentBe) bsOrphelins++;

        const bsLines = bslByBsId.get(bs.id) || [];
        const totalQteSortie = bsLines.reduce((s, l) => s + (Number(l.qteSortie) || 0), 0);
        const totalQteRecue = bsLines.reduce((s, l) => s + (Number(l.qteRecue) || 0), 0);
        const totalQteRestante = bsLines.reduce((s, l) => s + (Number(l.qteRestante) || 0), 0);
        const essences = Array.from(new Set(bsLines.map((l) => String(l.essenceName || '').trim()).filter(Boolean)));
        const perimetres = Array.from(new Set(bsLines.map((l) => String(l.perimetre || '').trim()).filter(Boolean)));

        const hasPieceJointe = Boolean(bs.pieceJointeId);
        const pieceJointe = hasPieceJointe
          ? {
              id: String(bs.pieceJointeId),
              name: String(bs.pieceJointeName || 'Pièce jointe BS'),
              slot: 'pieceJointe' as const,
              slotLabel: 'Pièce jointe BS',
              mimeType: null,
              size: null,
            }
          : null;

        let delaiApresBeJours: number | null = null;
        if (parentBe) {
          const beMs = parseDateMs(parentBe.date || parentBe.createdAt);
          const bsMs = parseDateMs(bs.date || bs.createdAt);
          if (beMs !== null && bsMs !== null) {
            delaiApresBeJours = Math.max(0, Math.round((bsMs - beMs) / (1000 * 60 * 60 * 24)));
          }
        }

        const record = {
          id: String(bs.id),
          code: String(bs.code || bs.name || 'BS'),
          etat: String(bs.etat || 'Non renseigné'),
          date: String(bs.date || bs.createdAt || ''),
          pepiniere: String(bs.pepiniereName || bs.pepinieres || parentBe?.pepiniere || 'Non renseignée'),
          responsable: String(bs.responsable || bs.createdByName || '—'),
          typeProgramme: String(bs.typeProgramme || parentBe?.typeProgramme || 'Régulier'),
          createdBy: String(bs.createdByName || '—'),
          bonEnlevementId: parentBe ? String(parentBe.id) : String(bs.cBonEnlevementId || ''),
          bonEnlevementCode: parentBe
            ? String(parentBe.code || parentBe.name || '')
            : String(bs.cBonEnlevementName || bs.numBonEnlevement || '—'),
          numBonEnlevement: String(bs.numBonEnlevement || ''),
          dranef: String(parentBe?.dRANEFName || parentBe?.dranef || 'Non renseignée'),
          dpanef: String(parentBe?.dpanef || '—'),
          programme: String(parentBe?.programmeName || 'Non renseigné'),
          hasPieceJointe,
          pieceJointe,
          totalQteSortie,
          totalQteRecue,
          totalQteRestante,
          lignesCount: bsLines.length,
          essences,
          perimetres,
          delaiApresBeJours,
        };

        if (parentBe) {
          const arr = bsByBeId.get(parentBe.id) || [];
          arr.push(record);
          bsByBeId.set(parentBe.id, arr);
        }

        return record;
      });

      const nowMs = Date.now();
      const todayIso = new Date().toISOString().slice(0, 10);

      const trackedBeList = activeBeList.map((be: any) => {
        const detail = beDetailMap.get(be.id);
        const attachments: any[] = [];

        const hasPvReception = Boolean(be.pvReceptionId);
        if (hasPvReception) {
          attachments.push({
            id: String(be.pvReceptionId),
            name: String(be.pvReceptionName || "Demande du bon d'enlèvement"),
            slot: 'pvReception',
            slotLabel: "Demande du bon d'enlèvement (DRANEF Destinataire)",
            mimeType: null,
            size: null,
          });
        }

        const hasPvReception2 = Boolean(be.pvReception2Id);
        if (hasPvReception2) {
          attachments.push({
            id: String(be.pvReception2Id),
            name: String(be.pvReception2Name || "Bon d'enlèvement signé"),
            slot: 'pvReception2',
            slotLabel: "Bon d'enlèvement signé (DRANEF Originaire)",
            mimeType: null,
            size: null,
          });
        }

        const pjIds: string[] = Array.isArray(detail?.pieceJointeIds) ? detail.pieceJointeIds : [];
        const pjNames: Record<string, string> = detail?.pieceJointeNames || {};
        const pjTypes: Record<string, string> = detail?.pieceJointeTypes || {};
        const hasPieceJointeMultiple = pjIds.length > 0;
        pjIds.forEach((pid) => {
          attachments.push({
            id: String(pid),
            name: String(pjNames[pid] || 'Pièce jointe'),
            slot: 'pieceJointe',
            slotLabel: 'Pièce jointe',
            mimeType: pjTypes[pid] || null,
            size: null,
          });
        });

        const hasAnyAttachment = attachments.length > 0;

        // Lines for this BE
        const beLinesRaw = belByBeId.get(be.id) || [];
        const lignes = beLinesRaw.map((l: any) => ({
          id: String(l.id),
          code: String(l.code || l.name || ''),
          essence: String(l.essenceName || 'Non renseignée'),
          perimetre: String(l.nomPerimetre || '—'),
          dpanef: String(l.dpanef || be.dpanef || '—'),
          pepiniere: String(l.pepiniereName || be.pepiniere || '—'),
          marche: String(l.cMarcheName || be.cMarcheName || '—'),
          marcheFourniture: String(l.numMarcheFourniture || '—'),
          identifiantStock: String(l.identifiantStock || ''),
          qteBesoin: Number(l.qteBesoin) || 0,
          qteReservee: Number(l.qteReservee) || 0,
          qteAenlever: Number(l.qteAenlever) || Number(l.quantite) || 0,
        }));

        const totalQteBesoin = lignes.reduce((s, l) => s + l.qteBesoin, 0);
        const totalQteReservee = lignes.reduce((s, l) => s + l.qteReservee, 0);
        const totalQteAenlever = lignes.reduce((s, l) => s + l.qteAenlever, 0);
        const essences = Array.from(new Set(lignes.map((l) => l.essence).filter((e) => e && e !== 'Non renseignée')));
        const perimetres = Array.from(new Set(lignes.map((l) => l.perimetre).filter((p) => p && p !== '—')));

        const linkedBs = (bsByBeId.get(be.id) || []).sort((a, b) =>
          String(b.date || '').localeCompare(String(a.date || ''))
        );
        const bonsSortieCount = linkedBs.length;
        const hasBonSortie = bonsSortieCount > 0;
        const bonsSortieWithPjCount = linkedBs.filter((b) => b.hasPieceJointe).length;
        const bonsSortieWithoutPjCount = bonsSortieCount - bonsSortieWithPjCount;
        const totalQteSortie = linkedBs.reduce((s, b) => s + b.totalQteSortie, 0);
        const totalQteRestanteAEnlever = Math.max(0, totalQteAenlever - totalQteSortie);
        const tauxExecutionSortie =
          totalQteAenlever > 0 ? Math.min(100, Math.round((totalQteSortie / totalQteAenlever) * 1000) / 10) : 0;
        const allBsHavePj = hasBonSortie && bonsSortieWithoutPjCount === 0;
        const isDossierComplet = hasAnyAttachment && allBsHavePj;

        const dateRef = String(be.date || be.createdAt || '');
        const dateFinValidite = String(be.dateFinValidite || '');
        const isExpired = Boolean(dateFinValidite && dateFinValidite.slice(0, 10) < todayIso);
        const joursSansBs = !hasBonSortie ? daysBetween(dateRef, nowMs) : null;

        const etatLower = String(be.etat || '').toLowerCase();
        let niveauAlerte: 'critique' | 'attention' | 'normal' | 'brouillon' = 'normal';
        if (etatLower.includes('draft') || etatLower.includes('brouillon')) {
          niveauAlerte = 'brouillon';
        } else if (!hasBonSortie && (isExpired || (joursSansBs !== null && joursSansBs >= 7))) {
          niveauAlerte = 'critique';
        } else if (!hasBonSortie && joursSansBs !== null && joursSansBs >= 3) {
          niveauAlerte = 'attention';
        }

        return {
          id: String(be.id),
          code: String(be.code || be.name || 'BE'),
          etat: String(be.etat || 'Non renseigné'),
          date: dateRef,
          createdAt: String(be.createdAt || ''),
          dateDebutValidite: String(be.dateDebutValidite || ''),
          dateFinValidite,
          isExpired,
          numeroDepart: String(be.numeroDepart || ''),
          dateDepart: String(be.dateDeDpart || ''),
          dranef: String(be.dRANEFName || be.dranef || 'Non renseignée'),
          dranefEnlevement: String(be.dRANEFEnlevementName || ''),
          dpanef: String(be.dpanef || '—'),
          pepiniere: String(be.pepiniere || 'Non renseignée'),
          programme: String(be.programmeName || 'Non renseigné'),
          typeProgramme: String(be.typeProgramme || (be.subventionId ? 'Subvention' : 'Régulier')),
          marche: String(be.cMarcheName || '—'),
          subvention: String(be.subventionName || ''),
          enlevePar: String(be.parentName || ''),
          createdBy: String(be.createdByName || '—'),
          description: String(be.description || ''),
          hasPvReception,
          hasPvReception2,
          hasPieceJointeMultiple,
          hasAnyAttachment,
          attachmentsCount: attachments.length,
          attachments,
          totalQteBesoin,
          totalQteReservee,
          totalQteAenlever,
          totalQteSortie,
          totalQteRestanteAEnlever,
          tauxExecutionSortie,
          lignesCount: lignes.length,
          essences,
          perimetres,
          lignes,
          hasBonSortie,
          bonsSortieCount,
          bonsSortieWithPjCount,
          bonsSortieWithoutPjCount,
          bonsSortie: linkedBs,
          allBsHavePj,
          isDossierComplet,
          joursSansBs,
          niveauAlerte,
        };
      });

      // Sort newest BE code/date first
      trackedBeList.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      trackedBsList.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

      // Build DRANEF summary stats
      const dranefMap = new Map<string, any>();
      const ensureDranef = (d: string) => {
        const key = d || 'Non renseignée';
        if (!dranefMap.has(key)) {
          dranefMap.set(key, {
            dranef: key,
            beTotal: 0,
            beWithPj: 0,
            beWithoutPj: 0,
            beSansBs: 0,
            beAvecBs: 0,
            plantsSansBs: 0,
            bsTotal: 0,
            bsWithPj: 0,
            bsWithoutPj: 0,
            tauxConformiteBe: 0,
            tauxConformiteBs: 0,
          });
        }
        return dranefMap.get(key);
      };

      trackedBeList.forEach((be) => {
        const s = ensureDranef(be.dranef);
        s.beTotal++;
        if (be.hasAnyAttachment) s.beWithPj++;
        else s.beWithoutPj++;
        if (be.hasBonSortie) s.beAvecBs++;
        else {
          s.beSansBs++;
          s.plantsSansBs += be.totalQteAenlever;
        }
      });

      trackedBsList.forEach((bs) => {
        const s = ensureDranef(bs.dranef);
        s.bsTotal++;
        if (bs.hasPieceJointe) s.bsWithPj++;
        else s.bsWithoutPj++;
      });

      const dranefStats = Array.from(dranefMap.values())
        .map((s) => ({
          ...s,
          tauxConformiteBe: s.beTotal > 0 ? Math.round((s.beWithPj / s.beTotal) * 1000) / 10 : 0,
          tauxConformiteBs: s.bsTotal > 0 ? Math.round((s.bsWithPj / s.bsTotal) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.beTotal - a.beTotal);

      const beDraft = trackedBeList.filter((b) => String(b.etat).toLowerCase().includes('draft')).length;
      const beWithoutBsList = trackedBeList.filter((b) => !b.hasBonSortie);

      const summary = {
        totalBe: trackedBeList.length,
        beValides: trackedBeList.length - beDraft,
        beDraft,
        beWithAnyPj: trackedBeList.filter((b) => b.hasAnyAttachment).length,
        beWithoutPj: trackedBeList.filter((b) => !b.hasAnyAttachment).length,
        beWithPv1: trackedBeList.filter((b) => b.hasPvReception).length,
        beWithPv2: trackedBeList.filter((b) => b.hasPvReception2).length,
        beWithPjMultiple: trackedBeList.filter((b) => b.hasPieceJointeMultiple).length,
        beWithBs: trackedBeList.filter((b) => b.hasBonSortie).length,
        beWithoutBs: beWithoutBsList.length,
        beWithoutBsValides: beWithoutBsList.filter((b) => !String(b.etat).toLowerCase().includes('draft')).length,
        beWithoutBsCritique: beWithoutBsList.filter((b) => b.niveauAlerte === 'critique').length,
        beWithoutBsExpired: beWithoutBsList.filter((b) => b.isExpired).length,
        totalPlantsAenlever: trackedBeList.reduce((s, b) => s + b.totalQteAenlever, 0),
        totalPlantsSansBs: beWithoutBsList.reduce((s, b) => s + b.totalQteAenlever, 0),
        totalPlantsSortis: trackedBsList.reduce((s, b) => s + b.totalQteSortie, 0),
        totalBs: trackedBsList.length,
        bsWithPj: trackedBsList.filter((b) => b.hasPieceJointe).length,
        bsWithoutPj: trackedBsList.filter((b) => !b.hasPieceJointe).length,
        bsOrphelins,
        dossiersComplets: trackedBeList.filter((b) => b.isDossierComplet).length,
        dossiersIncomplets: trackedBeList.filter((b) => !b.isDossierComplet).length,
        dranefStats,
      };

      const payload = {
        success: true,
        bonsEnlevement: trackedBeList,
        bonsSortie: trackedBsList,
        summary,
        lastUpdated: new Date().toISOString(),
        source: 'espo_live' as const,
      };

      cachedBeBsData = payload;
      lastBeBsFetchedAt = Date.now();
      try {
        if (!fs.existsSync(WRITABLE_DATA_DIR)) fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
        fs.writeFileSync(WRITABLE_BE_BS_FILE, JSON.stringify(payload, null, 2));
      } catch {}

      return payload;
    } catch (err: any) {
      console.error('Error building BE/BS tracking:', err);
      return loadCachedBeBs();
    } finally {
      inFlightBeBsPromise = null;
    }
  })();

  return inFlightBeBsPromise;
}

app.get('/api/drrce/tracking-be-bs', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
  const cached = loadCachedBeBs();
  const isCacheFresh =
    cached &&
    lastBeBsFetchedAt > 0 &&
    Date.now() - lastBeBsFetchedAt < BE_BS_CACHE_TTL_MS;

  let data = cached;
  if (!data || forceRefresh || !isCacheFresh) {
    const liveData = await buildBeBsTrackingFromDrrce();
    if (liveData) data = liveData;
  }

  if (!data) {
    res.status(503).json({
      success: false,
      message: 'Données de suivi pièces jointes et BE sans BS indisponibles.',
    });
    return;
  }
  res.json(data);
});

app.post('/api/drrce/tracking-be-bs/sync', async (_req: Request, res: Response) => {
  const fresh = await buildBeBsTrackingFromDrrce();
  if (fresh) {
    res.json(fresh);
  } else {
    res.status(500).json({
      success: false,
      message: 'Échec de synchronisation du suivi BE/BS.',
    });
  }
});

// ============================================================================
// NURSERY MANAGERS COMPLIANCE SCORING (BY OWNER DRANEF & NURSERY)
// ============================================================================
let cachedNurseryScoring: any = null;
let lastNurseryScoringFetchMs = 0;
let inFlightNurseryScoringPromise: Promise<any> | null = null;
const NURSERY_SCORING_CACHE_TTL_MS = 30000;

function computeScoringLevel(score: number): 'exemplaire' | 'satisfaisant' | 'a_ameliorer' | 'critique' {
  if (score >= 85) return 'exemplaire';
  if (score >= 70) return 'satisfaisant';
  if (score >= 50) return 'a_ameliorer';
  return 'critique';
}

function normPepKey(val: string | null | undefined): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function buildNurseryScoringFromDrrce() {
  if (inFlightNurseryScoringPromise) return inFlightNurseryScoringPromise;

  inFlightNurseryScoringPromise = (async () => {
    try {
      const [beListRaw, bsListRaw, bslListRaw, pepsRaw] = await Promise.all([
        fetchAllDrrce('/api/v1/CBonEnlevement', 12000),
        fetchAllDrrce('/api/v1/CBonSortie', 12000),
        fetchAllDrrce('/api/v1/CBonSortieLigne', 12000),
        fetchAllDrrce('/api/v1/Pepiniere', 10000),
      ]);

      const activeBeList = (Array.isArray(beListRaw) ? beListRaw : []).filter((b: any) => !b.deleted);
      const activeBsList = (Array.isArray(bsListRaw) ? bsListRaw : []).filter((b: any) => !b.deleted);
      const activeBslList = (Array.isArray(bslListRaw) ? bslListRaw : []).filter((l: any) => !l.deleted);
      const activePeps = (Array.isArray(pepsRaw) ? pepsRaw : []).filter((p: any) => !p.deleted);

      // Build nursery owner lookup (maps nursery id / normalized name -> true owner DRANEF & canonical name)
      const pepById = new Map<string, any>();
      const pepByName = new Map<string, any>();
      activePeps.forEach((p: any) => {
        if (p.id) pepById.set(String(p.id), p);
        const nk = normPepKey(p.name);
        if (nk) pepByName.set(nk, p);
      });

      const beById = new Map<string, any>();
      const beByCode = new Map<string, any>();
      activeBeList.forEach((be: any) => {
        beById.set(String(be.id), be);
        const ck = String(be.code || be.name || '').trim().toUpperCase();
        if (ck) beByCode.set(ck, be);
      });

      const bslByBsId = new Map<string, any[]>();
      activeBslList.forEach((l: any) => {
        if (!l.cBonSortieId) return;
        const key = String(l.cBonSortieId);
        const arr = bslByBsId.get(key) || [];
        arr.push(l);
        bslByBsId.set(key, arr);
      });

      // Fetch attachment metadata (createdAt) for signed BS attachments so we can verify upload chronology
      const attIds = Array.from(
        new Set(activeBsList.map((bs: any) => (bs.pieceJointeId ? String(bs.pieceJointeId) : '')).filter(Boolean))
      );
      const attMetaEntries = await fetchWithConcurrency(attIds, 8, async (attId: string) => {
        const res = await fetchDrrce(`/api/v1/Attachment/${encodeURIComponent(attId)}`, 8000);
        return {
          id: attId,
          createdAt:
            res.status === 200 && res.data && typeof res.data === 'object' && res.data.createdAt
              ? String(res.data.createdAt)
              : null,
        };
      });
      const attCreatedAtMap = new Map<string, string | null>();
      attMetaEntries.forEach((e) => attCreatedAtMap.set(e.id, e.createdAt));

      // Build base BS records
      const baseBsItems = activeBsList.map((bs: any) => {
        const directBe = bs.cBonEnlevementId ? beById.get(String(bs.cBonEnlevementId)) : null;
        const codeKey = String(bs.numBonEnlevement || bs.cBonEnlevementName || '').trim().toUpperCase();
        const parentBe = directBe || (codeKey ? beByCode.get(codeKey) : null) || null;

        const pepObj =
          (bs.pepiniereId ? pepById.get(String(bs.pepiniereId)) : null) ||
          pepByName.get(normPepKey(bs.pepiniereName || bs.pepinieres || parentBe?.pepiniere || '')) ||
          null;

        const pepiniere = String(pepObj?.name || bs.pepiniereName || bs.pepinieres || parentBe?.pepiniere || 'Non renseignée').trim();
        const dranefDestinataire = canonicalizeDranef(parentBe?.dRANEFName || parentBe?.dranef || '');
        const rawOwnerDranef = pepObj?.dRANEF || pepObj?.dRANEFName || '';
        const dranefOwner = rawOwnerDranef ? canonicalizeDranef(rawOwnerDranef) : dranefDestinataire || 'Non renseignée';

        const bsLines = bslByBsId.get(String(bs.id)) || [];
        const totalQteSortie = bsLines.reduce((s, l) => s + (Number(l.qteSortie) || 0), 0);
        const totalQteRecue = bsLines.reduce((s, l) => s + (Number(l.qteRecue) || 0), 0);
        const lignesQteSortieRenseignee = bsLines.filter((l) => (Number(l.qteSortie) || 0) > 0).length;
        const lignesQteRecueRenseignee = bsLines.filter((l) => (Number(l.qteRecue) || 0) > 0).length;

        const hasPieceJointe = Boolean(bs.pieceJointeId);
        const pieceJointeId = hasPieceJointe ? String(bs.pieceJointeId) : null;
        const pieceJointeCreatedAt = pieceJointeId ? attCreatedAtMap.get(pieceJointeId) || null : null;

        const beId = parentBe ? String(parentBe.id) : String(bs.cBonEnlevementId || '');
        const beCode = parentBe
          ? String(parentBe.code || parentBe.name || '')
          : String(bs.cBonEnlevementName || bs.numBonEnlevement || '—');

        const respRaw = String(bs.responsable || bs.createdByName || 'Non renseigné').trim();
        const createdBy = String(bs.createdByName || '—').trim();

        return {
          id: String(bs.id),
          code: String(bs.code || bs.name || 'BS'),
          etat: String(bs.etat || 'Non renseigné'),
          date: String(bs.date || bs.createdAt || ''),
          createdAt: String(bs.createdAt || bs.date || ''),
          modifiedAt: String(bs.modifiedAt || bs.createdAt || ''),
          bonEnlevementId: beId,
          bonEnlevementCode: beCode,
          dranefOwner: dranefOwner || 'Non renseignée',
          dranefDestinataire: dranefDestinataire || 'Non renseignée',
          dpanefDestinataire: String(parentBe?.dpanef || '—'),
          pepiniere,
          responsable: respRaw || 'Non renseigné',
          createdBy,
          isInterDranef:
            Boolean(dranefOwner && dranefDestinataire) &&
            dranefOwner !== 'Autre' &&
            dranefDestinataire !== 'Autre' &&
            dranefOwner !== dranefDestinataire,
          rankInBe: 1,
          totalInBe: 1,
          hasPieceJointe,
          pieceJointeId,
          pieceJointeName: hasPieceJointe ? String(bs.pieceJointeName || 'Pièce jointe BS') : null,
          pieceJointeCreatedAt,
          totalQteSortie,
          totalQteRecue,
          lignesTotal: bsLines.length,
          lignesQteSortieRenseignee,
          lignesQteRecueRenseignee,
          hasQteSortie: totalQteSortie > 0,
          hasQteRecue: totalQteRecue > 0,
          sequentialStatus: 'na_first' as 'na_first' | 'ok' | 'missing_prev_pj' | 'late_prev_pj',
          prevBsCode: null as string | null,
          prevBsHasPj: null as boolean | null,
          prevBsPjUploadedAt: null as string | null,
        };
      });

      // Group BS by parent BE to audit the sequential rule:
      // A 2nd/Nth BS of the same BE must ONLY be issued AFTER uploading the signed PJ of the previous BS.
      const bsByBeKey = new Map<string, typeof baseBsItems>();
      baseBsItems.forEach((item) => {
        const key = item.bonEnlevementId || item.bonEnlevementCode;
        if (!key || key === '—') return;
        const arr = bsByBeKey.get(key) || [];
        arr.push(item);
        bsByBeKey.set(key, arr);
      });

      const sequentialChecks: any[] = [];
      let nbMultiBsBes = 0;

      bsByBeKey.forEach((arr) => {
        // Order strictly chronologically by creation timestamp (fallback to date then code)
        arr.sort((a, b) => {
          const ta = parseDateMs(a.createdAt || a.date) || 0;
          const tb = parseDateMs(b.createdAt || b.date) || 0;
          if (ta !== tb) return ta - tb;
          return a.code.localeCompare(b.code);
        });
        arr.forEach((item, idx) => {
          item.rankInBe = idx + 1;
          item.totalInBe = arr.length;
        });

        if (arr.length < 2) return;
        nbMultiBsBes++;

        for (let i = 1; i < arr.length; i++) {
          const prev = arr[i - 1];
          const curr = arr[i];
          const currCreatedMs = parseDateMs(curr.createdAt || curr.date);
          const prevPjMs = prev.pieceJointeCreatedAt ? parseDateMs(prev.pieceJointeCreatedAt) : null;

          let status: 'ok' | 'missing_prev_pj' | 'late_prev_pj' = 'ok';
          let delayHoursAfterCurrCreation: number | null = null;
          let diagnostic = '';

          if (!prev.hasPieceJointe) {
            status = 'missing_prev_pj';
            diagnostic = `${curr.code} édité alors que le BS précédent (${prev.code}) n'a toujours pas de pièce jointe signée.`;
          } else if (prevPjMs !== null && currCreatedMs !== null && prevPjMs > currCreatedMs) {
            status = 'late_prev_pj';
            delayHoursAfterCurrCreation = Math.round(((prevPjMs - currCreatedMs) / (1000 * 60 * 60)) * 10) / 10;
            diagnostic = `${curr.code} édité avant le dépôt de la PJ signée de ${prev.code} (déposée ${delayHoursAfterCurrCreation} h plus tard).`;
          } else {
            status = 'ok';
            if (prevPjMs !== null && currCreatedMs !== null) {
              const beforeH = Math.round(((currCreatedMs - prevPjMs) / (1000 * 60 * 60)) * 10) / 10;
              diagnostic = `Conforme : PJ signée de ${prev.code} déposée ${beforeH} h avant l'édition de ${curr.code}.`;
            } else {
              diagnostic = `Conforme : ${prev.code} dispose de sa pièce jointe signée.`;
            }
          }

          curr.sequentialStatus = status;
          curr.prevBsCode = prev.code;
          curr.prevBsHasPj = prev.hasPieceJointe;
          curr.prevBsPjUploadedAt = prev.pieceJointeCreatedAt;

          sequentialChecks.push({
            beId: curr.bonEnlevementId,
            beCode: curr.bonEnlevementCode,
            dranefDestinataire: curr.dranefDestinataire,
            prevBsId: prev.id,
            prevBsCode: prev.code,
            prevBsPepiniere: prev.pepiniere,
            prevBsDranefOwner: prev.dranefOwner,
            prevBsResponsable: prev.responsable,
            prevBsCreatedAt: prev.createdAt || prev.date,
            prevBsHasPj: prev.hasPieceJointe,
            prevBsPjCreatedAt: prev.pieceJointeCreatedAt,
            currBsId: curr.id,
            currBsCode: curr.code,
            currBsPepiniere: curr.pepiniere,
            currBsDranefOwner: curr.dranefOwner,
            currBsResponsable: curr.responsable,
            currBsCreatedAt: curr.createdAt || curr.date,
            isCrossNursery: normPepKey(prev.pepiniere) !== normPepKey(curr.pepiniere),
            status,
            delayHoursAfterCurrCreation,
            diagnostic,
          });
        }
      });

      // Group metrics by owner DRANEF + Nursery
      const pepGroups = new Map<string, { dranef: string; pepiniere: string; items: typeof baseBsItems }>();
      baseBsItems.forEach((item) => {
        const key = `${item.dranefOwner}::${item.pepiniere}`;
        if (!pepGroups.has(key)) {
          pepGroups.set(key, { dranef: item.dranefOwner, pepiniere: item.pepiniere, items: [] });
        }
        pepGroups.get(key)!.items.push(item);
      });

      const pepRows = Array.from(pepGroups.entries()).map(([key, g]) => {
        const items = [...g.items].sort((a, b) => (b.createdAt || b.date).localeCompare(a.createdAt || a.date));
        const bsTotal = items.length;
        const bsWithPj = items.filter((i) => i.hasPieceJointe).length;
        const bsWithoutPj = bsTotal - bsWithPj;
        const tauxPj = bsTotal > 0 ? Math.round((bsWithPj / bsTotal) * 1000) / 10 : 0;

        // Attribute sequential pair checks to the nursery editing currBs (the one responsible for waiting before issuing BS_k)
        const pepChecks = sequentialChecks.filter(
          (c) => c.currBsDranefOwner === g.dranef && c.currBsPepiniere === g.pepiniere
        );
        const seqPairsTotal = pepChecks.length;
        const seqPairsOk = pepChecks.filter((c) => c.status === 'ok').length;
        const seqViolationsMissingPj = pepChecks.filter((c) => c.status === 'missing_prev_pj').length;
        const seqViolationsLatePj = pepChecks.filter((c) => c.status === 'late_prev_pj').length;
        const seqViolationsTotal = seqViolationsMissingPj + seqViolationsLatePj;
        const tauxSequentiel = seqPairsTotal > 0 ? Math.round((seqPairsOk / seqPairsTotal) * 1000) / 10 : null;

        const bsWithQteSortie = items.filter((i) => i.hasQteSortie).length;
        const bsWithoutQteSortie = bsTotal - bsWithQteSortie;
        const bsWithQteRecue = items.filter((i) => i.hasQteRecue).length;
        const bsWithoutQteRecue = bsTotal - bsWithQteRecue;
        const tauxQteSortie = bsTotal > 0 ? Math.round((bsWithQteSortie / bsTotal) * 1000) / 10 : 0;
        const tauxQteRecue = bsTotal > 0 ? Math.round((bsWithQteRecue / bsTotal) * 1000) / 10 : 0;
        // Quantity score out of 20: 12 pts for qteSortie filled, 8 pts for qteRecue filled
        const scoreQteRaw = (tauxQteSortie / 100) * 12 + (tauxQteRecue / 100) * 8;
        const tauxQteComposite = Math.round((scoreQteRaw / 20) * 1000) / 10;

        // Weighted total score out of 100 (normalize cleanly when sequential rule is N/A)
        const scorePjRaw = (tauxPj / 100) * 45;
        let scoreSeq: number | null = null;
        let scoreTotal = 0;
        if (tauxSequentiel !== null) {
          const scoreSeqRaw = (tauxSequentiel / 100) * 35;
          scoreSeq = Math.round(scoreSeqRaw * 10) / 10;
          scoreTotal = Math.round(scorePjRaw + scoreSeqRaw + scoreQteRaw);
        } else {
          // Only PJ (45) + Qte (20) are applicable -> normalize to /100
          scoreTotal = Math.round(((scorePjRaw + scoreQteRaw) / 65) * 100);
        }
        scoreTotal = Math.max(0, Math.min(100, scoreTotal));

        const responsables = Array.from(new Set(items.map((i) => i.responsable).filter((r) => r && r !== '—')));
        const beCount = new Set(items.map((i) => i.bonEnlevementId || i.bonEnlevementCode).filter(Boolean)).size;

        return {
          key,
          dranef: g.dranef,
          pepiniere: g.pepiniere,
          responsables,
          bsTotal,
          bsWithPj,
          bsWithoutPj,
          tauxPj,
          seqPairsTotal,
          seqPairsOk,
          seqViolationsMissingPj,
          seqViolationsLatePj,
          seqViolationsTotal,
          tauxSequentiel,
          bsWithQteSortie,
          bsWithoutQteSortie,
          bsWithQteRecue,
          bsWithoutQteRecue,
          tauxQteSortie,
          tauxQteRecue,
          tauxQteComposite,
          totalQteSortie: items.reduce((s, i) => s + i.totalQteSortie, 0),
          totalQteRecue: items.reduce((s, i) => s + i.totalQteRecue, 0),
          scorePj: Math.round(scorePjRaw * 10) / 10,
          scoreSeq,
          scoreQte: Math.round(scoreQteRaw * 10) / 10,
          scoreTotal,
          level: computeScoringLevel(scoreTotal),
          beCount,
          lastBsDate: items[0]?.date || items[0]?.createdAt || null,
          bonsSortie: items,
          violations: pepChecks.filter((c) => c.status !== 'ok'),
        };
      });

      pepRows.sort((a, b) => a.scoreTotal - b.scoreTotal || b.bsTotal - a.bsTotal);

      // Group by owner DRANEF
      const dranefGroups = new Map<string, typeof pepRows>();
      pepRows.forEach((p) => {
        const arr = dranefGroups.get(p.dranef) || [];
        arr.push(p);
        dranefGroups.set(p.dranef, arr);
      });

      const dranefs = Array.from(dranefGroups.entries())
        .map(([dranef, rows]) => {
          const bsTotal = rows.reduce((s, r) => s + r.bsTotal, 0);
          const bsWithPj = rows.reduce((s, r) => s + r.bsWithPj, 0);
          const bsWithoutPj = bsTotal - bsWithPj;
          const tauxPj = bsTotal > 0 ? Math.round((bsWithPj / bsTotal) * 1000) / 10 : 0;
          const seqPairsTotal = rows.reduce((s, r) => s + r.seqPairsTotal, 0);
          const seqPairsOk = rows.reduce((s, r) => s + r.seqPairsOk, 0);
          const seqViolationsMissingPj = rows.reduce((s, r) => s + r.seqViolationsMissingPj, 0);
          const seqViolationsLatePj = rows.reduce((s, r) => s + r.seqViolationsLatePj, 0);
          const seqViolationsTotal = seqViolationsMissingPj + seqViolationsLatePj;
          const tauxSequentiel = seqPairsTotal > 0 ? Math.round((seqPairsOk / seqPairsTotal) * 1000) / 10 : null;
          const bsWithQteSortie = rows.reduce((s, r) => s + r.bsWithQteSortie, 0);
          const bsWithQteRecue = rows.reduce((s, r) => s + r.bsWithQteRecue, 0);
          const tauxQteSortie = bsTotal > 0 ? Math.round((bsWithQteSortie / bsTotal) * 1000) / 10 : 0;
          const tauxQteRecue = bsTotal > 0 ? Math.round((bsWithQteRecue / bsTotal) * 1000) / 10 : 0;
          // Weighted average by BS count
          const scoreMoyen =
            bsTotal > 0 ? Math.round(rows.reduce((s, r) => s + r.scoreTotal * r.bsTotal, 0) / bsTotal) : 0;

          return {
            dranef,
            nbPepinieres: rows.length,
            nbCritiques: rows.filter((r) => r.level === 'critique').length,
            nbAameliorer: rows.filter((r) => r.level === 'a_ameliorer').length,
            nbSatisfaisants: rows.filter((r) => r.level === 'satisfaisant').length,
            nbExemplaires: rows.filter((r) => r.level === 'exemplaire').length,
            bsTotal,
            bsWithPj,
            bsWithoutPj,
            tauxPj,
            seqPairsTotal,
            seqPairsOk,
            seqViolationsMissingPj,
            seqViolationsLatePj,
            seqViolationsTotal,
            tauxSequentiel,
            bsWithQteSortie,
            bsWithQteRecue,
            tauxQteSortie,
            tauxQteRecue,
            totalQteSortie: rows.reduce((s, r) => s + r.totalQteSortie, 0),
            totalQteRecue: rows.reduce((s, r) => s + r.totalQteRecue, 0),
            scoreMoyen,
            level: computeScoringLevel(scoreMoyen),
            pepinieres: [...rows].sort((a, b) => a.scoreTotal - b.scoreTotal || b.bsTotal - a.bsTotal),
          };
        })
        .sort((a, b) => a.scoreMoyen - b.scoreMoyen || b.bsTotal - a.bsTotal);

      const totalBs = baseBsItems.length;
      const bsWithPj = baseBsItems.filter((i) => i.hasPieceJointe).length;
      const seqPairsTotal = sequentialChecks.length;
      const seqPairsOk = sequentialChecks.filter((c) => c.status === 'ok').length;
      const seqViolationsMissingPj = sequentialChecks.filter((c) => c.status === 'missing_prev_pj').length;
      const seqViolationsLatePj = sequentialChecks.filter((c) => c.status === 'late_prev_pj').length;
      const bsWithQteSortie = baseBsItems.filter((i) => i.hasQteSortie).length;
      const bsWithQteRecue = baseBsItems.filter((i) => i.hasQteRecue).length;
      const scoreMoyenGlobal =
        totalBs > 0 ? Math.round(pepRows.reduce((s, r) => s + r.scoreTotal * r.bsTotal, 0) / totalBs) : 0;

      const payload = {
        success: true,
        source: 'drrce_live',
        lastUpdated: new Date().toISOString(),
        summary: {
          totalDranefs: dranefs.length,
          totalPepinieres: pepRows.length,
          totalBs,
          bsWithPj,
          bsWithoutPj: totalBs - bsWithPj,
          tauxPjGlobal: totalBs > 0 ? Math.round((bsWithPj / totalBs) * 1000) / 10 : 0,
          seqPairsTotal,
          seqPairsOk,
          seqViolationsMissingPj,
          seqViolationsLatePj,
          seqViolationsTotal: seqViolationsMissingPj + seqViolationsLatePj,
          tauxSequentielGlobal: seqPairsTotal > 0 ? Math.round((seqPairsOk / seqPairsTotal) * 1000) / 10 : null,
          bsWithQteSortie,
          bsWithQteRecue,
          tauxQteSortieGlobal: totalBs > 0 ? Math.round((bsWithQteSortie / totalBs) * 1000) / 10 : 0,
          tauxQteRecueGlobal: totalBs > 0 ? Math.round((bsWithQteRecue / totalBs) * 1000) / 10 : 0,
          totalQteSortie: baseBsItems.reduce((s, i) => s + i.totalQteSortie, 0),
          totalQteRecue: baseBsItems.reduce((s, i) => s + i.totalQteRecue, 0),
          scoreMoyenGlobal,
          nbCritiques: pepRows.filter((r) => r.level === 'critique').length,
          nbAameliorer: pepRows.filter((r) => r.level === 'a_ameliorer').length,
          nbSatisfaisants: pepRows.filter((r) => r.level === 'satisfaisant').length,
          nbExemplaires: pepRows.filter((r) => r.level === 'exemplaire').length,
          nbMultiBsBes,
        },
        dranefs,
        pepinieres: pepRows,
        sequentialChecks: sequentialChecks.sort((a, b) => {
          const rank = (s: string) => (s === 'missing_prev_pj' ? 0 : s === 'late_prev_pj' ? 1 : 2);
          return rank(a.status) - rank(b.status) || b.currBsCreatedAt.localeCompare(a.currBsCreatedAt);
        }),
      };

      cachedNurseryScoring = payload;
      lastNurseryScoringFetchMs = Date.now();
      return payload;
    } finally {
      inFlightNurseryScoringPromise = null;
    }
  })();

  return inFlightNurseryScoringPromise;
}

app.get('/api/drrce/nursery-scoring', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
  try {
    if (!forceRefresh && cachedNurseryScoring && Date.now() - lastNurseryScoringFetchMs < NURSERY_SCORING_CACHE_TTL_MS) {
      res.json(cachedNurseryScoring);
      return;
    }
    const fresh = await buildNurseryScoringFromDrrce();
    res.json(fresh);
  } catch (_err) {
    if (cachedNurseryScoring) {
      res.json({ ...cachedNurseryScoring, source: 'cache' });
      return;
    }
    res.status(502).json({ success: false, message: 'Impossible de calculer le scoring des responsables de pépinière.' });
  }
});

app.post('/api/drrce/nursery-scoring/sync', async (_req: Request, res: Response) => {
  try {
    const fresh = await buildNurseryScoringFromDrrce();
    res.json(fresh);
  } catch (_err) {
    res.status(502).json({ success: false, message: 'Échec de synchronisation du scoring des pépinières.' });
  }
});

// Secure proxy to preview or download an EspoCRM Attachment without exposing credentials
app.get('/api/drrce/attachment/:id', async (req: Request, res: Response) => {
  const rawId = String(req.params.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(rawId)) {
    res.status(400).json({ error: 'Identifiant de pièce jointe invalide.' });
    return;
  }

  const download = req.query.download === '1' || req.query.download === 'true';

  const [metaRes, fileRes] = await Promise.all([
    fetchDrrce(`/api/v1/Attachment/${encodeURIComponent(rawId)}`, 10000),
    fetchDrrceBinary(`/api/v1/Attachment/file/${encodeURIComponent(rawId)}`, 25000),
  ]);

  if (fileRes.status !== 200 || fileRes.buffer.length === 0) {
    res.status(fileRes.status === 404 ? 404 : 502).json({
      error: 'Impossible de récupérer la pièce jointe depuis EspoCRM.',
    });
    return;
  }

  const rawFileName = String(metaRes.data?.name || `piece_jointe_${rawId}`).replace(/[\r\n"\\]/g, '_');
  const safeAsciiName = rawFileName.replace(/[^\x20-\x7E]/g, '_');
  const mimeType =
    (metaRes.status === 200 && metaRes.data?.type) || fileRes.contentType || 'application/octet-stream';

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', mimeType);
  res.setHeader(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${safeAsciiName}"; filename*=UTF-8''${encodeURIComponent(rawFileName)}`
  );
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.send(fileRes.buffer);
});

// Get table records
app.get('/api/drrce/records', (_req: Request, res: Response) => {
  res.json({
    records: currentRecords,
    total: currentRecords.length,
    lastUpdated: new Date().toISOString(),
  });
});

// Update or create single record
app.post('/api/drrce/record', (req: Request, res: Response) => {
  const incoming: DranefRecord = req.body;
  if (!incoming.annee || !incoming.dranef) {
    res.status(400).json({ error: 'Année et DRANEF sont requis' });
    return;
  }

  const qteReceptionnee = Number(incoming.qteReceptionnee) || 0;
  const qteDistribueeRegulier = Number(incoming.qteDistribueeRegulier) || 0;
  const qteDistribueeSubvention = Number(incoming.qteDistribueeSubvention) || 0;
  incoming.qteRestante = Math.max(0, qteReceptionnee - (qteDistribueeRegulier + qteDistribueeSubvention));

  const existingIndex = currentRecords.findIndex(
    (r) => r.id === incoming.id || (r.annee === incoming.annee && r.dranef === incoming.dranef)
  );

  if (existingIndex >= 0) {
    currentRecords[existingIndex] = {
      ...currentRecords[existingIndex],
      ...incoming,
      lastUpdated: new Date().toISOString(),
    };
  } else {
    incoming.id = incoming.id || `record-${Date.now()}`;
    incoming.lastUpdated = new Date().toISOString();
    currentRecords.unshift(incoming);
  }

  persistRecords();
  res.json({ success: true, record: incoming });
});

// Clear all receptions immediately (e.g. after deletion in EspoCRM)
app.post('/api/drrce/clear-receptions', (_req: Request, res: Response) => {
  cachedPvAudit = [];
  currentRecords = currentRecords.map((r) => ({
    ...r,
    qteReceptionnee: 0,
    qteRestante: 0,
    notes: 'Réceptions réinitialisées à 0 (Bons de réception supprimés dans EspoCRM).',
    lastUpdated: new Date().toISOString(),
  }));
  persistRecords();
  res.json({ success: true, message: 'Toutes les réceptions ont été remises à 0', records: currentRecords });
});

// Clear all distributions immediately (e.g. after deletion in EspoCRM)
app.post('/api/drrce/clear-distributions', (_req: Request, res: Response) => {
  cachedDistributionAudit = [];
  currentRecords = currentRecords.map((r) => ({
    ...r,
    qteDistribueeRegulier: 0,
    qteDistribueeSubvention: 0,
    qteRestante: r.qteReceptionnee || 0,
    lastUpdated: new Date().toISOString(),
  }));
  persistRecords();
  res.json({ success: true, message: 'Toutes les distributions ont été remises à 0', records: currentRecords });
});

// Delete a record
app.delete('/api/drrce/record/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  currentRecords = currentRecords.filter((r) => r.id !== id);
  persistRecords();
  res.json({ success: true, remaining: currentRecords.length });
});

// Reset records to default baseline
app.post('/api/drrce/reset', (_req: Request, res: Response) => {
  currentRecords = [...INITIAL_ANEF_RECORDS];
  persistRecords();
  res.json({ success: true, records: currentRecords });
});

// ============================================================
// Activité Péréquation Définitive & Stock Restant avant Épuisement
// ============================================================
let cachedStockPereqData: any = null;
let lastStockPereqFetchMs = 0;
let inFlightStockPereqPromise: Promise<any> | null = null;
const STOCK_PEREQ_CACHE_TTL_MS = 30000;

function loadCachedStockPereq() {
  if (cachedStockPereqData) return cachedStockPereqData;
  for (const filePath of [WRITABLE_STOCK_PEREQ_FILE, BUNDLED_STOCK_PEREQ_FILE]) {
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        if (parsed && Array.isArray(parsed.dranefs) && Array.isArray(parsed.lots)) {
          cachedStockPereqData = parsed;
          return cachedStockPereqData;
        }
      } catch (_e) {}
    }
  }
  return null;
}

function persistStockPereqCache(payload: any) {
  try {
    if (!fs.existsSync(WRITABLE_DATA_DIR)) fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
    fs.writeFileSync(WRITABLE_STOCK_PEREQ_FILE, JSON.stringify(payload, null, 2));
  } catch (_e) {}
}

async function buildStockPerequationActivityFromDrrce() {
  if (inFlightStockPereqPromise) return inFlightStockPereqPromise;

  inFlightStockPereqPromise = (async () => {
    try {
      const [stocks, pfList, pfLines, peps] = await Promise.all([
        fetchAllDrrce('/api/v1/CStockEssence', 15000),
        fetchAllDrrce('/api/v1/CPerequationFinale', 12000),
        fetchAllDrrce('/api/v1/CPerequationFinaleLigne', 15000),
        fetchAllDrrce('/api/v1/Pepiniere', 10000),
      ]);

      const pepMap: Record<string, any> = {};
      peps.forEach((p: any) => {
        if (p.id) pepMap[p.id] = p;
        if (p.name) pepMap[p.name] = p;
      });

      const pfMap: Record<string, any> = {};
      pfList.forEach((pf: any) => {
        if (!pf.deleted) pfMap[pf.id] = pf;
      });

      const stockMap: Record<string, any> = {};
      stocks.forEach((s: any) => {
        if (!s.deleted) stockMap[s.id] = s;
      });

      // Aggregate active CPerequationFinaleLigne by stock lot AND by recipient DRANEF
      const allocByStock: Record<
        string,
        {
          qteAllouee: number;
          nbLignes: number;
          beneficiaires: Set<string>;
          lastActivityAt: string | null;
          byBeneficiaire: Record<string, { qte: number; nbLignes: number; dossierCode: string; lastActivityAt: string | null }>;
        }
      > = {};

      const pfByDranef: Record<
        string,
        {
          dossierId: string;
          dossierCode: string;
          dossierEtat: string;
          campagne: string;
          lignesTotal: number;
          lignesAllouees: number;
          besoinPF: number;
          qteManquantePF: number;
          totalAllouePF: number;
          stockAllouePropre: number;
          stockAlloueInterRecu: number;
          lotsMobilisesAnterieurs: Set<string>;
          lastActivityAt: string | null;
        }
      > = {};

      // Seed PF headers for canonical DRANEFs
      Object.values(pfMap).forEach((pf: any) => {
        const dranef = canonicalizeDranef(pf.dRANEFName);
        if (!dranef || dranef === 'Autre') return;
        const camp = String(pf.programmeName || 'CP-2026').replace(/^CP-/i, '').trim() || '2026';
        const existing = pfByDranef[dranef];
        if (!existing || (pf.modifiedAt || '') > (existing.lastActivityAt || '')) {
          pfByDranef[dranef] = {
            dossierId: pf.id,
            dossierCode: pf.code || '',
            dossierEtat: pf.etat || 'draft',
            campagne: camp,
            lignesTotal: existing?.lignesTotal || 0,
            lignesAllouees: existing?.lignesAllouees || 0,
            besoinPF: existing?.besoinPF || 0,
            qteManquantePF: existing?.qteManquantePF || 0,
            totalAllouePF: existing?.totalAllouePF || 0,
            stockAllouePropre: existing?.stockAllouePropre || 0,
            stockAlloueInterRecu: existing?.stockAlloueInterRecu || 0,
            lotsMobilisesAnterieurs: existing?.lotsMobilisesAnterieurs || new Set<string>(),
            lastActivityAt: pf.modifiedAt || pf.createdAt || null,
          };
        }
      });

      pfLines.forEach((l: any) => {
        if (l.deleted) return;
        const pf = pfMap[l.cPerequationFinaleId];
        if (!pf) return;

        const benefDranef = canonicalizeDranef(pf.dRANEFName || l.dRANEFName);
        if (!benefDranef || benefDranef === 'Autre') return;
        const pfCamp = String(pf.programmeName || 'CP-2026').replace(/^CP-/i, '').trim() || '2026';

        if (!pfByDranef[benefDranef]) {
          pfByDranef[benefDranef] = {
            dossierId: pf.id,
            dossierCode: pf.code || '',
            dossierEtat: pf.etat || 'draft',
            campagne: pfCamp,
            lignesTotal: 0,
            lignesAllouees: 0,
            besoinPF: 0,
            qteManquantePF: 0,
            totalAllouePF: 0,
            stockAllouePropre: 0,
            stockAlloueInterRecu: 0,
            lotsMobilisesAnterieurs: new Set<string>(),
            lastActivityAt: pf.modifiedAt || pf.createdAt || null,
          };
        }

        const pStat = pfByDranef[benefDranef];
        const qBesoin = Number(l.qteBesoinReel ?? l.qteBesoinInitial) || 0;
        const qAlloue = Number(l.qteAllouee) || 0;
        const qManquant = Number(l.qteManquanteApresPerequation) || 0;
        const modAt = l.modifiedAt || l.createdAt || null;

        pStat.lignesTotal++;
        pStat.besoinPF += qBesoin;
        pStat.qteManquantePF += qManquant;
        if (modAt && (!pStat.lastActivityAt || modAt > pStat.lastActivityAt)) {
          pStat.lastActivityAt = modAt;
        }

        if (qAlloue > 0) {
          pStat.lignesAllouees++;
          pStat.totalAllouePF += qAlloue;

          const st = l.cStockEssenceId ? stockMap[l.cStockEssenceId] : null;
          if (st) {
            const stPep = pepMap[st.pepiniereId] || pepMap[st.pepiniereName];
            const ownerDranef = canonicalizeDranef(stPep?.dRANEF || stPep?.dRANEFName || '');
            const stCamp = String(st.programmeName || '').replace(/^CP-/i, '').trim();

            if (ownerDranef && ownerDranef !== 'Autre' && ownerDranef !== benefDranef) {
              pStat.stockAlloueInterRecu += qAlloue;
            } else {
              pStat.stockAllouePropre += qAlloue;
            }
            if (stCamp && stCamp !== pfCamp) {
              pStat.lotsMobilisesAnterieurs.add(st.id);
            }

            if (!allocByStock[st.id]) {
              allocByStock[st.id] = {
                qteAllouee: 0,
                nbLignes: 0,
                beneficiaires: new Set<string>(),
                lastActivityAt: null,
                byBeneficiaire: {},
              };
            }
            const a = allocByStock[st.id];
            a.qteAllouee += qAlloue;
            a.nbLignes++;
            a.beneficiaires.add(benefDranef);
            if (modAt && (!a.lastActivityAt || modAt > a.lastActivityAt)) {
              a.lastActivityAt = modAt;
            }
            if (!a.byBeneficiaire[benefDranef]) {
              a.byBeneficiaire[benefDranef] = {
                qte: 0,
                nbLignes: 0,
                dossierCode: pf.code || '',
                lastActivityAt: null,
              };
            }
            a.byBeneficiaire[benefDranef].qte += qAlloue;
            a.byBeneficiaire[benefDranef].nbLignes++;
            if (modAt && (!a.byBeneficiaire[benefDranef].lastActivityAt || modAt > a.byBeneficiaire[benefDranef].lastActivityAt!)) {
              a.byBeneficiaire[benefDranef].lastActivityAt = modAt;
            }
          } else {
            pStat.stockAllouePropre += qAlloue;
          }
        }
      });

      // Build clean Stock Lot rows: keep CP-2026 lots with physical stock or PF allocation,
      // plus any older-campaign lot mobilized in PF or with qteReserveeDefinitive > 0.
      // Also build tcdLots containing ALL CP-2026 supply market lots (including qteReceptionnee === 0)
      // plus mobilized older-campaign lots so "qté restante / réception" matches EspoCRM exactly.
      const lots: any[] = [];
      const tcdLots: any[] = [];
      const interDranefFlows: any[] = [];
      const campagnesSet = new Set<string>();
      const interCedeByDranef: Record<string, number> = {};

      Object.values(stockMap).forEach((s: any) => {
        const qNot = Number(s.qteNotifiee) || 0;
        const rec = Number(s.qteReceptionnee) || 0;
        const resEspo = Number(s.qteReservee) || 0;
        const resDef = Number(s.qteReserveeDefinitive) || 0;
        const liv = (Number(s.qteLivree) || 0) + (Number(s.qteLivreeSubvention) || 0);
        const alloc = allocByStock[s.id];
        const pfAlloue = alloc ? alloc.qteAllouee : 0;
        const camp = String(s.programmeName || '').replace(/^CP-/i, '').trim() || 'Inconnu';

        const isCurrentCamp = camp === '2026';
        const isRelevantTcd = (isCurrentCamp && (qNot > 0 || rec > 0 || pfAlloue > 0 || resDef > 0)) || pfAlloue > 0 || resDef > 0;
        if (isRelevantTcd) {
          const pepTcd = pepMap[s.pepiniereId] || pepMap[s.pepiniereName];
          const dranefTcd = canonicalizeDranef(pepTcd?.dRANEF || pepTcd?.dRANEFName || '');
          const marcheRaw = String(s.cMarchePlantName || 'Sans marché').trim();
          const marcheNorm = marcheRaw.replace(/^M\s+/i, '').replace(/\s+/g, '').toUpperCase();
          // Terminated supply markets: no future reception expected
          const isResilie = marcheNorm === '01/2026/DRANEF-BMK';
          const restePerequation = Math.max(0, rec - pfAlloue);
          const resteReception = isResilie ? 0 : Math.max(0, qNot - rec);
          tcdLots.push({
            id: s.id,
            identifiantStock: s.identifiantStock || s.code || s.name || s.id,
            campagne: camp,
            type: s.type || 'PR',
            dranefOwner: dranefTcd,
            pepiniere: s.pepiniereName || pepTcd?.name || 'Non spécifiée',
            essence: s.essenceName || 'Essence forestière',
            marche: marcheRaw,
            qteNotifiee: qNot,
            qteReceptionnee: rec,
            qteAlloueePF: pfAlloue,
            qteLivree: liv,
            restePerequation,
            resteReception,
            sommeRestante: restePerequation + resteReception,
            isResilie,
            statutMarche: isResilie ? 'Résilié' : 'Actif',
            nbLignesPF: alloc ? alloc.nbLignes : 0,
            lastActivityAt: alloc?.lastActivityAt || s.modifiedAt || null,
          });
        }

        const isRelevant = (isCurrentCamp && (rec > 0 || pfAlloue > 0 || resDef > 0)) || pfAlloue > 0 || resDef > 0;
        if (!isRelevant) return;

        campagnesSet.add(camp);

        const pep = pepMap[s.pepiniereId] || pepMap[s.pepiniereName];
        const dranefOwner = canonicalizeDranef(pep?.dRANEF || pep?.dRANEFName || '');
        const stockRestant = Math.max(0, rec - pfAlloue);
        const tauxConsommation = rec > 0 ? Math.min(100, (pfAlloue / rec) * 100) : 0;

        let lotStatus: 'epuise' | 'critique' | 'en_cours' | 'intact' = 'intact';
        if (rec > 0 && stockRestant === 0) {
          lotStatus = 'epuise';
        } else if (pfAlloue > 0 && rec > 0 && tauxConsommation >= 85) {
          lotStatus = 'critique';
        } else if (pfAlloue > 0) {
          lotStatus = 'en_cours';
        } else {
          lotStatus = 'intact';
        }

        const benefs = alloc ? Array.from(alloc.beneficiaires).sort() : [];
        const isInterDranef = benefs.some((b) => b !== dranefOwner);

        lots.push({
          id: s.id,
          identifiantStock: s.identifiantStock || s.code || s.name || s.id,
          campagne: camp,
          type: s.type || 'PR',
          dranefOwner,
          pepiniere: s.pepiniereName || pep?.name || 'Non spécifiée',
          essence: s.essenceName || 'Essence forestière',
          marche: s.cMarchePlantName || '-',
          qteNotifiee: Number(s.qteNotifiee) || 0,
          qteReceptionnee: rec,
          qteAlloueePF: pfAlloue,
          qteReserveeEspo: resEspo,
          qteReserveeDefinitive: resDef,
          qteLivree: liv,
          stockRestant,
          tauxConsommation: Number(tauxConsommation.toFixed(1)),
          lotStatus,
          nbLignesPF: alloc ? alloc.nbLignes : 0,
          beneficiaires: benefs,
          isInterDranef,
          lastActivityAt: alloc?.lastActivityAt || s.modifiedAt || null,
        });

        if (alloc) {
          Object.entries(alloc.byBeneficiaire).forEach(([benefDranef, info]) => {
            if (dranefOwner && dranefOwner !== 'Autre' && benefDranef !== dranefOwner) {
              interCedeByDranef[dranefOwner] = (interCedeByDranef[dranefOwner] || 0) + info.qte;
              interDranefFlows.push({
                stockId: s.id,
                identifiantStock: s.identifiantStock || s.code || s.name || s.id,
                campagne: camp,
                essence: s.essenceName || 'Essence forestière',
                pepiniere: s.pepiniereName || pep?.name || 'Non spécifiée',
                dranefSource: dranefOwner,
                dranefBeneficiaire: benefDranef,
                dossierCode: info.dossierCode,
                qteAllouee: info.qte,
                qteReceptionneeLot: rec,
                stockRestantLot: stockRestant,
                qteReserveeDefinitiveLot: resDef,
                nbLignes: info.nbLignes,
                lastActivityAt: info.lastActivityAt,
              });
            }
          });
        }
      });

      lots.sort((a, b) => {
        if (a.isInterDranef !== b.isInterDranef) return a.isInterDranef ? -1 : 1;
        if (b.qteAlloueePF !== a.qteAlloueePF) return b.qteAlloueePF - a.qteAlloueePF;
        return b.stockRestant - a.stockRestant;
      });
      interDranefFlows.sort((a, b) => b.qteAllouee - a.qteAllouee);

      // Build canonical 12-DRANEF activity summary
      const dranefs = CANONICAL_DRANEFS.map((dranef) => {
        const pf = pfByDranef[dranef];
        const ownedLots = lots.filter((l) => l.dranefOwner === dranef);

        const stockReceptionne = ownedLots.reduce((s, l) => s + l.qteReceptionnee, 0);
        const totalAlloueOnOwned = ownedLots.reduce((s, l) => s + l.qteAlloueePF, 0);
        const stockRestantAvantEpuisement = ownedLots.reduce((s, l) => s + l.stockRestant, 0);
        const qteReserveeDefinitive = ownedLots.reduce((s, l) => s + l.qteReserveeDefinitive, 0);
        const qteLivree = ownedLots.reduce((s, l) => s + l.qteLivree, 0);

        const lotsEpuises = ownedLots.filter((l) => l.lotStatus === 'epuise').length;
        const lotsCritiques = ownedLots.filter((l) => l.lotStatus === 'critique').length;
        const lotsEnCours = ownedLots.filter((l) => l.lotStatus === 'en_cours').length;
        const lotsIntacts = ownedLots.filter((l) => l.lotStatus === 'intact').length;

        const totalAllouePF = pf?.totalAllouePF || 0;
        const besoinPF = pf?.besoinPF || 0;
        const tauxCouvertureBesoin = besoinPF > 0 ? Math.min(100, (totalAllouePF / besoinPF) * 100) : 0;
        const tauxConsommationStock = stockReceptionne > 0 ? Math.min(100, (totalAlloueOnOwned / stockReceptionne) * 100) : 0;

        let workStatus: 'actif_valide' | 'actif_en_cours' | 'demarrage_minimal' | 'non_demarre' = 'non_demarre';
        if (totalAllouePF > 0) {
          if (pf?.dossierEtat === 'validé') {
            workStatus = 'actif_valide';
          } else if (tauxConsommationStock < 2 && totalAllouePF < 10000) {
            workStatus = 'demarrage_minimal';
          } else {
            workStatus = 'actif_en_cours';
          }
        }

        return {
          dranef,
          dossierId: pf?.dossierId || null,
          dossierCode: pf?.dossierCode || null,
          dossierEtat: pf?.dossierEtat || null,
          campagne: pf?.campagne || '2026',
          workStatus,
          lignesTotal: pf?.lignesTotal || 0,
          lignesAllouees: pf?.lignesAllouees || 0,
          besoinPF,
          qteManquantePF: pf?.qteManquantePF || 0,
          tauxCouvertureBesoin: Number(tauxCouvertureBesoin.toFixed(1)),
          stockReceptionne,
          stockAllouePropre: pf?.stockAllouePropre || 0,
          stockAlloueInterRecu: pf?.stockAlloueInterRecu || 0,
          stockAlloueInterCede: interCedeByDranef[dranef] || 0,
          totalAllouePF,
          qteReserveeDefinitive,
          qteLivree,
          stockRestantAvantEpuisement,
          tauxConsommationStock: Number(tauxConsommationStock.toFixed(1)),
          lotsTotal: ownedLots.length,
          lotsEpuises,
          lotsCritiques,
          lotsEnCours,
          lotsIntacts,
          lotsMobilisesAnterieurs: pf ? pf.lotsMobilisesAnterieurs.size : 0,
          lastActivityAt: pf?.lastActivityAt || null,
        };
      });

      const statusRank: Record<string, number> = {
        actif_valide: 0,
        actif_en_cours: 1,
        demarrage_minimal: 2,
        non_demarre: 3,
      };
      dranefs.sort((a, b) => {
        if (statusRank[a.workStatus] !== statusRank[b.workStatus]) {
          return statusRank[a.workStatus] - statusRank[b.workStatus];
        }
        return b.totalAllouePF - a.totalAllouePF;
      });

      const totalStockReceptionne = lots.reduce((s, l) => s + l.qteReceptionnee, 0);
      const totalAllouePF = dranefs.reduce((s, d) => s + d.totalAllouePF, 0);
      const totalStockRestant = lots.reduce((s, l) => s + l.stockRestant, 0);
      const totalReserveeDefinitive = lots.reduce((s, l) => s + l.qteReserveeDefinitive, 0);
      const totalLivree = lots.reduce((s, l) => s + l.qteLivree, 0);
      const totalAlloueInterDranef = interDranefFlows.reduce((s, f) => s + f.qteAllouee, 0);

      const payload = {
        success: true,
        source: 'drrce_live',
        lastUpdated: new Date().toISOString(),
        dranefs,
        lots,
        tcdLots: tcdLots.sort((a, b) => a.essence.localeCompare(b.essence, 'fr') || b.qteNotifiee - a.qteNotifiee),
        interDranefFlows,
        summary: {
          totalDranefs: dranefs.length,
          dranefsActives: dranefs.filter((d) => d.totalAllouePF > 0).length,
          dranefsValidees: dranefs.filter((d) => d.workStatus === 'actif_valide').length,
          dranefsEnCours: dranefs.filter((d) => d.workStatus === 'actif_en_cours').length,
          dranefsMinimales: dranefs.filter((d) => d.workStatus === 'demarrage_minimal').length,
          dranefsNonDemarrees: dranefs.filter((d) => d.workStatus === 'non_demarre').length,
          totalStockReceptionne,
          totalAllouePF,
          totalAlloueInterDranef,
          totalReserveeDefinitive,
          totalLivree,
          totalStockRestant,
          tauxConsommationGlobal:
            totalStockReceptionne > 0 ? Number(((totalAllouePF / totalStockReceptionne) * 100).toFixed(1)) : 0,
          totalLots: lots.length,
          lotsEpuises: lots.filter((l) => l.lotStatus === 'epuise').length,
          lotsCritiques: lots.filter((l) => l.lotStatus === 'critique').length,
          lotsEnCours: lots.filter((l) => l.lotStatus === 'en_cours').length,
          lotsIntacts: lots.filter((l) => l.lotStatus === 'intact').length,
          campagnesDisponibles: Array.from(campagnesSet).sort().reverse(),
        },
      };

      cachedStockPereqData = payload;
      lastStockPereqFetchMs = Date.now();
      persistStockPereqCache(payload);
      return payload;
    } finally {
      inFlightStockPereqPromise = null;
    }
  })();

  return inFlightStockPereqPromise;
}

app.get('/api/drrce/stock-perequation', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === 'true';
  try {
    const now = Date.now();
    if (!forceRefresh && cachedStockPereqData && now - lastStockPereqFetchMs < STOCK_PEREQ_CACHE_TTL_MS) {
      res.json(cachedStockPereqData);
      return;
    }
    const fresh = await buildStockPerequationActivityFromDrrce();
    res.json(fresh);
  } catch (err) {
    const cached = loadCachedStockPereq();
    if (cached) {
      res.json({ ...cached, source: 'cache' });
      return;
    }
    res.status(502).json({ success: false, message: 'Impossible de charger les données de stock Péréquation Définitive.' });
  }
});

app.post('/api/drrce/stock-perequation/sync', async (_req: Request, res: Response) => {
  try {
    const fresh = await buildStockPerequationActivityFromDrrce();
    res.json(fresh);
  } catch (_err) {
    res.status(502).json({ success: false, message: 'Échec de synchronisation du stock Péréquation Définitive.' });
  }
});

app.get('/api/drrce/tcd-essences', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === 'true';
  try {
    const now = Date.now();
    if (
      !forceRefresh &&
      cachedStockPereqData &&
      Array.isArray(cachedStockPereqData.tcdLots) &&
      now - lastStockPereqFetchMs < STOCK_PEREQ_CACHE_TTL_MS
    ) {
      res.json({
        success: true,
        source: cachedStockPereqData.source,
        lastUpdated: cachedStockPereqData.lastUpdated,
        tcdLots: cachedStockPereqData.tcdLots,
      });
      return;
    }
    const fresh = await buildStockPerequationActivityFromDrrce();
    res.json({
      success: true,
      source: fresh.source,
      lastUpdated: fresh.lastUpdated,
      tcdLots: fresh.tcdLots || [],
    });
  } catch (_err) {
    const cached = loadCachedStockPereq();
    if (cached && Array.isArray(cached.tcdLots)) {
      res.json({
        success: true,
        source: 'cache',
        lastUpdated: cached.lastUpdated,
        tcdLots: cached.tcdLots,
      });
      return;
    }
    res.status(502).json({ success: false, message: 'Impossible de charger les données TCD par essence.' });
  }
});

// Audit cache for Programme Régional (Besoin Initial & Ajusté) and Ordres de Service (Besoin Notifié)
let cachedBesoinsAudit: {
  progStats: Record<string, { annee: string; dranef: string; etat: string; linesCount: number; besoinInitial: number; besoinAjuste: number; qteSubvention: number }>;
  notifStats: Record<string, { annee: string; dranef: string; osCount: number; linesCount: number; qteNotifiee: number; osDetails: { id: string; name: string; marche: string; dateOS: string; qte: number }[] }>;
  meta: {
    activeProgHeaders: number;
    activeProgLines: number;
    excludedOrphanProgLines: number;
    activeNotifOs: number;
    excludedDeletedMarcheOs: number;
    excludedNonProgOs: number;
    activeNotifLines: number;
    updatedAt: string;
  };
} | null = null;

async function buildProgrammesAndNotificationsAudit() {
  try {
    const [progs, progLines, marches, osList, osEspeces, pepList] = await Promise.all([
      fetchAllDrrce('/api/v1/CProgrammeRgionalBesoinsEnPlants', 12000),
      fetchAllDrrce('/api/v1/CCProgrammeRgionalBesoinsEnPlantsLigne', 15000),
      fetchAllDrrce('/api/v1/CCMarchePlant', 10000),
      fetchAllDrrce('/api/v1/CCOrdreDeServicePlants', 12000),
      fetchAllDrrce('/api/v1/CCCOrdreDeServicePlantsEspeces', 15000),
      fetchAllDrrce('/api/v1/Pepiniere', 10000),
    ]);

    const pepMap: Record<string, any> = {};
    pepList.forEach((p: any) => {
      if (p.id) pepMap[p.id] = p;
      if (p.name) pepMap[p.name] = p;
    });

    // 1. Official Regional Programme (Besoin Initial & Besoin Ajusté) — exclude deleted headers & orphan lines
    const activeProgMap: Record<string, any> = {};
    progs.forEach((p: any) => {
      if (!p.deleted) activeProgMap[p.id] = p;
    });

    const progStats: Record<string, { annee: string; dranef: string; etat: string; linesCount: number; besoinInitial: number; besoinAjuste: number; qteSubvention: number }> = {};
    let activeProgLines = 0;
    let excludedOrphanProgLines = 0;

    progLines.forEach((l: any) => {
      if (l.deleted) return;
      const parent = activeProgMap[l.cProgrammeRgionalBesoinsEnPlantsId];
      if (!parent) {
        excludedOrphanProgLines++;
        return;
      }
      const rawDranef = parent.dRANEFName || l.dRANEFName;
      if (!rawDranef) return;
      const dranef = canonicalizeDranef(rawDranef);
      const annee = String(parent.programmeName || '').replace(/^CP-/i, '').trim();
      if (!annee) return;

      activeProgLines++;
      const key = `${annee}|${normalizeDranefKey(dranef)}`;
      if (!progStats[key]) {
        progStats[key] = {
          annee,
          dranef,
          etat: parent.etat || 'draft',
          linesCount: 0,
          besoinInitial: 0,
          besoinAjuste: 0,
          qteSubvention: 0,
        };
      }
      // Strict EspoCRM fields: do NOT substitute qtebesoinsTotal when qteAjustee is 0 or null
      // (EspoCRM uses explicit 0 for cancellations and null + separate replacement row for adjustments)
      progStats[key].besoinInitial += Number(l.qtebesoinsTotal) || 0;
      progStats[key].besoinAjuste += Number(l.qteAjustee) || 0;
      progStats[key].qteSubvention += Number(l.qtesubvention) || 0;
      progStats[key].linesCount++;
    });

    // 2. Official Ordres de Service (Besoin Notifié) — exclude deleted markets & non-programme OS types
    const activeMarcheMap: Record<string, any> = {};
    marches.forEach((m: any) => {
      if (!m.deleted) activeMarcheMap[m.id] = m;
    });

    const activeOsMap: Record<string, any> = {};
    let excludedDeletedMarcheOs = 0;
    let excludedNonProgOs = 0;

    osList.forEach((o: any) => {
      if (o.deleted) return;
      if (o.cCMarchePlantId && !activeMarcheMap[o.cCMarchePlantId]) {
        excludedDeletedMarcheOs++;
        return;
      }
      const osType = String(o.type || '').toLowerCase();
      if (!osType.includes('notification du programme')) {
        excludedNonProgOs++;
        return;
      }
      activeOsMap[o.id] = o;
    });

    const notifStats: Record<string, { annee: string; dranef: string; osCount: number; linesCount: number; qteNotifiee: number; osDetails: { id: string; name: string; marche: string; dateOS: string; qte: number }[] }> = {};
    const seenOsByKey: Record<string, Set<string>> = {};
    const osQtyByKey: Record<string, Record<string, { id: string; name: string; marche: string; dateOS: string; qte: number }>> = {};
    let activeNotifLines = 0;

    osEspeces.forEach((e: any) => {
      if (e.deleted) return;
      const os = activeOsMap[e.cCOrdreDeServicePlantsId];
      if (!os) return;
      const annee = String(os.programmeName || '').replace(/^CP-/i, '').trim();
      if (!annee) return;

      const pep = pepMap[e.pepiniereId] || pepMap[e.pepiniereName];
      const dranefRaw = pep?.dRANEF || pep?.dRANEFName || '';
      if (!dranefRaw) return;
      const dranef = canonicalizeDranef(dranefRaw);
      const qte = Number(e.qte) || 0;
      if (qte === 0) return;

      activeNotifLines++;
      const key = `${annee}|${normalizeDranefKey(dranef)}`;
      if (!notifStats[key]) {
        notifStats[key] = { annee, dranef, osCount: 0, linesCount: 0, qteNotifiee: 0, osDetails: [] };
        seenOsByKey[key] = new Set();
        osQtyByKey[key] = {};
      }
      notifStats[key].qteNotifiee += qte;
      notifStats[key].linesCount++;
      seenOsByKey[key].add(os.id);
      if (!osQtyByKey[key][os.id]) {
        osQtyByKey[key][os.id] = {
          id: os.id,
          name: os.name || '',
          marche: os.cCMarchePlantName || '',
          dateOS: os.dateOS || '',
          qte: 0,
        };
      }
      osQtyByKey[key][os.id].qte += qte;
    });

    Object.keys(notifStats).forEach((key) => {
      notifStats[key].osCount = seenOsByKey[key].size;
      notifStats[key].osDetails = Object.values(osQtyByKey[key]).sort((a, b) => (a.dateOS || '').localeCompare(b.dateOS || ''));
    });

    cachedBesoinsAudit = {
      progStats,
      notifStats,
      meta: {
        activeProgHeaders: Object.keys(activeProgMap).length,
        activeProgLines,
        excludedOrphanProgLines,
        activeNotifOs: Object.keys(activeOsMap).length,
        excludedDeletedMarcheOs,
        excludedNonProgOs,
        activeNotifLines,
        updatedAt: new Date().toISOString(),
      },
    };
    return cachedBesoinsAudit;
  } catch (err) {
    console.error('Error building programmes & notifications audit:', err);
    return cachedBesoinsAudit;
  }
}

app.get('/api/drrce/besoins-audit', async (req: Request, res: Response) => {
  if (!cachedBesoinsAudit || req.query.refresh === 'true') {
    await buildProgrammesAndNotificationsAudit();
  }
  res.json(cachedBesoinsAudit || { progStats: {}, notifStats: {}, meta: null });
});

// Helper: apply live Programme Régional, Ordres de Service, Reception & Distribution totals to currentRecords using normalized DRANEF keys
function applyAuditsToRecords(
  pvAudit: any[],
  distAudit: any[],
  options: {
    progStats?: Record<string, { besoinInitial: number; besoinAjuste: number; linesCount: number }>;
    notifStats?: Record<string, { qteNotifiee: number; osCount: number }>;
    updateBesoins?: boolean;
    persist?: boolean;
  } = {}
) {
  const { progStats, notifStats, updateBesoins = false, persist = true } = options;

  // Build physical reception sums keyed by `${annee}|${normalizeDranefKey(dranef)}`
  const liveReceptionMap: Record<string, { physiqueValidee: number; physiqueTotale: number; prevue: number }> = {};
  pvAudit.forEach((pv) => {
    const key = `${pv.annee}|${normalizeDranefKey(pv.dranef)}`;
    if (!liveReceptionMap[key]) {
      liveReceptionMap[key] = { physiqueValidee: 0, physiqueTotale: 0, prevue: 0 };
    }
    if (String(pv.etatBon || '').toLowerCase() === 'validé') {
      liveReceptionMap[key].physiqueValidee += Number(pv.qteLivreePhysique) || 0;
    }
    liveReceptionMap[key].physiqueTotale += Number(pv.qteLivreePhysique) || 0;
    liveReceptionMap[key].prevue += Number(pv.qtePrevue) || 0;
  });

  // Build distribution sums keyed by `${annee}|${normalizeDranefKey(dranef)}`
  const liveDistributionMap: Record<string, { regulier: number; subvention: number; count: number }> = {};
  distAudit.forEach((d) => {
    const key = `${d.annee}|${normalizeDranefKey(d.dranef)}`;
    if (!liveDistributionMap[key]) {
      liveDistributionMap[key] = { regulier: 0, subvention: 0, count: 0 };
    }
    const q = Number(d.qteSortie || d.qteRecue) || 0;
    if (d.typeProgramme === 'Subvention') {
      liveDistributionMap[key].subvention += q;
    } else {
      liveDistributionMap[key].regulier += q;
    }
    liveDistributionMap[key].count++;
  });

  const hasProgData = !!progStats && Object.keys(progStats).length > 0;
  const hasNotifData = !!notifStats && Object.keys(notifStats).length > 0;
  const nowIso = new Date().toISOString();

  currentRecords = currentRecords.map((r) => {
    const targetDranefKey = normalizeDranefKey(r.dranef);
    const normKey = `${r.annee}|${targetDranefKey}`;
    const rec = liveReceptionMap[normKey];
    const dist = liveDistributionMap[normKey];

    const updated = { ...r };

    if (updateBesoins) {
      if (hasProgData) {
        const prog = progStats![normKey];
        updated.besoinInitial = prog ? prog.besoinInitial : 0;
        updated.besoinAjuste = prog ? prog.besoinAjuste : 0;
        updated.source = 'drrce_live';
        updated.lastUpdated = nowIso;
      }
      if (hasNotifData) {
        const notif = notifStats![normKey];
        updated.besoinNotifie = notif ? notif.qteNotifiee : 0;
        updated.source = 'drrce_live';
        updated.lastUpdated = nowIso;
      }
    }

    // Receptions: reflect exact active validated count (using normalized DRANEF key)
    if (pvAudit.length === 0) {
      if (updateBesoins) updated.qteReceptionnee = 0;
    } else if (rec) {
      updated.qteReceptionnee = rec.physiqueValidee;
      updated.lastUpdated = nowIso;
    } else {
      updated.qteReceptionnee = 0;
    }

    // Distributions & Enlèvements: reflect exact active count (using normalized DRANEF key)
    if (distAudit.length === 0) {
      if (updateBesoins) {
        updated.qteDistribueeRegulier = 0;
        updated.qteDistribueeSubvention = 0;
      }
    } else if (dist && dist.count > 0) {
      updated.qteDistribueeRegulier = dist.regulier;
      updated.qteDistribueeSubvention = dist.subvention;
      updated.lastUpdated = nowIso;
    } else {
      updated.qteDistribueeRegulier = 0;
      updated.qteDistribueeSubvention = 0;
    }

    // Strict formula for non-distributed stock
    const qRec = updated.qteReceptionnee || 0;
    const qDist = (updated.qteDistribueeRegulier || 0) + (updated.qteDistribueeSubvention || 0);
    updated.qteRestante = Math.max(0, qRec - qDist);

    return updated;
  });

  if (persist) persistRecords();
}

// Sync from DRRCE live server with exact integrity across Programmes, OS Notifications, Receptions, and Distributions
app.post('/api/drrce/sync', async (_req: Request, res: Response) => {
  try {
    const [besoinsAudit, pvAudit, distAudit] = await Promise.all([
      buildProgrammesAndNotificationsAudit(),
      buildReceptionAudit(),
      buildDistributionAudit(),
    ]);

    if (!besoinsAudit || Object.keys(besoinsAudit.progStats).length === 0) {
      res.json({
        success: false,
        message: 'Synchronisation partielle: données locales conservées.',
        records: currentRecords,
      });
      return;
    }

    applyAuditsToRecords(pvAudit, distAudit, {
      progStats: besoinsAudit.progStats,
      notifStats: besoinsAudit.notifStats,
      updateBesoins: true,
      persist: true,
    });

    res.json({
      success: true,
      message: `Synchronisation achevée : ${besoinsAudit.meta.activeProgLines} lignes programme régional (${besoinsAudit.meta.excludedOrphanProgLines} orphelines exclues), ${besoinsAudit.meta.activeNotifOs} OS de notification, ${pvAudit.length} PV de réception actifs, ${distAudit.length} lignes de distribution actives.`,
      records: currentRecords,
    });
  } catch (err: any) {
    console.error('Error during DRRCE sync:', err);
    res.json({
      success: false,
      message: `Serveur DRRCE temporairement indisponible (${err.message || 'Délai d\'attente'}). Les données certifiées locales restent actives.`,
      records: currentRecords,
    });
  }
});

// Proxy route to inspect raw EspoCRM scopes
app.get('/api/drrce/proxy/:scope', async (req: Request, res: Response) => {
  const { scope } = req.params;
  const qs = new URLSearchParams(req.query as any).toString();
  const endpoint = `/api/v1/${scope}${qs ? '?' + qs : ''}`;
  const result = await fetchDrrce(endpoint);
  res.status(result.status).json(result.data);
});

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', port: PORT, uptime: process.uptime() });
});

// Vite or Static Serving
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    let viteMiddleware: any = null;
    const viteReadyPromise = (async () => {
      const { createServer } = await import('vite');
      const hmrEnabled = process.env.DISABLE_HMR !== 'true';
      const vite = await createServer({
        server: {
          middlewareMode: true,
          hmr: hmrEnabled ? { server: httpServer } : false,
          watch: process.env.DISABLE_HMR === 'true' ? null : {},
        },
        appType: 'spa',
      });
      viteMiddleware = vite.middlewares;
      return vite;
    })();

    viteReadyPromise.catch((err) => {
      console.error('Vite middleware initialization failed:', err);
    });

    app.use(async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        return next();
      }
      try {
        if (!viteMiddleware) {
          await viteReadyPromise;
        }
        return viteMiddleware(req, res, next);
      } catch (err) {
        return next(err);
      }
    });
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
    // Preload audits asynchronously after server is listening & hydrate DG dashboard records
    setTimeout(async () => {
      try {
        const [besoinsAudit, pvAudit, distAudit] = await Promise.all([
          buildProgrammesAndNotificationsAudit(),
          buildReceptionAudit(),
          buildDistributionAudit(),
        ]);
        if (besoinsAudit || pvAudit.length > 0 || distAudit.length > 0) {
          applyAuditsToRecords(pvAudit, distAudit, {
            progStats: besoinsAudit?.progStats,
            notifStats: besoinsAudit?.notifStats,
            updateBesoins: !!besoinsAudit,
            persist: true,
          });
        }
      } catch (err) {
        console.error('Startup audit preload error:', err);
      }
    }, 500);
  });
}

export default app;
export { app };

if (!process.env.VERCEL) {
  startServer();
}
