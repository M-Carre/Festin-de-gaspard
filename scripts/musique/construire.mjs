#!/usr/bin/env node
// Reconstruit public/musique/*.mp3 à partir des enregistrements d'origine
// listés dans src/catalogue-musique.js (champ « urlFichier »).
//
// Pour chaque morceau :
//   1. téléchargement de l'original dans un dossier TEMPORAIRE (jamais dans le dépôt) ;
//   2. découpe (parametres.json), retrait des silences de début et de fin ;
//   3. normalisation de sonie en deux passes (loudnorm, cible -18 LUFS, crête vraie -1,5 dBTP) ;
//   4. fondu d'entrée de 0,3 s, fondu de sortie, encodage MP3 mono 48 kbit/s, 32 kHz ;
//   5. vérification : décodage complet sans erreur (ffmpeg -v error -f null).
//
// Usage :
//   node scripts/musique/construire.mjs                  tout reconstruire
//   node scripts/musique/construire.mjs casse-noisette-valse-des-fleurs   certains morceaux seulement
//   node scripts/musique/construire.mjs --force          refaire aussi les MP3 déjà présents
//   node scripts/musique/construire.mjs --duree          afficher les durées réelles (secondes) des MP3
//
// Prérequis : Node 18+, ffmpeg et ffprobe (avec libmp3lame) dans le PATH.
// Variable d'environnement : MUSIQUE_BRUT (dossier des téléchargements, défaut /tmp/festin-musique/brut).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const RACINE = resolve(ICI, '..', '..');
const SORTIE = join(RACINE, 'public', 'musique');
const BRUT = process.env.MUSIQUE_BRUT || join(tmpdir(), 'festin-musique', 'brut');
const TRAV = join(tmpdir(), 'festin-musique', 'travail');
const USER_AGENT = 'FestinDeGaspardMusicBot/1.0 (https://github.com/M-Carre/Festin-de-gaspard)';

const CIBLE_LUFS = -18;
const CIBLE_CRETE = -1.5;
const DEBIT = '48k';
const FREQUENCE = 32000;
const FONDU_ENTREE = 0.3;
const FONDU_SORTIE_EXTRAIT = 3;
const FONDU_SORTIE_ENTIER = 0.5;
const SEUIL_SILENCE = '-50dB';

const args = process.argv.slice(2);
const force = args.includes('--force');
const modeDuree = args.includes('--duree');
const ids = args.filter((a) => !a.startsWith('--'));

const { MORCEAUX } = await import(pathToFileURL(join(RACINE, 'src', 'catalogue-musique.js')).href);
const parametres = JSON.parse(readFileSync(join(ICI, 'parametres.json'), 'utf8'));

function ffprobeDuree(fichier) {
  const sortie = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', fichier], { encoding: 'utf8' });
  return Number(sortie.trim());
}

if (modeDuree) {
  for (const m of MORCEAUX) {
    const f = join(SORTIE, `${m.id}.mp3`);
    console.log(`${m.id}\t${existsSync(f) ? Math.round(ffprobeDuree(f)) : 'absent'}`);
  }
  process.exit(0);
}

async function telecharger(morceau) {
  const ext = extname(new URL(morceau.urlFichier).pathname) || '.bin';
  const dest = join(BRUT, `${morceau.id}${ext}`);
  if (existsSync(dest) && statSync(dest).size > 0) return dest;
  mkdirSync(BRUT, { recursive: true });
  for (let essai = 1; essai <= 4; essai++) {
    try {
      const rep = await fetch(morceau.urlFichier, { headers: { 'User-Agent': USER_AGENT }, redirect: 'follow' });
      if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
      writeFileSync(dest, Buffer.from(await rep.arrayBuffer()));
      await new Promise((r) => setTimeout(r, 2000));
      return dest;
    } catch (e) {
      console.warn(`  téléchargement ${morceau.id} (essai ${essai}) : ${e.message}`);
      await new Promise((r) => setTimeout(r, 5000 * essai));
    }
  }
  throw new Error(`Impossible de télécharger ${morceau.urlFichier}`);
}

function ffmpeg(argsFfmpeg, opts = {}) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...argsFfmpeg], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.status !== 0) throw new Error(`ffmpeg a échoué : ${r.stderr.slice(-800)}`);
  return r;
}

