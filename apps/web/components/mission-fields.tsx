'use client';

import type { MissionSettings } from '@switchflow/shared';
import { useState } from 'react';
import { SlotEditor } from './slot-editor';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const;

type Kind = 'binary' | 'count' | 'slots';

const KIND_LABEL: Record<Kind, string> = {
  binary: '했다 / 안 했다',
  count: '숫자 채우기',
  slots: '구간마다 체크',
};

/**
 * 미션 만들기·수정에서 함께 쓰는 입력란.
 * lockedKind가 있으면 기록 방식은 바꿀 수 없다(수정 화면).
 */
export function MissionFields({
  defaults,
  lockedKind,
}: {
  defaults?: MissionSettings;
  lockedKind?: Kind;
}) {
  const [kind, setKind] = useState<Kind>(lockedKind ?? 'binary');
  const [cadence, setCadence] = useState(defaults?.cadence ?? 'daily');

  return (
    <>
      <label htmlFor="title">미션 이름</label>
      <input
        id="title"
        name="title"
        required
        maxLength={50}
        placeholder="예: 물 마시기"
        defaultValue={defaults?.title}
      />

      {lockedKind ? (
        <p>기록 방식: {KIND_LABEL[lockedKind]} (바꿀 수 없어요)</p>
      ) : (
        <fieldset>
          <legend>기록 방식</legend>
          <label>
            <input
              type="radio"
              name="kind"
              value="binary"
              checked={kind === 'binary'}
              onChange={() => setKind('binary')}
            />
            했다 / 안 했다
          </label>
          <label>
            <input
              type="radio"
              name="kind"
              value="count"
              checked={kind === 'count'}
              onChange={() => setKind('count')}
            />
            숫자 채우기
          </label>
          <label>
            <input
              type="radio"
              name="kind"
              value="slots"
              checked={kind === 'slots'}
              onChange={() => setKind('slots')}
            />
            구간마다 체크
          </label>
        </fieldset>
      )}

      {kind === 'count' && (
        <>
          <label htmlFor="target">하루 목표</label>
          <input
            id="target"
            name="target"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
            defaultValue={defaults?.target}
          />
          <label htmlFor="unit">단위 (선택)</label>
          <input
            id="unit"
            name="unit"
            maxLength={10}
            placeholder="예: 잔, 회"
            defaultValue={defaults?.unit ?? ''}
          />
        </>
      )}

      {kind === 'slots' && <SlotEditor defaults={defaults?.slots} />}

      <fieldset>
        <legend>언제 하나요?</legend>
        <label>
          <input
            type="radio"
            name="cadence"
            value="daily"
            checked={cadence === 'daily'}
            onChange={() => setCadence('daily')}
          />
          매일
        </label>
        <label>
          <input
            type="radio"
            name="cadence"
            value="weekly"
            checked={cadence === 'weekly'}
            onChange={() => setCadence('weekly')}
          />
          요일 선택
        </label>
        {cadence === 'weekly' && (
          <div role="group" aria-label="수행할 요일">
            {WEEKDAYS.map((name, i) => (
              <label key={name}>
                <input
                  type="checkbox"
                  name="weekdays"
                  value={i + 1}
                  defaultChecked={defaults?.weekdays.includes(i + 1)}
                />
                {name}
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </>
  );
}
