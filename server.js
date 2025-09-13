const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const axios = require('axios');
const path = require('path');
const fs = require('fs');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Serve root-level image explicitly
app.get('/333.png', (req, res) => {
  res.sendFile(path.join(__dirname, '333.png'));
});

app.get('/favicon.ico', (req, res) => res.status(204).end());

// In-memory cache for model versions to avoid fetching on every request
const modelVersionCache = new Map();

async function getModelVersion(replicate, modelOwner, modelName) {
  const modelId = `${modelOwner}/${modelName}`;
  if (modelVersionCache.has(modelId)) {
    return modelVersionCache.get(modelId);
  }

  try {
    console.log(`Fetching latest version for ${modelId}...`);
    const response = await replicate.get(`/models/${modelId}`);
    const version = response.data?.latest_version?.id;
    if (!version) {
      throw new Error(`Could not resolve latest version for ${modelId}`);
    }
    modelVersionCache.set(modelId, version);
    setTimeout(() => modelVersionCache.delete(modelId), 3600 * 1000);
    return version;
  } catch (error) {
    console.error(`Failed to fetch model version for ${modelId}:`, error.response ? error.response.data : error.message);
    throw error;
  }
}

// Shared prompt components and style dictionaries (top-level so all endpoints can use them)
const FACE_PRESERVE = 'The face of the person in the photo must be preserved exactly with high fidelity. Identity, facial features, proportions, and all characteristics must remain unchanged. Absolutely no changes to the face. This is the most important instruction.';

const STYLES = {
  neutral: 'The person wears a simple, neutral outfit like a plain t-shirt or sweater.',
  business: 'A professional business headshot, elegant outfit, illuminated by soft, professional studio lighting.',
  linkedin: 'A modern LinkedIn profile picture, smart-casual outfit, captured with clean, soft light.',
  creative: 'A creative yet professional portrait for a portfolio, minimalist, illuminated by artistic rim lighting.',
  developer: 'A software developer, focused, in a modern tech office or home setup, with the soft glow from a monitor screen.',
  gym: 'A high-energy gym photo, athletic wear, focused expression, with dramatic, high-contrast fitness photography lighting.',
  chef: 'A professional chef in a kitchen, clean uniform, focused on their craft, with warm, inviting kitchen lighting.',
  pilot: 'An airline pilot in a cockpit, looking confident, with the bright, ambient light of the sky visible.',
  doctor: 'A friendly doctor in a modern clinic, lab coat or scrubs, portrayed with bright, trustworthy medical lighting.',
  firefighter: 'A heroic firefighter in full gear, looking determined, with dramatic, warm lighting from a fire in the background.',
  police: 'A police officer in uniform, looking composed and professional, with clean, neutral lighting.',
  judge: 'A judge in a courtroom wearing a robe, looking authoritative and wise, with classic, formal lighting.',
  astronaut: 'An astronaut in a futuristic spacesuit, helmet off, illuminated by the cosmic glow of stars.',
  racer: 'A race car driver in full gear, helmet under arm, with high-performance car behind, under the harsh sun of a race day.',
  filmnoir: 'A classic film noir detective, wearing a trench coat, with dramatic, high-contrast chiaroscuro lighting.',
  cyberpunk: 'A cyberpunk hacker, futuristic attire, illuminated by the vibrant, reflected glow of holographic displays.',
  warrior: 'A fantasy warrior in ornate armor, looking epic, with dramatic, god-ray lighting from the sky.',
  knight: 'A medieval knight in shining armor, looking noble, with dramatic, cinematic lighting.',
  wizard: 'A powerful wizard in robes, casting a spell, with magical, glowing light emanating from their hands or staff.',
  vampire: 'A sophisticated vampire from a gothic novel, elegant attire, with moody, dramatic moonlight.',
  zombie: 'A cinematic-style zombie, decayed and menacing, with dark, eerie, horror-movie lighting.',
  superhero: 'A cinematic superhero portrait, dynamic pose, iconic costume, with epic, explosive background lighting.',
  musician: 'A musician on stage with their instrument, captured under vibrant, colorful concert spotlights.',
  artist: 'An artist in their inspiring studio, splattered with paint, with soft, natural light coming from a large window.',
  hiker: 'A hiker on a mountain summit, epic landscape view, outdoor gear, bathed in the warm glow of golden hour lighting.',
  eigthies: 'An authentic 1980s glamour shot, soft focus, neon colors, big hair, with classic 80s hazy, softbox lighting.',
  pirate: 'A rugged pirate captain on a ship deck, under a dramatic, stormy sky with cinematic lighting.',
  scientist: 'A scientist in a high-tech lab, focused, surrounded by equipment, under cool, sterile, and precise laboratory lighting.',
  fashion: 'A high-fashion magazine-style shot, avant-garde clothes, bold pose, under dramatic and sharp high-fashion studio lights.',
  gamer: 'A professional gamer in a high-tech setup, focused, headset on, illuminated by the ambient, colorful glow of RGB lighting.',
  viking: 'An epic portrait of a Viking warrior with braided hair and beard, fur clothing, with dramatic, overcast sky lighting.',
  watercolor: 'The photo is transformed into a beautiful watercolor painting.',
  sketch: 'The photo is transformed into a detailed pencil sketch.',
  pixelart: 'The photo is transformed into retro pixel art.',
};

