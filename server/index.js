import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(serverDir, '.env'), override: true });

const app = express();
const PORT = process.env.PORT || 5000;
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 18000);
const MAX_DESCRIPTION_CHARS = Number(process.env.MAX_DESCRIPTION_CHARS || 900);
const YOUTUBE_SEARCH_MODE = process.env.YOUTUBE_SEARCH_MODE || 'trusted-first';
const YOUTUBE_TRUSTED_CHANNEL_IDS = (process.env.YOUTUBE_TRUSTED_CHANNEL_IDS || '')
  .split(',')
  .map((channelId) => channelId.trim())
  .filter(Boolean);

const songPools = {
  'lo-fi': [
    ['Night Owl Loops', 'Lo-Fi Desk', 'lo-fi'],
    ['Rainy Terminal', 'Code & Coffee', 'focus'],
    ['Soft Compile', 'Bedroom Beats', 'coding'],
  ],
  indie: [
    ['Quiet Balcony', 'Indie Room', 'indie'],
    ['After Midnight Talk', 'Paper Lanterns', 'nostalgic'],
    ['Slow Window', 'The Tiny Echoes', 'acoustic'],
  ],
  vpop: [
    ['Đêm Thành Phố', 'VPop Dreams', 'vpop'],
    ['Một Chút Mưa Bay', 'Saigon Stereo', 'Vietnamese'],
    ['Chạm Nhẹ Hoàng Hôn', 'Mây Trắng', 'soft pop'],
  ],
  pop: [
    ['Bright Side', 'Nova Lane', 'pop'],
    ['Golden Hour Radio', 'Mila Coast', 'easy'],
    ['Catch the Light', 'Aria Blue', 'upbeat'],
  ],
  rock: [
    ['Electric Morning', 'The Signal Fires', 'rock'],
    ['Run Through Static', 'North Avenue', 'guitar'],
    ['Wide Awake', 'Black Vinyl Club', 'energetic'],
  ],
  ballad: [
    ['Một Ngày Rất Cũ', 'Hạ Vy', 'ballad'],
    ['Letters Never Sent', 'Lena Park', 'slow'],
    ['Still Here', 'Quiet Keys', 'piano'],
  ],
  'anime ost': [
    ['Starlit Platform', 'Haru Station', 'anime ost'],
    ['Cloud Scene', 'Yuki Theme Ensemble', 'cinematic'],
    ['Last Train Home', 'Kumo Orchestra', 'Japanese'],
  ],
  'game ost': [
    ['Beneath the Mask', 'Shoji Meguro', 'game ost'],
    ['Sweden', 'C418', 'ambient game'],
    ['To Zanarkand', 'Nobuo Uematsu', 'game music'],
  ],
  cover: [
    ['Acoustic Cover Session', 'MoodTune Picks', 'cover'],
    ['Piano Rework', 'Quiet Room', 'piano cover'],
    ['Bedroom Version', 'Indie Covers', 'acoustic'],
  ],
  soundtrack: [
    ['Cornfield Chase', 'Hans Zimmer', 'soundtrack'],
    ['Merry-Go-Round of Life', 'Joe Hisaishi', 'film score'],
    ['Experience', 'Ludovico Einaudi', 'cinematic'],
  ],
  instrumental: [
    ['Comptine d’un autre été', 'Yann Tiersen', 'instrumental'],
    ['River Flows in You', 'Yiruma', 'piano'],
    ['Nuvole Bianche', 'Ludovico Einaudi', 'instrumental'],
  ],
  edm: [
    ['Pulse Runner', 'Neon Frame', 'edm'],
    ['Afterglow Drop', 'DJ Atlas', 'dance'],
    ['Night Circuit', 'Synth Harbor', 'workout'],
  ],
};

const moodWords = {
  sad: 'hơi buồn, chậm và nhiều khoảng lặng',
  chill: 'êm, nhẹ và không gây xao nhãng',
  happy: 'tươi sáng, dễ nghe và có năng lượng tích cực',
  lonely: 'trầm, riêng tư và hợp lúc ở một mình',
  energetic: 'nhanh hơn, giàu nhịp và tạo động lực',
  romantic: 'ấm, mềm và có màu sắc tình cảm',
};

