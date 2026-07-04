import { useEffect, useRef, useState } from 'react';

function StatusBadge({ recommendation }) {
  if (!recommendation) {
    return <span className="status-badge idle">SẴN SÀNG</span>;
  }

  return (
    <span className={`status-badge ${recommendation.source === 'ai' ? 'ai' : 'demo'}`}>
      {recommendation.source === 'ai' ? 'ĐÃ TẠO BẰNG AI' : 'DEMO FALLBACK'}
    </span>
  );
}

function formatLatency(value) {
  if (!Number.isFinite(value)) {
    return 'N/A';
  }

  return `${value} ms`;
}

function formatToken(value) {
  if (!Number.isFinite(value)) {
    return 'N/A';
  }

  return value.toLocaleString('vi-VN');
}

function formatTime(value) {
  if (!Number.isFinite(value)) {
    return '0:00';
  }

  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60)
    .toString()
    .padStart(2, '0');

  return `${minutes}:${seconds}`;
}

function RoutingMetrics({ metadata }) {
  if (!metadata) {
    return null;
  }

  return (
    <div className="routing-metrics">
      <div className="metric-card">
        <span>Provider</span>
        <strong>{metadata.selectedProvider || 'Fallback'}</strong>
        <small>{metadata.selectedModel || 'Demo engine'}</small>
      </div>
      <div className="metric-card">
        <span>Token budget</span>
        <strong>{formatToken(metadata.estimatedPromptTokens)}</strong>
        <small>prompt / +{formatToken(metadata.estimatedResponseTokens)} output</small>
      </div>
      <div className="metric-card">
        <span>Phản hồi</span>
        <strong>{formatLatency(metadata.latencyMs)}</strong>
        <small>mức cần: {metadata.accuracyNeed || 'medium'}</small>
      </div>
      <div className="metric-card">
        <span>Độ khớp</span>
        <strong>{metadata.fitScore ?? 'N/A'}</strong>
        <small>ngữ cảnh / Groq</small>
      </div>

      {metadata.attemptedProviders?.length > 0 && (
        <div className="attempt-list">
          {metadata.attemptedProviders.map((attempt) => (
            <div className="attempt-row" key={`${attempt.provider}-${attempt.model}-${attempt.status}`}>
              <span className={`attempt-dot ${attempt.status}`} />
              <strong>{attempt.provider}</strong>
              <span>{attempt.model}</span>
              <small>{attempt.status === 'success' ? formatLatency(attempt.latencyMs) : attempt.reason}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SongLinks({ song, isPreviewOpen, onTogglePreview }) {
  const youtubeUrl = song.links?.youtube;
  const spotifyUrl = song.links?.spotify;

  if (!youtubeUrl && !spotifyUrl && !song.preview?.url) {
    return null;
  }

  return (
    <div className="listen-links">
      {song.preview?.url && (
        <button type="button" onClick={onTogglePreview}>
          <span className="material-symbols-outlined">{isPreviewOpen ? 'pause_circle' : 'play_circle'}</span>
          {isPreviewOpen ? 'Ẩn nghe thử' : 'Nghe thử'}
        </button>
      )}
      {youtubeUrl && (
        <a href={youtubeUrl} target="_blank" rel="noreferrer">
          <span className="material-symbols-outlined">open_in_new</span>
          YouTube
        </a>
      )}
      {spotifyUrl && (
        <a href={spotifyUrl} target="_blank" rel="noreferrer">
          <span className="material-symbols-outlined">music_note</span>
          Spotify
        </a>
      )}
    </div>
  );
}

function VintageAudioPlayer({ preview, title }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) {
      return undefined;
    }

    const syncTime = () => setCurrentTime(audio.currentTime || 0);
    const syncDuration = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 30);
    const syncPause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', syncTime);
    audio.addEventListener('loadedmetadata', syncDuration);
    audio.addEventListener('ended', syncPause);
    audio.addEventListener('pause', syncPause);
    audio.addEventListener('play', () => setIsPlaying(true));

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', syncTime);
      audio.removeEventListener('loadedmetadata', syncDuration);
      audio.removeEventListener('ended', syncPause);
      audio.removeEventListener('pause', syncPause);
    };
  }, [preview.url]);

  const progress = duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;

  const togglePlay = async () => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    if (audio.paused) {
      await audio.play();
    } else {
      audio.pause();
    }
  };

  const handleSeek = (event) => {
    const nextTime = (Number(event.target.value) / 100) * duration;

    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  return (
    <div className="vintage-player">
      <audio ref={audioRef} preload="metadata" src={preview.url}>
        Trình duyệt của bạn chưa hỗ trợ nghe thử audio.
      </audio>
      <button className="player-toggle" type="button" onClick={togglePlay} aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}>
        <span className="material-symbols-outlined">{isPlaying ? 'pause' : 'play_arrow'}</span>
      </button>
      <div className="player-main">
        <div className="player-copy">
          <strong>{title}</strong>
          {preview.title && <small>{preview.title}</small>}
        </div>
        <div className="player-control">
          <span>{formatTime(currentTime)}</span>
          <input
            aria-label="Tua đoạn nghe thử"
            max="100"
            min="0"
            onChange={handleSeek}
            style={{ '--progress': `${progress}%` }}
            type="range"
            value={progress}
          />
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
}

function SongPreview({ song }) {
  if (!song.preview?.url) {
    return null;
  }

  return (
    <div className="song-preview">
      <VintageAudioPlayer preview={song.preview} title="Nghe thử" />
      {song.preview.source && <small>Nguồn: {song.preview.source}</small>}
    </div>
  );
}

function RecommendationResult({ recommendation, isLoading, error }) {
  const [openPreviewKey, setOpenPreviewKey] = useState('');

  if (isLoading) {
    return (
      <section className="result-panel empty-state">
        <div className="analysis-block">
          <div className="analysis-title-row">
            <h2>
              <span className="material-symbols-outlined">analytics</span>
              Phân tích
            </h2>
            <span className="status-badge loading">ĐANG XỬ LÝ</span>
          </div>
          <p>MoodTune đang phân tích tâm trạng, gu âm nhạc và ngữ cảnh nghe nhạc của bạn...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="result-panel empty-state">
        <div className="analysis-block error-block">
          <div className="analysis-title-row">
            <h2>
              <span className="material-symbols-outlined">error</span>
              Lỗi
            </h2>
            <span className="status-badge error">ERROR</span>
          </div>
          <p>{error}</p>
        </div>
      </section>
    );
  }

  if (!recommendation) {
    return (
      <section className="result-panel empty-state">
        <div className="analysis-block">
          <div className="analysis-title-row">
            <h2>
              <span className="material-symbols-outlined">analytics</span>
              Phân tích
            </h2>
            <StatusBadge recommendation={recommendation} />
          </div>
          <p>Kết quả gợi ý nhạc sẽ xuất hiện ở đây sau khi bạn gửi form.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="result-panel">
      <div className="analysis-block">
        <div className="analysis-title-row">
          <h2>
            <span className="material-symbols-outlined">analytics</span>
            Phân tích
          </h2>
          <StatusBadge recommendation={recommendation} />
        </div>
        <p>{recommendation.summary}</p>
        {recommendation.warning && <p className="warning-note">{recommendation.warning}</p>}
        <RoutingMetrics metadata={recommendation.metadata} />
      </div>

      <div className="result-heading">
        <div>
          <span className="section-label">Output</span>
          <h3>Bài hát gợi ý</h3>
        </div>
        <span>{recommendation.volume}</span>
      </div>

      <div className="song-list">
        {recommendation.songs.map((song, index) => {
          const previewKey = `${song.title}-${song.artist}`;
          const isPreviewOpen = openPreviewKey === previewKey;

          return (
            <article className="song-item" key={previewKey}>
              <div className="album-stamp" aria-hidden="true">
                <span className="material-symbols-outlined">{index % 2 === 0 ? 'album' : 'graphic_eq'}</span>
              </div>

              <div className="song-content">
                <div className="song-title-row">
                  <div>
                    <h4>{song.title}</h4>
                    <p>{song.artist}</p>
                  </div>
                  <span className="duration">{song.duration}</span>
                </div>

                <div className="tag-row">
                  {(song.tags || []).map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>

                <p className="reason">Vì sao hợp: {song.reason}</p>
                <SongLinks
                  song={song}
                  isPreviewOpen={isPreviewOpen}
                  onTogglePreview={() => setOpenPreviewKey(isPreviewOpen ? '' : previewKey)}
                />
                {isPreviewOpen && <SongPreview song={song} />}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default RecommendationResult;