function filtreDecoupe(p) {
  const f = [];
  if (p.debut || p.fin) {
    const bornes = [];
    if (p.debut) bornes.push(`start=${p.debut}`);
    if (p.fin) bornes.push(`end=${p.fin}`);
    f.push(`atrim=${bornes.join(':')}`, 'asetpts=PTS-STARTPTS');
  }
  const silence = `silenceremove=start_periods=1:start_threshold=${SEUIL_SILENCE}:start_duration=0.05:start_silence=0.05`;
  f.push(silence, 'areverse', silence, 'areverse');
  return f.join(',');
}

function mesurerSonie(wav) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-i', wav, '-af', `loudnorm=I=${CIBLE_LUFS}:TP=${CIBLE_CRETE}:LRA=11:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const m = r.stderr.match(/\{[\s\S]*?"target_offset"[\s\S]*?\}/);
  if (!m) throw new Error(`mesure loudnorm impossible : ${r.stderr.slice(-500)}`);
  return JSON.parse(m[0]);
}

function titreEtiquette(m) {
  return `${m.titre}`.slice(0, 120);
}

async function construire(morceau) {
  const p = parametres[morceau.id] || {};
  const brut = await telecharger(morceau);
  const dest = join(SORTIE, `${morceau.id}.mp3`);
  mkdirSync(SORTIE, { recursive: true });
  mkdirSync(TRAV, { recursive: true });
  const wav = join(TRAV, `${morceau.id}.wav`);

  ffmpeg(['-y', '-i', brut, '-vn', '-af', filtreDecoupe(p), '-ac', '1', '-ar', String(FREQUENCE), '-c:a', 'pcm_s16le', wav]);
  const duree = ffprobeDuree(wav);
  const mesure = mesurerSonie(wav);
  const fondu = morceau.extrait ? FONDU_SORTIE_EXTRAIT : FONDU_SORTIE_ENTIER;
  const debutFondu = Math.max(0, duree - fondu).toFixed(3);
  const loudnorm = `loudnorm=I=${CIBLE_LUFS}:TP=${CIBLE_CRETE}:LRA=11`
    + `:measured_I=${mesure.input_i}:measured_TP=${mesure.input_tp}:measured_LRA=${mesure.input_lra}`
    + `:measured_thresh=${mesure.input_thresh}:offset=${mesure.target_offset}:linear=true`;
  const chaine = `${loudnorm},aresample=${FREQUENCE},afade=t=in:st=0:d=${FONDU_ENTREE},afade=t=out:st=${debutFondu}:d=${fondu}`;
  const meta = [
    `title=${titreEtiquette(morceau)}`,
    `artist=${morceau.interprete}`,
    `composer=${morceau.compositeur}`,
    `copyright=${morceau.licence}`,
    `comment=${morceau.source} ; ${morceau.modifications}`,
  ].flatMap((v) => ['-metadata', v]);
  ffmpeg(['-y', '-i', wav, '-af', chaine, '-c:a', 'libmp3lame', '-ac', '1', '-b:a', DEBIT, '-map_metadata', '-1', '-id3v2_version', '3', ...meta, dest]);
  rmSync(wav, { force: true });

  const verif = spawnSync('ffmpeg', ['-v', 'error', '-i', dest, '-f', 'null', '-'], { encoding: 'utf8' });
  if (verif.status !== 0 || verif.stderr.trim()) throw new Error(`décodage de ${dest} en erreur : ${verif.stderr.slice(-300)}`);
  const reelle = ffprobeDuree(dest);
  console.log(`  ${basename(dest)} : ${reelle.toFixed(1)} s, ${(statSync(dest).size / 1048576).toFixed(2)} Mo`);
}

const aFaire = MORCEAUX.filter((m) => ids.length === 0 || ids.includes(m.id));
if (aFaire.length === 0) { console.error('Aucun morceau ne correspond.'); process.exit(1); }
for (const m of aFaire) {
  const dest = join(SORTIE, `${m.id}.mp3`);
  if (!force && ids.length === 0 && existsSync(dest)) { console.log(`= ${m.id} (déjà présent, --force pour refaire)`); continue; }
  console.log(`> ${m.id}`);
  await construire(m);
}