const contextWords = {
  study: 'học tập',
  sleep: 'thư giãn trước khi ngủ',
  coding: 'tập trung khi code',
  travel: 'di chuyển hoặc đi đường dài',
  workout: 'tập luyện',
  night: 'nghe vào ban đêm',
  relax: 'nghỉ ngơi',
  gaming: 'chơi game',
  focus: 'giữ tập trung',
  storytelling: 'đắm vào câu chuyện hoặc thế giới tưởng tượng',
};

function estimateTokens(text = '') {
  return Math.max(1, Math.ceil(String(text).length / 4));
}

function trimText(value = '', maxChars = MAX_DESCRIPTION_CHARS) {
  return String(value || '').trim().slice(0, maxChars);
}

function nowMs() {
  return Number(process.hrtime.bigint() / 1000000n);
}

function encodeQuery(value) {
  return encodeURIComponent(String(value || '').trim());
}

function buildSearchLinks(song) {
  const query = `${song.title || ''} ${song.artist || ''}`.trim();

  return {
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeQuery(query)}`,
    spotifyUrl: `https://open.spotify.com/search/${encodeQuery(query)}`,
  };
}

function normalizeSearchText(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSearchTerms(value = '') {
  return normalizeSearchText(value)
    .split(' ')
    .filter((term) => term.length >= 3);
}

function scoreYoutubeCandidate(item, song) {
  const videoTitle = item.snippet?.title || '';
  const channelTitle = item.snippet?.channelTitle || '';
  const normalizedVideoTitle = normalizeSearchText(videoTitle);
  const haystack = normalizeSearchText(`${videoTitle} ${channelTitle}`);
  const normalizedChannel = normalizeSearchText(channelTitle);
  const normalizedTitle = normalizeSearchText(song.title);
  const titleTerms = getSearchTerms(song.title);
  const artistTerms = getSearchTerms(song.artist);
  const tagTerms = Array.isArray(song.tags) ? song.tags.flatMap(getSearchTerms) : [];
  const matchedTitleTerms = titleTerms.filter((term) => haystack.includes(term)).length;
  const matchedArtistTerms = artistTerms.filter((term) => haystack.includes(term)).length;
  const matchedChannelArtistTerms = artistTerms.filter((term) => normalizedChannel.includes(term)).length;
  const titleCoverage = titleTerms.length ? matchedTitleTerms / titleTerms.length : 0;
  const artistCoverage = artistTerms.length ? matchedArtistTerms / artistTerms.length : 0;
  const channelArtistCoverage = artistTerms.length ? matchedChannelArtistTerms / artistTerms.length : 0;
  const hasTitlePhrase = normalizedTitle.length >= 4 && normalizedVideoTitle.includes(normalizedTitle);
  const officialish = /\bofficial\b|\bofficial audio\b|\bofficial soundtrack\b|\btopic\b|\bprovided to youtube\b/.test(
    haystack,
  );
  const topicChannel = /\btopic\b/.test(normalizedChannel);
  const suspiciousArrangement = /\bcover\b|\bharp\b|\bpiano cover\b|\borchestra\b|\bremix\b|\bkaraoke\b|\blyrics?\b|\bsped up\b|\bslowed\b|\bnightcore\b|\breaction\b/.test(
    haystack,
  );
  const promptBait = /\bstudy\b|\bsleep\b|\bworkout\b|\bcoding\b|\bfocus\b|\bplaylist\b|\bmix\b|\bcompilation\b|\b1 hour\b|\b10 hours?\b|\brelaxing\b|\bbackground\b|\bambience\b/.test(
    haystack,
  );
  let score = 0;

  score += matchedTitleTerms * 8 - (titleTerms.length - matchedTitleTerms) * 3;
  score += matchedArtistTerms * 5 - (artistTerms.length - matchedArtistTerms) * 2;
  score += hasTitlePhrase ? 10 : 0;

  for (const term of tagTerms.slice(0, 4)) {
    score += haystack.includes(term) ? 1.5 : 0;
  }

  if (officialish || /\baudio\b|\bost\b|\bsoundtrack\b/.test(haystack)) {
    score += 6;
  }

  if (suspiciousArrangement) {
    score -= 7;
  }

  if (promptBait) {
    score -= 10;
  }

  const wantsCover = tagTerms.includes('cover') || normalizeSearchText(song.title).includes('cover');
  if (!wantsCover && /\bcover\b/.test(haystack)) {
    score -= 5;
  }

  if (/\bshorts?\b|#shorts?\b/.test(haystack)) {
    score -= 8;
  }

  return {
    score,
    titleCoverage,
    artistCoverage,
    channelArtistCoverage,
    hasTitlePhrase,
    officialish,
    topicChannel,
    suspiciousArrangement,
    promptBait,
  };
}

function isConfidentYoutubeMatch(match) {
  if (!match) {
    return false;
  }

  const enoughTitle = match.hasTitlePhrase || match.titleCoverage >= 0.75;
  const enoughArtist = match.artistCoverage >= 0.65;
  const trustedSource = match.topicChannel || (match.officialish && match.channelArtistCoverage >= 0.5);

  return (
    match.score >= 18 &&
    enoughTitle &&
    enoughArtist &&
    trustedSource &&
    !match.suspiciousArrangement &&
    !match.promptBait
  );
}

function isConfidentTrustedYoutubeMatch(match) {
  if (!match) {
    return false;
  }

  const enoughTitle = match.hasTitlePhrase || match.titleCoverage >= 0.75;
  const enoughArtist = match.artistCoverage >= 0.5;

  return match.score >= 15 && enoughTitle && enoughArtist && !match.suspiciousArrangement && !match.promptBait;
}

function getInputProfile(preferences) {
  const description = trimText(preferences.description);
  const genreComplexity = ['anime ost', 'game ost', 'cover', 'soundtrack', 'instrumental'].includes(preferences.genre)
    ? 1
    : 0;

  // Ước lượng độ phức tạp của input để chọn độ dài output và mức kỳ vọng chất lượng.
  const complexity =
    genreComplexity +
    (description.length > 420 ? 2 : description.length > 140 ? 1 : 0) +
    (preferences.language === 'Any' ? 1 : 0) +
    (['lonely', 'sad', 'romantic'].includes(preferences.mood) ? 1 : 0);

  return {
    description,
    complexity,
    expectedOutputTokens: complexity >= 3 ? 1100 : 860,
    accuracyNeed: complexity >= 3 ? 'high' : complexity >= 1 ? 'medium' : 'fast',
  };
}

function buildPrompt(preferences, profile) {
  // Prompt ép Groq trả về JSON thuần để backend parse và tự gắn link nghe nhạc an toàn.
  return `
Bạn là MoodTune, trợ lý gợi ý âm nhạc biết phân tích cảm xúc, ngữ cảnh nghe và văn hóa nhạc.

Thông tin người dùng:
- Tâm trạng hiện tại: ${preferences.mood}
- Dòng nhạc hoặc chủ đề yêu thích: ${preferences.genre}
- Ngữ cảnh nghe nhạc: ${preferences.context}
- Ngôn ngữ bài hát: ${preferences.language}
- Mô tả tự do: ${profile.description || 'Không có'}

Nhiệm vụ:
- Gợi ý 3 bài hát thật, có khả năng tìm được trên YouTube hoặc Spotify.
- Hỗ trợ cả nhạc phổ thông lẫn nhạc game, anime, cover, soundtrack, instrumental, lo-fi, indie, VPop, ballad, EDM.
- Với nhạc game/anime/soundtrack, hãy hiểu thêm thế giới, nhân vật, nhịp gameplay/cảnh phim và cảm xúc nền.
- Với cover, hãy ưu tiên phiên bản cover có phong cách rõ: acoustic, piano, lofi, live, vocal cover hoặc remix.
- Ưu tiên độ khớp với mood, genre/chủ đề, context và mô tả tự do hơn độ nổi tiếng.

Yêu cầu chất lượng:
- Trả lời bằng tiếng Việt có đầy đủ dấu.
- Chỉ trả về JSON hợp lệ, không thêm markdown.
- Không tự ghi link nghe nhạc nếu không chắc. Backend sẽ tự gắn link YouTube/Spotify.
- Summary phải ngắn gọn, giải thích cách MoodTune hiểu yêu cầu của người dùng.
- Mỗi reason phải nói rõ vì sao bài hát hợp với mood, context và mô tả.

Format JSON:
{
  "summary": "Giải thích ngắn về playlist được gợi ý",
  "volume": "MoodTune 01",
  "songs": [
    {
      "title": "Tên bài hát",
      "artist": "Nghệ sĩ",
      "duration": "03:45",
      "tags": ["tag 1", "tag 2"],
      "reason": "Lý do bài hát phù hợp"
    }
  ]
}
`;
}

async function enrichSongLinks(songs) {
  const enrichedSongs = [];

  for (const song of songs) {
    const fallbackLinks = buildSearchLinks(song);
    const [youtubeMatch, audioPreview] = await Promise.all([findYoutubeMatch(song), findAudioPreview(song)]);

    enrichedSongs.push({
      ...song,
      links: {
        youtube: youtubeMatch?.url || fallbackLinks.youtubeUrl,
        spotify: fallbackLinks.spotifyUrl,
      },
      linkMeta: {
        youtube: youtubeMatch
          ? {
              scope: youtubeMatch.scope,
              channelTitle: youtubeMatch.channelTitle,
              channelId: youtubeMatch.channelId,
              score: youtubeMatch.score,
            }
          : {
              scope: 'search-fallback',
            },
      },
      preview: audioPreview?.url
        ? {
            provider: 'audio',
            url: audioPreview.url,
            title: audioPreview.title,
            source: audioPreview.source,
          }
        : null,
    });
  }

  return enrichedSongs;
}

async function findAudioPreview(song) {
  return (await findAppleAudioPreview(song)) || (await findDeezerAudioPreview(song));
}

async function findAppleAudioPreview(song) {
  const query = `${song.title || ''} ${song.artist || ''}`;
  const url = `https://itunes.apple.com/search?media=music&entity=song&limit=5&term=${encodeQuery(query)}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const titleTerms = getSearchTerms(song.title);
    const artistTerms = getSearchTerms(song.artist);
    const rankedResults = (data.results || [])
      .filter((result) => result.previewUrl)
      .map((result) => {
        const haystack = normalizeSearchText(`${result.trackName || ''} ${result.artistName || ''}`);
        const titleMatches = titleTerms.filter((term) => haystack.includes(term)).length;
        const artistMatches = artistTerms.filter((term) => haystack.includes(term)).length;
        const titleCoverage = titleTerms.length ? titleMatches / titleTerms.length : 0;
        const artistCoverage = artistTerms.length ? artistMatches / artistTerms.length : 0;

        return {
          result,
          score: titleCoverage * 8 + artistCoverage * 6,
          titleCoverage,
          artistCoverage,
        };
      })
      .sort((a, b) => b.score - a.score);
    const best = rankedResults[0];

    if (!best || best.titleCoverage < 0.6 || best.artistCoverage < 0.4) {
      return null;
    }

    return {
      url: best.result.previewUrl,
      title: `${best.result.trackName} - ${best.result.artistName}`,
      source: 'Apple Music preview',
    };
  } catch {
    return null;
  }
}

async function findDeezerAudioPreview(song) {
  const query = `${song.title || ''} ${song.artist || ''}`;
  const url = `https://api.deezer.com/search/track?limit=5&q=${encodeQuery(query)}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const titleTerms = getSearchTerms(song.title);
    const artistTerms = getSearchTerms(song.artist);
    const rankedResults = (data.data || [])
      .filter((result) => result.preview)
      .map((result) => {
        const haystack = normalizeSearchText(`${result.title || ''} ${result.artist?.name || ''}`);
        const titleMatches = titleTerms.filter((term) => haystack.includes(term)).length;
        const artistMatches = artistTerms.filter((term) => haystack.includes(term)).length;
        const titleCoverage = titleTerms.length ? titleMatches / titleTerms.length : 0;
        const artistCoverage = artistTerms.length ? artistMatches / artistTerms.length : 0;

        return {
          result,
          score: titleCoverage * 8 + artistCoverage * 6,
          titleCoverage,
          artistCoverage,
        };
      })
      .sort((a, b) => b.score - a.score);
    const best = rankedResults[0];

    if (!best || best.titleCoverage < 0.6 || best.artistCoverage < 0.4) {
      return null;
    }

    return {
      url: best.result.preview,
      title: `${best.result.title} - ${best.result.artist?.name || song.artist}`,
      source: 'Deezer preview',
    };
  } catch {
    return null;
  }
}

