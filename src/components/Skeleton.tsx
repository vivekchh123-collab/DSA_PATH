const Box = ({ className = "" }: { className?: string }) => <div className={`skeleton ${className}`} />;
const rows = (n: number, h: string) =>
  Array.from({ length: n }, (_, i) => <Box key={i} className={h} />);

export function ListSkeleton({ count = 6 }: { count?: number }) {
  return <div className="space-y-2" role="status" aria-label="Loading">{rows(count, "h-10")}</div>;
}

export function HomeSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1500px] p-4" role="status" aria-label="Loading">
      <Box className="mb-4 h-10" />
      <div className="grid gap-4 lg:grid-cols-[240px_1fr_280px]">
        <div className="hidden space-y-2 lg:block">{rows(12, "h-8")}</div>
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">{rows(3, "h-14")}</div>
          {rows(9, "h-10")}
        </div>
        <div className="hidden space-y-4 lg:block">
          <Box className="h-28" />
          <Box className="h-20" />
          <Box className="h-72" />
        </div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      <Box className="mb-4 h-8 w-40" />
      <ListSkeleton count={5} />
    </div>
  );
}