const HAIRSTYLES = {
  current: 'The person has their current, original hairstyle.',
  short: 'The person has a neat, professional short haircut.',
  long: 'The person has long, flowing hair.',
  buzzcut: 'The person has a very short buzzcut.',
  bob: 'The person has a stylish bob haircut.',
  ponytail: 'The person has their hair in a sleek ponytail.',
  messybun: 'The person has their hair in a casual messy bun.',
  braids: 'The person has their hair styled in braids.',
  dreadlocks: 'The person has their hair styled in dreadlocks.',
  sidepart: 'The person has their hair styled with a clean side part.',
  slickedback: 'The person has their hair slicked back for a sharp look.',
  bald: 'The person is completely bald.',
  mohawk: 'The person has a punk-rock mohawk hairstyle.',
  curly: 'The person has voluminous, curly hair.',
  wavy: 'The person has wavy, beach-style hair.'
};

const RANDOM_HAIRSTYLES = [
  'a vibrant, fiery red mohawk',
  'long, flowing elven braids with silver threads',
  'a sharp, futuristic cyberpunk undercut with neon highlights',
  'a classic 1950s rockabilly pompadour',
  'a wild, curly mane of rainbow-colored hair',
  'an elegant victorian updo with intricate curls',
  'a sleek, jet-black bob with sharp, straight bangs',
  'a messy, surfer-style haircut with sun-bleached tips',
  'dreadlocks adorned with golden beads',
  'a futuristic, holographic hairstyle that shifts colors',
  'a gravity-defying anime hairstyle with large spikes',
  'a gentle, wavy hairstyle with pastel-colored highlights',
  'a bold, completely bald look, shining and confident',
  'a "galaxy" hairstyle, with deep blues, purples, and whites swirled together',
  'a short, spiky punk rock hairstyle',
  'a crown braid with fresh flowers woven in',
  'a half-shaved head, with long hair sweeping over from the other side',
  'a sharp, geometric haircut inspired by brutalist architecture',
  'a soft, cloud-like afro',
  'a hairstyle made of shimmering, liquid-metal-like strands'
];

const BEARDS = {
  current: 'The person has their current, original facial hair.',
  none: 'The person is clean-shaven with no beard or mustache.',
  stubble: 'The person has light stubble (a three-day beard).',
  fullbeard: 'The person has a well-groomed full beard.',
  goatee: 'The person has a goatee.',
  mustache: 'The person has a mustache.',
};

const BACKGROUNDS = {
  current: 'The background should be a slightly blurred version of the original background.',
  office: 'The background is a modern, stylish office with soft, natural light.',
  studio: 'The background is a neutral, professional photography studio backdrop.',
  outdoor: 'The background is a beautiful, scenic outdoor landscape with pleasant weather.',
  library: 'The background is a cozy, classic library or study, filled with books.',
  cafe: 'The background is a warm and inviting modern cafe.',
  beach: 'The background is a beautiful tropical beach at sunset.',
  forest: 'The background is a lush, green forest with dappled sunlight.',
  mountains: 'The background is a majestic mountain peak with a clear sky.',
  neonalley: 'The background is a futuristic, neon-lit city alley at night.',
  spacestation: 'The background is the interior of a high-tech space station with a view of Earth.',
  livingroom: 'The background is a modern and cozy living room.',
};

// Small helper to create a playful one-line reason in German
function generateSillyReasonForMax(hairstyle) {
  const reasons = [
    'er damit aussieht, als hätte er immer Rückenwind',
    'sein Blick dadurch extra seriös und zugleich geheimnisvoll wirkt',
    'diese Vibes perfekt zu seinem Medaillon passen',
    'er damit in jedem Zoom-Call automatisch 34% klüger wirkt',
    'sich diese Struktur mit seiner Ohr-Lobby-Dynamik ideal ergänzt',
    'die Schwerkraft bei Max höflich „du“ sagt',
    'er damit jedes Meeting wie einen Laufsteg verlässt',
    'sein innerer Algorithmus exakt diese Wellenform berechnet hat',
    'sein Profil dadurch auf Fotos um 0.7 Blendenstufen gewinnt',
    'dies die einzige Frisur ist, die still lächeln kann'
  ];
  const pick = reasons[Math.floor(Math.random() * reasons.length)];
  return `${hairstyle} – passt zu Max, weil ${pick}.`;
}

