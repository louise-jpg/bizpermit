export default function StatusBadge({ status }) {
  const normalizedStatus = status?.toLowerCase().replace(/\s+/g, "-") || "default";

  return <span className={`status-badge ${normalizedStatus}`}>{status || "Unknown"}</span>;
}
