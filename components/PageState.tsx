export function PageMessage({ children }: { children: React.ReactNode }) {
  return <p className="p-4 text-sm text-slate-600 sm:p-6 lg:p-8" role="status">{children}</p>;
}

export function EmptyWorkspace({ action = 'continue' }: { action?: string }) {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-8 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Choose a workspace</h1>
        <p className="mt-2 text-sm text-slate-500">Select or create a workspace to {action}.</p>
      </div>
    </div>
  );
}
