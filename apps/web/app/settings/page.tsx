import Link from 'next/link';
import { AccountActions } from './account-actions';

export default function SettingsPage() {
  return (
    <main>
      <Link href="/">← 오늘</Link>
      <h1>설정</h1>
      <AccountActions />
    </main>
  );
}