async function findYoutubeMatch(song) {
  if (!process.env.YOUTUBE_API_KEY) {
    return null;
  }

  for (const channelId of YOUTUBE_TRUSTED_CHANNEL_IDS) {
    const trustedMatch = await findYoutubeMatchInScope(song, {
      channelId,
      scope: 'trusted',
    });

    if (trustedMatch) {
      return trustedMatch;
    }
  }

  if (YOUTUBE_SEARCH_MODE === 'trusted-only') {
    return null;
  }

  return findYoutubeMatchInScope(song, {
    scope: YOUTUBE_TRUSTED_CHANNEL_IDS.length > 0 ? 'expanded' : 'strict',
  });
}

async function findYoutubeMatchInScope(song, options = {}) {
  const query = `"${song.title}" "${song.artist}" official audio topic`;
  const channelParam = options.channelId ? `&channelId=${encodeQuery(options.channelId)}` : '';
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=8${channelParam}&q=${encodeQuery(
    query,
  )}&key=${process.env.YOUTUBE_API_KEY}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const rankedItems = (data.items || [])
      .filter((item) => item.id?.videoId)
      .map((item) => ({
        item,
        match: scoreYoutubeCandidate(item, song),
      }))
      .sort((a, b) => b.match.score - a.match.score);
    const bestMatch = rankedItems[0]?.match;
    const bestItem = rankedItems[0]?.item;
    const videoId = bestItem?.id?.videoId;
    const isTrustedScope = options.scope === 'trusted';
    const isGoodMatch = isTrustedScope ? isConfidentTrustedYoutubeMatch(bestMatch) : isConfidentYoutubeMatch(bestMatch);

    if (!videoId || !isGoodMatch) {
      return null;
    }

    return {
      url: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
      videoTitle: bestItem.snippet?.title || '',
      channelTitle: bestItem.snippet?.channelTitle || '',
      channelId: bestItem.snippet?.channelId || '',
      scope: options.scope || 'strict',
      score: bestMatch.score,
    };
  } catch {
    return null;
  }
}

