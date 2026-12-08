import Link from 'next/link';
import { MissionForm } from './mission-form';

export default function NewMissionPage() {
  return (
    <main>
      <Link href="/">← 오늘</Link>
      <h1>새 미션</h1>
      <MissionForm />
    </main>
  );
}
