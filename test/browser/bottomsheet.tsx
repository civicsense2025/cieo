import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BottomSheet } from '../../dist/primitives/BottomSheet/BottomSheet.js';

const events: Record<string, unknown[]> = {};
(window as any).events = events;
const record = (id: string, value: unknown) => (events[id] ??= []).push(value);

function ControlledDetent() {
  const [detent, setDetent] = useState<number | undefined>(0.7);
  const [detents, setDetents] = useState<number[]>([0, 0.5, 1]);
  return (
    <div id="controlled">
      <BottomSheet label="Controlled" open motion={false} detents={detents} detent={detent} onDetentChange={(d) => record('controlled-detent', d)}>Controlled body</BottomSheet>
      <button id="controlled-set-nan" onClick={() => setDetent(Number.NaN)}>nan</button>
      <button id="controlled-set-2" onClick={() => setDetent(2)}>2</button>
      <button id="controlled-set-neg" onClick={() => setDetent(-1)}>neg</button>
      <button id="controlled-set-07" onClick={() => setDetent(0.7)}>0.7</button>
      <button id="controlled-detents" onClick={() => setDetents([0, 0.25])}>detents</button>
    </div>
  );
}

function Uncontrolled(props: { id: string; detents?: number[]; defaultDetent?: number }) {
  return (
    <div id={props.id}>
      <BottomSheet
        label={props.id}
        defaultOpen
        motion={false}
        detents={props.detents}
        defaultDetent={props.defaultDetent}
        onClose={() => record(props.id + '-close', true)}
        onDetentChange={(d) => record(props.id + '-detent', d)}
      >
        {props.id} body
      </BottomSheet>
    </div>
  );
}

const CASES: Record<string, { detents?: number[]; defaultDetent?: number }> = {
  'uncontrolled-nan': { detents: [0, 0.5, 1], defaultDetent: Number.NaN },
  'uncontrolled-07': { detents: [0, 0.5, 1], defaultDetent: 0.7 },
  'uncontrolled-08': { detents: [0, 0.5, 1], defaultDetent: 0.8 },
  'uncontrolled-zero': { detents: [0] },
  'uncontrolled-empty': { detents: [] },
  swipe: { detents: [0, 0.5, 1], defaultDetent: 0.5 },
  'swipe-up': { detents: [0, 0.5, 1], defaultDetent: 0.5 },
  cancel: { detents: [0, 0.5, 1], defaultDetent: 0.5 },
  invalid: { detents: [0, 0.5, 1], defaultDetent: 0.5 },
  'empty-swipe': { detents: [] },
};

function App() {
  const [view, setView] = useState('controlled');
  return (
    <>
      <div id="nav">
        {['controlled', ...Object.keys(CASES)].map((name) => (
          <button key={name} id={'show-' + name} onClick={() => setView(name)}>{name}</button>
        ))}
      </div>
      {view === 'controlled' ? <ControlledDetent /> : <Uncontrolled key={view} id={view} {...CASES[view]} />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
