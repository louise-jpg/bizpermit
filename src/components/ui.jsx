export function StatCard({ label, value, helper }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{value}</p>
      {helper ? <p className="mt-2 text-xs text-slate-500 sm:text-sm">{helper}</p> : null}
    </div>
  );
}

export function SectionCard({ title, children }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {title ? (
        <h2 className="mb-4 text-base font-semibold text-slate-900 sm:text-lg">{title}</h2>
      ) : null}
      {children}
    </div>
  );
}

export function ResponsiveTable({ columns = [], data = [], renderRow }) {
  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-slate-200">
              {columns.map((col) => (
                <th
                  key={col}
                  className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{data.map(renderRow)}</tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 lg:hidden">
        {data.map((item, index) => (
          <div
            key={item.id || index}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            {typeof item.mobileRender === "function" ? item.mobileRender(item) : null}
          </div>
        ))}
      </div>
    </>
  );
}  