async function buildDemoRecommendation(preferences, warning, metadata = null) {
  const { mood, genre, context, language, description } = preferences;
  const pool = songPools[genre] || songPools['lo-fi'];
  const moodText = moodWords[mood] || 'cân bằng';
  const contextText = contextWords[context] || context;
  const extraText = description ? ` Mô tả tự do của bạn là: "${trimText(description, 160)}".` : '';
  const songs = pool.map(([title, artist, tag], index) => ({
    title,
    artist,
    duration: ['03:28', '04:06', '03:52'][index],
    tags: [tag, mood, context],
    reason: `Phù hợp với mood ${mood}, gu ${genre} và bối cảnh ${context}. ${
      description ? 'MoodTune cũng ưu tiên vibe trong mô tả tự do của bạn.' : 'Bài này giữ đúng hướng nghe bạn đã chọn.'
    }`,
  }));

  return {
    source: 'demo',
    warning,
    summary: `Demo fallback: MoodTune tạo playlist dựa trên input hiện tại. Playlist ưu tiên chất ${genre}, cảm giác ${moodText}, phù hợp để ${contextText}, ngôn ngữ: ${language}.${extraText}`,
    volume: 'MoodTune Demo',
    songs: await enrichSongLinks(songs),
    metadata,
  };
}

