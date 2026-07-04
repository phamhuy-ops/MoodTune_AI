import { useEffect, useState } from 'react';
import PreferenceForm from './components/PreferenceForm.jsx';
import RecommendationResult from './components/RecommendationResult.jsx';
import HistoryPanel from './components/HistoryPanel.jsx';

const HISTORY_KEY = 'moodtune_recent_inputs';
const API_URL = 'http://localhost:5000/api/recommendations';

function App() {
  const [recommendation, setRecommendation] = useState(null);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const savedHistory = localStorage.getItem(HISTORY_KEY);

    if (savedHistory) {
      setHistory(JSON.parse(savedHistory));
    }
  }, []);

  const saveHistory = (nextHistory) => {
    setHistory(nextHistory);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
  };

  const handleSubmit = async (formData) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Không thể lấy gợi ý nhạc từ server.');
      }

      setRecommendation(data);

      const newHistoryItem = {
        id: Date.now(),
        createdAt: new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        mood: formData.mood,
        genre: formData.genre,
        context: formData.context,
        language: formData.language,
        description: formData.description,
      };

      saveHistory([newHistoryItem, ...history].slice(0, 6));
    } catch (requestError) {
      console.error('Frontend recommendation error:', requestError);
      setError('Không thể kết nối backend. Hãy kiểm tra server đang chạy ở port 5000 rồi thử lại.');
    } finally {
      setIsLoading(false);
    }
  };

  const clearSession = () => {
    setRecommendation(null);
    setError('');
    saveHistory([]);
  };

  const scrollToHistory = () => {
    document.getElementById('history')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="app-frame">
      <header className="top-bar">
        <a className="brand-mark" href="#dashboard">
          MOODTUNE
        </a>
        <nav aria-label="Điều hướng chính">
          <a href="#dashboard">Dashboard</a>
          <a href="#history">Lịch sử</a>
        </nav>
        <div className="top-actions" aria-label="Thao tác nhanh">
          <button type="button" onClick={scrollToHistory} aria-label="Xem lịch sử">
            <span className="material-symbols-outlined">history</span>
          </button>
          <button type="button" onClick={clearSession} aria-label="Tạo phiên mới">
            <span className="material-symbols-outlined">restart_alt</span>
          </button>
        </div>
      </header>

      <main className="app-shell" id="dashboard">
        <section className="hero-section">
          <div>
            <p className="eyebrow">Trợ lý gợi ý nhạc theo tâm trạng</p>
            <h1>MOODTUNE</h1>
          </div>
          <p>
            Nhập tâm trạng, dòng nhạc hoặc chủ đề bạn thích. MoodTune sẽ phân tích ngữ cảnh và gợi ý bài hát kèm
            link nghe trên YouTube hoặc Spotify.
          </p>
        </section>

        <section className="intro-notice" aria-label="Giới thiệu nhanh">
          <div>
            <span className="material-symbols-outlined">auto_awesome</span>
            <p>Chọn mood, chủ đề và bối cảnh nghe. Mô tả càng rõ, playlist càng sát gu.</p>
          </div>
          <div>
            <span className="material-symbols-outlined">headphones</span>
            <p>Một số bài có nghe thử ngắn. Bài hiếm sẽ ưu tiên link tìm kiếm an toàn.</p>
          </div>
        </section>

        <section className="workspace-grid">
          <PreferenceForm onSubmit={handleSubmit} isLoading={isLoading} />
          <RecommendationResult recommendation={recommendation} isLoading={isLoading} error={error} />
        </section>

        <HistoryPanel history={history} onClearHistory={clearSession} />
      </main>
    </div>
  );
}

export default App;
