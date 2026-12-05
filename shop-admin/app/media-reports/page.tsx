
'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { adminApi as api } from '@/lib/api';

type Report = { id: string; assetId: string; reporterId: string; reason: string; createdAt: string; image: { src: string | null } | null };
export default function MediaReportsPage() {
  const query = useInfiniteQuery({
    queryKey: ['media-reports'],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => (await api.get('/media-reports', { params: { cursor: pageParam } })).data.data as { reports: Report[]; nextCursor: string | null },
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
  return <main className="space-y-5 p-6"><h1 className="text-2xl font-bold">Image reports</h1>
    {query.isLoading && <p>Loading reports…</p>}
    {query.isError && <button onClick={() => query.refetch()}>Could not load reports. Retry</button>}
    {query.data?.pages.every(page => !page.reports.length) && <p>No image reports.</p>}
    {query.data?.pages.flatMap(page => page.reports).map(report => <article key={report.id} className="rounded-xl border p-4">
      {report.image?.src && <a href={report.image.src} target="_blank" rel="noreferrer">View reported image</a>}
      <p className="whitespace-pre-wrap">{report.reason}</p>
      <p className="text-sm text-muted-foreground">Asset {report.assetId} · Reporter {report.reporterId} · {new Date(report.createdAt).toLocaleString()}</p>
    </article>)}
    {query.hasNextPage && <button disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>Load more</button>}
  </main>;
}
