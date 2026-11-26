const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const ytDlp = require('youtube-dl-exec');

const app = express();
const PORT = process.env.PORT || 3001;
const MAX_CLIP_DURATION_MS = 60_000;
const MAX_SOURCE_DURATION_SEC = 1200; // 20 minutos máximo para el video original

app.use(cors());
app.use(express.json());

const downloadsDir = path.join(__dirname, 'downloads');
if (!fs.existsSync(downloadsDir)) {
  fs.mkdirSync(downloadsDir, { recursive: true });
}

app.use('/downloads', express.static(downloadsDir));

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        candidates.push(iface.address);
      }
    }
  }
  const preferred = candidates.find(
    (ip) => !ip.startsWith('192.168.56.') && !ip.startsWith('169.254.')
  );
  return preferred || candidates[0] || 'localhost';
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    ip: getLocalIpAddress(),
    port: PORT,
  });
});

async function handleExtract(req, res) {
  try {
    const { url } = req.body || {};
    if (!url || typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())) {
      return res.status(400).json({ error: 'Ingresa una URL web válida (http:// o https://).' });
    }

    const cleanUrl = url.trim();
    const jobId = `web_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const outputTemplate = path.join(downloadsDir, `${jobId}.%(ext)s`);
    const finalMp3Path = path.join(downloadsDir, `${jobId}.mp3`);

    console.log(`[Extractor] Obteniendo información de: ${cleanUrl}`);

    const info = await ytDlp(cleanUrl, {
      dumpSingleJson: true,
      noWarnings: true,
      noCheckCertificates: true,
      preferFreeFormats: true,
      noPlaylist: true,
    });

    const title = info.title || 'Sonido Web';
    const durationSec = Number(info.duration || 0);

    if (durationSec > MAX_SOURCE_DURATION_SEC) {
      return res.status(400).json({
        error: 'El audio/video supera los 20 minutos. Usa un enlace más corto.',
      });
    }

    console.log(`[Extractor] Descargando audio de "${title}" (${durationSec}s)...`);

    await ytDlp(cleanUrl, {
      extractAudio: true,
      audioFormat: 'mp3',
      audioQuality: 5,
      output: outputTemplate,
      noPlaylist: true,
      noCheckCertificates: true,
    });

    if (!fs.existsSync(finalMp3Path)) {
      const files = fs.readdirSync(downloadsDir).filter((f) => f.startsWith(jobId));
      if (files.length === 0) {
        throw new Error('No se pudo generar el archivo de audio.');
      }
      const sourceFile = path.join(downloadsDir, files[0]);
      await new Promise((resolve, reject) => {
        execFile(
          'ffmpeg',
          ['-y', '-i', sourceFile, '-vn', '-acodec', 'libmp3lame', '-q:a', '4', finalMp3Path],
          (err) => (err ? reject(err) : resolve())
        );
      });
    }

    const hostHeader = req.headers.host || `${getLocalIpAddress()}:${PORT}`;
    const protocol = req.protocol || 'http';
    const audioUrl = `${protocol}://${hostHeader}/downloads/${jobId}.mp3`;

    console.log(`[Extractor] Listo: ${audioUrl}`);

    res.json({
      id: jobId,
      title,
      durationMs: Math.round(durationSec * 1000),
      audioUrl,
    });
  } catch (err) {
    console.error('[Extractor Error]:', err);
    res.status(500).json({
      error: 'No se pudo extraer el audio de la URL. Verifica el enlace o que ffmpeg/yt-dlp estén disponibles.',
      details: err.message,
    });
  }
}

async function handleTrim(req, res) {
  try {
    const { id, startMs = 0, endMs } = req.body || {};
    if (!id) {
      return res.status(400).json({ error: 'Falta el identificador del audio (id).' });
    }

    const inputPath = path.join(downloadsDir, `${id}.mp3`);
    if (!fs.existsSync(inputPath)) {
      return res.status(404).json({ error: 'Archivo de audio no encontrado en el servidor.' });
    }

    const safeStartMs = Math.max(0, Number(startMs) || 0);
    const rawEndMs = endMs ? Number(endMs) : safeStartMs + MAX_CLIP_DURATION_MS;
    const safeEndMs = Math.min(Math.max(safeStartMs + 150, rawEndMs), safeStartMs + MAX_CLIP_DURATION_MS);

    const startSec = safeStartMs / 1000;
    const durationSec = (safeEndMs - safeStartMs) / 1000;

    const trimmedId = `${id}_cut_${Date.now()}`;
    const outputPath = path.join(downloadsDir, `${trimmedId}.mp3`);

    const ffmpegArgs = [
      '-y',
      '-ss',
      startSec.toFixed(3),
      '-i',
      inputPath,
      '-t',
      durationSec.toFixed(3),
      '-acodec',
      'libmp3lame',
      '-q:a',
      '3',
      outputPath,
    ];

    await new Promise((resolve, reject) => {
      execFile('ffmpeg', ffmpegArgs, (err, _stdout, stderr) => {
        if (err) {
          console.error('FFmpeg error:', stderr);
          return reject(err);
        }
        resolve();
      });
    });

    const hostHeader = req.headers.host || `${getLocalIpAddress()}:${PORT}`;
    const protocol = req.protocol || 'http';
    const trimmedAudioUrl = `${protocol}://${hostHeader}/downloads/${trimmedId}.mp3`;

    res.json({
      id: trimmedId,
      audioUrl: trimmedAudioUrl,
      durationMs: Math.round(safeEndMs - safeStartMs),
    });
  } catch (err) {
    console.error('[Trim Error]:', err);
    res.status(500).json({
      error: 'Error al recortar el audio en el servidor.',
      details: err.message,
    });
  }
}

app.post('/api/extract', handleExtract);
app.post('/api/youtube/extract', handleExtract);
app.post('/api/trim', handleTrim);
app.post('/api/youtube/trim', handleTrim);

app.listen(PORT, '0.0.0.0', () => {
  const localIp = getLocalIpAddress();
  console.log('====================================================');
  console.log('🔊 Servidor auxiliar ButtonSong activo');
  console.log(`📡 Local:   http://localhost:${PORT}`);
  console.log(`📱 En red:  http://${localIp}:${PORT}`);
  console.log('====================================================');
});
