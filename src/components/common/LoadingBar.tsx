export function LoadingBar({ label, onDark = false }: { label: string; onDark?: boolean }) {
  return (
    <div className={`loading-bar-wrap${onDark ? ' on-dark' : ''}`}>
      <p className="loading-bar-label">{label}</p>
      <div className="loading-bar-track">
        <div className="loading-bar-fill" />
      </div>
    </div>
  );
}
