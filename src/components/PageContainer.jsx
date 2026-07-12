export default function PageContainer({
  title,
  subtitle,
  action,
  children,
}) {
  return (
    <section className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 text-sm text-slate-500 sm:text-base">{subtitle}</p>
          ) : null}
        </div>

        {action ? <div className="w-full sm:w-auto">{action}</div> : null}
      </div>

      {children}
    </section>
  );
}