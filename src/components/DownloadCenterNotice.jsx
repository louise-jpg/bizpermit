import { Link } from "react-router-dom";

export default function DownloadCenterNotice({
  to,
  title = "CSV Download Center",
  description = "Open the Downloads menu to export the summary, status, type, trend, successful, unsuccessful, and detailed CSV files from one dedicated place.",
  buttonLabel = "Open Download Center",
}) {
  return (
    <section className="section-card" style={{ marginTop: "20px" }}>
      <div className="section-header-row">
        <div>
          <h3 className="section-title">{title}</h3>
          <p className="section-description">{description}</p>
        </div>
        <Link className="secondary-btn" to={to}>
          {buttonLabel}
        </Link>
      </div>
    </section>
  );
}
