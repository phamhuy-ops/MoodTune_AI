import { useState } from 'react';

const moodOptions = [
  { value: 'sad', label: 'Buồn' },
  { value: 'chill', label: 'Chill' },
  { value: 'happy', label: 'Vui vẻ' },
  { value: 'lonely', label: 'Cô đơn' },
  { value: 'energetic', label: 'Nhiều năng lượng' },
  { value: 'romantic', label: 'Lãng mạn' },
];

const genreOptions = [
  { value: 'pop', label: 'Pop' },
  { value: 'vpop', label: 'VPop' },
  { value: 'indie', label: 'Indie' },
  { value: 'lo-fi', label: 'Lo-fi' },
  { value: 'rock', label: 'Rock' },
  { value: 'ballad', label: 'Ballad' },
  { value: 'anime ost', label: 'Anime OST' },
  { value: 'game ost', label: 'Nhạc game' },
  { value: 'cover', label: 'Cover' },
  { value: 'soundtrack', label: 'Soundtrack' },
  { value: 'instrumental', label: 'Không lời' },
  { value: 'edm', label: 'EDM' },
];

const contextOptions = [
  { value: 'study', label: 'Học tập' },
  { value: 'sleep', label: 'Trước khi ngủ' },
  { value: 'coding', label: 'Code' },
  { value: 'travel', label: 'Đi đường' },
  { value: 'workout', label: 'Tập luyện' },
  { value: 'night', label: 'Ban đêm' },
  { value: 'relax', label: 'Thư giãn' },
  { value: 'gaming', label: 'Chơi game' },
  { value: 'focus', label: 'Tập trung' },
  { value: 'storytelling', label: 'Đắm vào câu chuyện' },
];

const languageOptions = [
  { value: 'Vietnamese', label: 'Tiếng Việt' },
  { value: 'English', label: 'Tiếng Anh' },
  { value: 'Japanese', label: 'Tiếng Nhật' },
  { value: 'Korean', label: 'Tiếng Hàn' },
  { value: 'Any', label: 'Bất kỳ' },
];

const initialForm = {
  mood: 'chill',
  genre: 'lo-fi',
  context: 'coding',
  language: 'Any',
  description: '',
};

function PreferenceForm({ onSubmit, isLoading }) {
  const [formData, setFormData] = useState(initialForm);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((currentData) => ({
      ...currentData,
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(formData);
  };

  return (
    <form className="preference-form" onSubmit={handleSubmit}>
      <div className="panel-heading">
        <div>
          <span className="section-label">Input</span>
          <h2>Bảng tùy chọn</h2>
        </div>
        <span className="material-symbols-outlined">tune</span>
      </div>

      <div className="form-grid">
        <label className="field-group">
          <span>Tâm trạng</span>
          <select name="mood" value={formData.mood} onChange={handleChange} disabled={isLoading}>
            {moodOptions.map((mood) => (
              <option key={mood.value} value={mood.value}>
                {mood.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field-group">
          <span>Dòng nhạc / chủ đề</span>
          <select name="genre" value={formData.genre} onChange={handleChange} disabled={isLoading}>
            {genreOptions.map((genre) => (
              <option key={genre.value} value={genre.value}>
                {genre.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field-group">
          <span>Ngữ cảnh nghe</span>
          <select name="context" value={formData.context} onChange={handleChange} disabled={isLoading}>
            {contextOptions.map((context) => (
              <option key={context.value} value={context.value}>
                {context.label}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="radio-group" disabled={isLoading}>
          <legend>Ngôn ngữ bài hát</legend>
          <div>
            {languageOptions.map((language) => (
              <label key={language.value}>
                <input
                  checked={formData.language === language.value}
                  name="language"
                  type="radio"
                  value={language.value}
                  onChange={handleChange}
                />
                <span>{language.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <label className="field-group description-field">
        <span>Mô tả tự do</span>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows="5"
          placeholder="Ví dụ: nhạc game nhẹ, hơi buồn, nghe lúc code ban đêm"
          disabled={isLoading}
        />
      </label>

      <button className="primary-action" type="submit" disabled={isLoading}>
        {isLoading ? 'Đang gợi ý...' : 'Gợi ý nhạc'}
        <span className="material-symbols-outlined">{isLoading ? 'hourglass_empty' : 'arrow_forward'}</span>
      </button>
    </form>
  );
}

export default PreferenceForm;