function extractJson(text) {
  const cleanedText = String(text || '').replace(/```json|```/g, '').trim();
  const startIndex = cleanedText.indexOf('{');
  const endIndex = cleanedText.lastIndexOf('}');

  if (startIndex === -1 || endIndex === -1) {
    throw new Error('AI response does not contain JSON');
  }

  return JSON.parse(cleanedText.slice(startIndex, endIndex + 1));
}

async function normalizeRecommendation(data, metadata, systemWarning = '') {
  const songs = Array.isArray(data.songs) ? data.songs.slice(0, 5) : [];

  // Chuẩn hóa shape response để frontend luôn nhận cùng một cấu trúc dữ liệu.
  return {
    source: metadata?.selectedProvider ? 'ai' : data.source === 'demo' ? 'demo' : 'ai',
    warning: systemWarning,
    summary: data.summary || 'MoodTune đã tạo một playlist phù hợp với input của bạn.',
    volume: data.volume || 'MoodTune 01',
    songs: await enrichSongLinks(songs),
    metadata,
  };
}

function getMeaningfulTerms(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((term) => term.length >= 4)
    .slice(0, 10);
}

function scoreRecommendationFit(recommendation, preferences) {
  const responseText = [
    recommendation.summary,
    ...recommendation.songs.flatMap((song) => [song.title, song.artist, song.reason, ...(song.tags || [])]),
  ]
    .join(' ')
    .toLowerCase();
  const checks = [
    responseText.includes(String(preferences.mood).toLowerCase()) ? 0.22 : 0,
    responseText.includes(String(preferences.genre).toLowerCase()) ? 0.22 : 0,
    responseText.includes(String(preferences.context).toLowerCase()) ? 0.18 : 0,
    recommendation.songs.length >= 3 ? 0.18 : 0,
  ];
  const descriptionTerms = getMeaningfulTerms(preferences.description);
  const matchedDescriptionTerms = descriptionTerms.filter((term) => responseText.includes(term)).length;
  const descriptionScore =
    descriptionTerms.length === 0 ? 0.2 : Math.min(0.2, (matchedDescriptionTerms / descriptionTerms.length) * 0.2);

  // Điểm này là tín hiệu QA nội bộ, không dùng để chọn provider vì app hiện chỉ dùng Groq.
  return Number((checks.reduce((total, score) => total + score, 0) + descriptionScore).toFixed(2));
}

