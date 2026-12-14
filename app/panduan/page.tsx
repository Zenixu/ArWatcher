import PanduanClient from '@/components/panduan/PanduanClient';

/**
 * Onboarding guide shown right after registration and reachable any time from
 * the dashboard header. Chaptered and scannable; content lives in the client
 * component so the sticky chapter nav and FAQ accordion can track state.
 */
export default async function PanduanPage({
  searchParams,
}: {
  searchParams: Promise<{ baru?: string }>;
}) {
  const { baru } = await searchParams;
  return <PanduanClient isNew={baru === '1'} />;
}
