import type { MissionDetail } from '@switchflow/shared';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, apiGet } from '../../../../lib/api';
import { getAccessToken } from '../../../../lib/session';
import { EditForm } from './edit-form';

export default async function EditMissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getAccessToken();
  if (!token) notFound();

  let mission: MissionDetail;
  try {
    mission = await apiGet<MissionDetail>(`/missions/${encodeURIComponent(id)}`, { token });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  if (mission.kind !== 'binary' && mission.kind !== 'count') notFound();

  return (
    <main>
      <Link href="/">← 오늘</Link>
      <h1>미션 수정</h1>
      {mission.pending && (
        <p>{mission.pending.effectiveFrom}부터 적용될 변경이 있어요. 아래는 그 내용이에요.</p>
      )}
      <EditForm
        missionId={mission.id}
        kind={mission.kind}
        defaults={mission.pending ?? mission.current}
      />
    </main>
  );
}
