function HistoryPanel({ history, onClearHistory }) {
  return (
    <section className="history-panel" id="history">
      <div className="panel-heading">
        <div>
          <span className="section-label">Recent</span>
          <h2>Lịch sử câu hỏi</h2>
        </div>
        {history.length > 0 && (
          <button className="text-button" type="button" onClick={onClearHistory}>
            Xóa phiên
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <p className="muted">Chưa có câu hỏi nào được lưu.</p>
      ) : (
        <ul>
          {history.map((item) => (
            <li key={item.id}>
              <span className="history-time">{item.createdAt}</span>
              <strong>
                {item.mood} / {item.genre} / {item.context}
              </strong>
              <span>{item.language}</span>
              {item.description && <p>{item.description}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default HistoryPanel;