// Track recently used hairstyles to reduce repeats across requests
const RECENT_MAX = 5;
const recentHairstyles = [];
function rememberHairstyle(name) {
  if (!name) return;
  recentHairstyles.unshift(name);
  if (recentHairstyles.length > RECENT_MAX) recentHairstyles.pop();
}
function isRecent(name) {
  const n = (name || '').trim().toLowerCase();
  return recentHairstyles.some(h => (h || '').trim().toLowerCase() === n);
}
function chooseFallbackUnique(list) {
  const filtered = list.filter(h => !isRecent(h));
  const pool = filtered.length > 0 ? filtered : list; // if all filtered out
  return pool[Math.floor(Math.random() * pool.length)];
}

app.post('/api/generate', async (req, res) => {
  try {
    const apiToken = process.env.REPLICATE_API_TOKEN || process.env.REPLICATE_API_KEY;
    if (!apiToken || apiToken.startsWith('r8_X')) {
      return res.status(401).json({ error: 'Valid REPLICATE_API_TOKEN is not configured.' });
    }

    const { model, imageDataUrl, style, hairstyle, background, beard } = req.body || {};
    if (!model || !imageDataUrl || !style || !hairstyle || !background || !beard) {
      return res.status(400).json({ error: 'Missing required fields: model, imageDataUrl, style, hairstyle, background, beard' });
    }


    const chosenStyle = STYLES[String(style).toLowerCase()] || STYLES.neutral;
    const chosenHairstyle = HAIRSTYLES[String(hairstyle).toLowerCase()] || HAIRSTYLES.current;
    const chosenBeard = BEARDS[String(beard).toLowerCase()] || BEARDS.current;
    const chosenBackground = BACKGROUNDS[String(background).toLowerCase()] || BACKGROUNDS.current;

    const BASE_PROMPT = `${FACE_PRESERVE} ${chosenStyle} ${chosenHairstyle} ${chosenBeard} ${chosenBackground}`;
    
    const replicate = axios.create({
      baseURL: 'https://api.replicate.com/v1',
      headers: { Authorization: `Token ${apiToken}` }
    });
    
    let version;
    let input = { prompt: BASE_PROMPT };

    if (model === 'nano-banana') {
      version = await getModelVersion(replicate, 'google', 'nano-banana');
      input.image_input = [imageDataUrl];
    } else { // Default to seedream
      version = await getModelVersion(replicate, 'bytedance', 'seedream-4');
      input.image_input = [imageDataUrl];
      input.face_restore = true;
      input.prompt_strength = 0.65;
    }
    
    console.log(`--- Sending request to Replicate for model: ${model} (version: ${version}) ---`);
    
    const prediction = await replicate.post('/predictions', { version, input });

    let result = prediction.data;
    while (result.status !== 'succeeded' && result.status !== 'failed') {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const response = await replicate.get(result.urls.get);
      result = response.data;
    }

    if (result.status === 'failed') {
      throw new Error(`Replicate prediction failed: ${result.error}`);
    }

    const imageUrl = result.output ? (Array.isArray(result.output) ? result.output[0] : result.output) : null;

    if (!imageUrl) {
      return res.status(502).json({ error: 'No output image returned by Replicate', raw: result });
    }

    return res.json({ imageUrl });

  } catch (err) {
    const errorDetails = err.response ? JSON.stringify(err.response.data, null, 2) : err.message;
    console.error('--- DETAILED REPLICATE ERROR ---');
    console.error(errorDetails);
    console.error('--- END DETAILED ERROR ---');
    return res.status(500).json({ error: 'Generation failed', details: errorDetails });
  }
});

