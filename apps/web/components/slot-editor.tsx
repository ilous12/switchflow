'use client';

import type { SlotInput } from '@switchflow/shared';
import { useState } from 'react';

const TEMPLATE: SlotInput[] = [
  { id: 'am', label: '오전', start: '00:00', end: '12:00' },
  { id: 'pm', label: '오후', start: '12:00', end: '24:00' },
];

function newId(): string {
  return `s-${Math.random().toString(36).slice(2, 8)}`;
}

/** 하루를 이름 붙인 구간으로 나눈다. 시간은 한국시간 기준이다. */
export function SlotEditor({ defaults }: { defaults?: SlotInput[] | undefined }) {
  const [rows, setRows] = useState<SlotInput[]>(
    defaults && defaults.length > 0 ? defaults : TEMPLATE,
  );

  return (
    <fieldset>
      <legend>체크 구간 (한국시간)</legend>
      <p>끝 시간을 00:00으로 두면 자정까지예요. 구간끼리 겹치면 안 돼요.</p>
      {rows.map((row, i) => (
        <div key={row.id} role="group" aria-label={`구간 ${i + 1}`}>
          <input type="hidden" name="slotId" value={row.id} />
          <label>
            이름
            <input name="slotLabel" required maxLength={20} defaultValue={row.label} />
          </label>
          <label>
            시작
            <input name="slotStart" type="time" required defaultValue={row.start} />
          </label>
          <label>
            끝
            <input
              name="slotEnd"
              type="time"
              required
              defaultValue={row.end === '24:00' ? '00:00' : row.end}
            />
          </label>
          {rows.length > 1 && (
            <button type="button" onClick={() => setRows(rows.filter((r) => r.id !== row.id))}>
              구간 {i + 1} 삭제
            </button>
          )}
        </div>
      ))}
      {rows.length < 12 && (
        <button
          type="button"
          onClick={() => setRows([...rows, { id: newId(), label: '', start: '', end: '' }])}
        >
          구간 추가
        </button>
      )}
    </fieldset>
  );
}