function getGroqProvider() {
  // Nếu thiếu key, engine chuyển sang demo fallback thay vì ném lỗi cho frontend.
  if (!process.env.GROQ_API_KEY) {
    return null;
  }

  return {
    label: 'Groq',
    model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    apiKey: process.env.GROQ_API_KEY,
  };
}

function buildMetadata({ profile, prompt, attempts, selectedProvider = null, usage = null, latencyMs = null }) {
  return {
    selectedProvider: selectedProvider?.label || null,
    selectedModel: selectedProvider?.model || null,
    accuracyNeed: profile.accuracyNeed,
    estimatedPromptTokens: estimateTokens(prompt),
    estimatedResponseTokens: profile.expectedOutputTokens,
    latencyMs,
    attemptedProviders: attempts,
    usage,
  };
}

async function withTimeout(task, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await task(controller.signal);
  } finally {
    clearTimeout(timeout);
  }
}

async function callGroq(provider, prompt, profile, signal) {
  // Groq dùng API tương thích OpenAI Chat Completions, nên body vẫn có messages/max_tokens.
  const response = await fetch(provider.baseUrl, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.model,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.72,
      max_tokens: profile.expectedOutputTokens,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    throw await buildHttpError(response, provider.label);
  }

  const data = await response.json();

  return {
    text: data.choices?.[0]?.message?.content || '',
    usage: data.usage || null,
  };
}

async function buildHttpError(response, providerLabel) {
  let payload = null;

  try {
    payload = await response.json();
  } catch {
    payload = await response.text();
  }

  const error = new Error(`${providerLabel} request failed with HTTP ${response.status}`);
  error.status = response.status;
  error.payload = payload;
  return error;
}