app.post('/api/random-haircut', async (req, res) => {
  try {
    const apiToken = process.env.REPLICATE_API_TOKEN;
    if (!apiToken || apiToken.startsWith('r8_X')) {
      return res.status(401).json({ error: 'Valid REPLICATE_API_TOKEN is not configured.' });
    }

    const { imageDataUrl } = req.body || {};
    if (!imageDataUrl) {
      return res.status(400).json({ error: 'Missing required field: imageDataUrl' });
    }

    const FACE_PRESERVE = 'The face of the person in the photo must be preserved exactly with high fidelity. Identity, facial features, proportions, and all characteristics must remain unchanged. Absolutely no changes to the face. This is the most important instruction.';
    
    // Select a random hairstyle
    const randomHairstyle = RANDOM_HAIRSTYLES[Math.floor(Math.random() * RANDOM_HAIRSTYLES.length)];

    const prompt = `${FACE_PRESERVE} A high-resolution studio portrait of a person with ${randomHairstyle}. The background is neutral gray. The person has their original facial hair.`;

    const replicate = axios.create({
      baseURL: 'https://api.replicate.com/v1',
      headers: { Authorization: `Token ${apiToken}` }
    });
    const version = await getModelVersion(replicate, 'google', 'nano-banana');

    console.log(`--- Sending request to Replicate for model: nano-banana (version: ${version}) for random haircut ---`);

    const response = await replicate.post('/predictions', {
      version,
      input: {
        prompt,
        image_input: [imageDataUrl],
      },
    });

    if (response.status !== 201) {
      return res.status(500).json({ error: 'Failed to create prediction', details: response.data });
    }
    
    // Server-side polling to avoid browser CORS issues
    let result = response.data;
    while (result.status !== 'succeeded' && result.status !== 'failed') {
      await new Promise(r => setTimeout(r, 1500));
      const poll = await replicate.get(result.urls.get);
      result = poll.data;
    }

    if (result.status === 'failed') {
      return res.status(500).json({ error: 'Prediction failed', details: result.error || 'Unknown error' });
    }

    const imageUrl = Array.isArray(result.output) ? result.output[0] : result.output;
    return res.json({ imageUrl });

  } catch (error) {
    console.error('Error in /api/random-haircut:', error.response ? error.response.data : error.message);
    res.status(500).json({
      error: 'An error occurred during the generation process.',
      details: error.response ? error.response.data : 'No additional details',
    });
  }
});

function readLocalImageAsDataUrl(localPath) {
  const absolutePath = path.isAbsolute(localPath) ? localPath : path.join(__dirname, localPath);
  const ext = path.extname(absolutePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'application/octet-stream';
  const buffer = fs.readFileSync(absolutePath);
  const base64 = buffer.toString('base64');
  return `data:${mime};base64,${base64}`;
}

app.post('/api/random-haircut-gpt', async (req, res) => {
  try {
    const apiToken = process.env.REPLICATE_API_TOKEN;
    if (!apiToken || apiToken.startsWith('r8_X')) {
      return res.status(401).json({ error: 'Valid REPLICATE_API_TOKEN is not configured.' });
    }

    // Always use the local file 333.png
    const imageDataUrl = readLocalImageAsDataUrl('333.png');

    // Load hairstyles from JSON and pick one at random
    let hairstyleIdea;
    try {
      const jsonPath = path.join(__dirname, 'hairstyles_prompts.json');
      const raw = fs.readFileSync(jsonPath, 'utf-8');
      const json = JSON.parse(raw);
      const all = Object.values(json).flat().filter(Boolean);
      hairstyleIdea = all[Math.floor(Math.random() * all.length)];
    } catch (e) {
      console.warn('[JSON] Failed to read hairstyles_prompts.json. Falling back.', e.message);
      hairstyleIdea = 'Klassischer Bob';
    }

    const finalPrompt = `Verändere die Frisur dieses Mannes. Mache sie zu: ${hairstyleIdea}`;
    console.log(`[JSON] Selected hairstyle →`, hairstyleIdea);
    console.log(`[REPLICATE] Final prompt →`, finalPrompt);

    const replicate = axios.create({
      baseURL: 'https://api.replicate.com/v1',
      headers: { Authorization: `Token ${apiToken}` }
    });
    const version = await getModelVersion(replicate, 'google', 'nano-banana');

    console.log(`--- Random Haircut GPT → Nano Banana. Hairstyle: ${hairstyleIdea} | version=${version} ---`);

    const response = await replicate.post('/predictions', {
      version,
      input: {
        prompt: finalPrompt,
        image_input: [imageDataUrl],
      },
    });

    if (response.status !== 201) {
      return res.status(500).json({ error: 'Failed to create prediction', details: response.data });
    }
    
    // Server-side polling to avoid browser CORS issues
    let result = response.data;
    while (result.status !== 'succeeded' && result.status !== 'failed') {
      await new Promise(r => setTimeout(r, 1500));
      const poll = await replicate.get(result.urls.get);
      result = poll.data;
      console.log(`[REPLICATE] Poll status=${result.status}`);
    }

    if (result.status === 'failed') {
      return res.status(500).json({ error: 'Prediction failed', details: result.error || 'Unknown error' });
    }

    const imageUrl = Array.isArray(result.output) ? result.output[0] : result.output;
    rememberHairstyle(hairstyleIdea);
    console.log(`[REPLICATE] Completed imageUrl=`, imageUrl);
    const reason = generateSillyReasonForMax(hairstyleIdea);
    return res.json({ imageUrl, hairstyle: hairstyleIdea, reason });
  } catch (error) {
    console.error('Error in /api/random-haircut-gpt:', error.response ? error.response.data : error.message);
    res.status(500).json({ error: 'An error occurred', details: error.response ? error.response.data : error.message });
  }
});


app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});


