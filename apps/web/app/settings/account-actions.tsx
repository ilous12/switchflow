'use client';

import { useState } from 'react';
import { postToNative } from '../../components/native';
import { clearLocalData } from '../../lib/local-data';

type DeleteStep = 'idle' | 'confirm' | 'deleting' | 'failed';

/** 로컬 데이터·세션 쿠키를 지운 뒤 네이티브에 로그아웃을 알린다. */
async function signOutEverywhere() {
  clearLocalData(window.localStorage);
  await fetch('/api/session', { method: 'DELETE' });
  postToNative({ type: 'auth.logout' });
}

export function AccountActions() {
  const [step, setStep] = useState<DeleteStep>('idle');
  const [signingOut, setSigningOut] = useState(false);

  async function deleteAccount() {
    setStep('deleting');
    const response = await fetch('/api/account', { method: 'DELETE' });
    if (!response.ok) {
      setStep('failed');
      return;
    }
    await signOutEverywhere();
  }

  return (
    <section>
      <button
        type="button"
        disabled={signingOut}
        onClick={async () => {
          setSigningOut(true);
          await signOutEverywhere();
        }}
      >
        {signingOut ? '로그아웃하는 중…' : '로그아웃'}
      </button>

      {step === 'idle' && (
        <button type="button" onClick={() => setStep('confirm')}>
          계정 삭제
        </button>
      )}

      {(step === 'confirm' || step === 'deleting' || step === 'failed') && (
        <div role="alertdialog" aria-labelledby="delete-title" aria-describedby="delete-desc">
          <h2 id="delete-title">계정을 삭제할까요?</h2>
          <p id="delete-desc">
            미션, 기록, 스트릭이 모두 바로 지워지고 되돌릴 수 없어요. 같은 이메일로 다시 가입해도
            예전 기록은 돌아오지 않아요.
          </p>
          {step === 'failed' && <p role="alert">삭제하지 못했어요. 잠시 후 다시 시도해 주세요.</p>}
          <button type="button" disabled={step === 'deleting'} onClick={() => setStep('idle')}>
            취소
          </button>
          <button type="button" disabled={step === 'deleting'} onClick={deleteAccount}>
            {step === 'deleting' ? '삭제하는 중…' : '영구 삭제'}
          </button>
        </div>
      )}
    </section>
  );
}