function getPublicAIError(error, providerLabel) {
  if (error?.name === 'AbortError') {
    return `${providerLabel} quá thời gian phản hồi.`;
  }

  if (error?.code === 'insufficient_quota' || error?.status === 402) {
    return `${providerLabel} hết quota hoặc chưa bật billing.`;
  }

  if (error?.status === 401 || error?.status === 403) {
    return `${providerLabel} API key không hợp lệ hoặc chưa có quyền truy cập.`;
  }

  if (error?.status === 429) {
    return `${providerLabel} đang bị giới hạn rate limit/quota.`;
  }

  if (error?.status >= 500) {
    return `${providerLabel} đang lỗi server tạm thời.`;
  }

  return `${providerLabel} chưa tạo được recommendation hợp lệ.`;
}

async function generateRecommendation(preferences) {
  const profile = getInputProfile(preferences);
  const prompt = buildPrompt(preferences, profile);
  const provider = getGroqProvider();
  const attempts = [];

  if (!provider) {
    return buildDemoRecommendation(
      preferences,
      'Chưa cấu hình GROQ_API_KEY nên đang dùng demo recommendation.',
      buildMetadata({ profile, prompt, attempts }),
    );
  }

  const startedAt = nowMs();

  try {
    // Luồng chính: gọi Groq một lần, parse JSON, gắn metadata và enrich link nghe nhạc.
    const result = await withTimeout((signal) => callGroq(provider, prompt, profile, signal));
    const latencyMs = nowMs() - startedAt;
    const resultJson = extractJson(result.text);
    const metadata = buildMetadata({
      profile,
      prompt,
      attempts: [
        {
          provider: provider.label,
          model: provider.model,
          status: 'success',
          latencyMs,
        },
      ],
      selectedProvider: provider,
      usage: result.usage,
      latencyMs,
    });
    const recommendation = await normalizeRecommendation(resultJson, metadata);
    const fitScore = scoreRecommendationFit(recommendation, preferences);
    recommendation.metadata.fitScore = fitScore;

    if (recommendation.songs.length === 0) {
      throw new Error('Groq returned an empty song list');
    }

    return recommendation;
  } catch (error) {
    const latencyMs = nowMs() - startedAt;
    const publicReason = getPublicAIError(error, provider.label);

    attempts.push({
      provider: provider.label,
      model: provider.model,
      status: 'failed',
      latencyMs,
      reason: publicReason,
    });

    console.error('AI provider failed:', {
      provider: provider.label,
      model: provider.model,
      status: error?.status,
      code: error?.code,
      message: error?.message,
      payload: error?.payload,
    });
  }

  return buildDemoRecommendation(
    preferences,
    'Groq chưa trả được kết quả hợp lệ, MoodTune đã dùng demo fallback.',
    buildMetadata({ profile, prompt, attempts }),
  );
}

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  const provider = getGroqProvider();

  res.json({
    message: 'MoodTune server đang chạy',
    aiProvider: provider
      ? {
          provider: provider.label,
          model: provider.model,
          configured: true,
        }
      : {
          provider: 'Groq',
          model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
          configured: false,
        },
    musicLinks: {
      youtubeApi: Boolean(process.env.YOUTUBE_API_KEY),
      spotifyFallback: true,
      youtubeSearchMode: YOUTUBE_SEARCH_MODE,
      trustedYoutubeChannels: YOUTUBE_TRUSTED_CHANNEL_IDS.length,
    },
  });
});

app.post('/api/recommendations', async (req, res) => {
  const { mood, genre, context, language, description } = req.body;

  if (!mood || !genre || !context || !language) {
    return res.status(400).json({
      message: 'Thiếu trường bắt buộc: mood, genre, context, language',
    });
  }

  const preferences = { mood, genre, context, language, description: trimText(description) };
  const recommendation = await generateRecommendation(preferences);

  return res.json(recommendation);
});

app.listen(PORT, () => {
  console.log(`MoodTune server đang chạy tại http://localhost:${PORT}`);
});
