import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionFrame } from '../../dist/primitives/MotionFrame/MotionFrame.js';
import { MorphSurface } from '../../dist/primitives/MorphSurface/MorphSurface.js';

function MotionCase({ id, motion = true }: { id: string; motion?: boolean }) {
  const [contentHeight, setContentHeight] = useState(40);
  const [host, setHost] = useState({ height: '40px', overflow: 'visible' });
  return (
    <div id={id}>
      <MotionFrame contentKey="k" motion={motion} slotProps={{ root: { style: { height: host.height, overflow: host.overflow } } }}>
        <div style={{ height: contentHeight }}>content</div>
      </MotionFrame>
      <button id={id + '-grow'} onClick={() => setContentHeight(240)}>grow</button>
      <button id={id + '-shrink'} onClick={() => setContentHeight(40)}>shrink</button>
      <button id={id + '-host'} onClick={() => setHost({ height: '120px', overflow: 'auto' })}>host</button>
      <button id={id + '-reset'} onClick={() => setHost({ height: '40px', overflow: 'visible' })}>reset</button>
    </div>
  );
}

const POSITIONS = [
  { left: '40px', top: '40px', width: '120px', height: '80px' },
  { left: '300px', top: '200px', width: '240px', height: '160px' },
  { left: '520px', top: '120px', width: '160px', height: '120px' },
];

function MorphCase({ id, motion = true }: { id: string; motion?: boolean }) {
  const [step, setStep] = useState(0);
  const [hostTransform, setHostTransform] = useState('rotate(2deg)');
  const pos = POSITIONS[step % POSITIONS.length];
  return (
    <div id={id}>
      <MorphSurface
        layoutId={id + '-morph'}
        stateKey={step}
        motion={motion}
        slotProps={{ root: { style: { position: 'fixed', ...pos, transform: hostTransform, transformOrigin: 'center', borderRadius: '8px' } } }}
      >
        morph
      </MorphSurface>
      <button id={id + '-next'} onClick={() => setStep((s) => s + 1)}>next</button>
      <button id={id + '-host'} onClick={() => setHostTransform('rotate(10deg)')}>host</button>
    </div>
  );
}

function MorphSwapCase({ id }: { id: string }) {
  const [moved, setMoved] = useState(false);
  const [target, setTarget] = useState(false);
  const source = moved
    ? { left: '80px', top: '60px', width: '140px', height: '90px' }
    : { left: '40px', top: '40px', width: '120px', height: '80px' };
  const pos = target ? { left: '300px', top: '200px', width: '240px', height: '160px' } : source;
  return (
    <div id={id}>
      <MorphSurface
        key={target ? 'target' : 'source'}
        layoutId={id + '-swap'}
        slotProps={{ root: { style: { position: 'fixed', ...pos, transform: 'rotate(2deg)', transformOrigin: 'center', borderRadius: '8px' } } }}
      >
        swap
      </MorphSurface>
      <button id={id + '-move'} onClick={() => setMoved(true)}>move</button>
      <button id={id + '-swap'} onClick={() => setTarget(true)}>swap</button>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <>
    <MotionCase id="mf" />
    <MotionCase id="mf-off" motion={false} />
    <MorphCase id="ms" />
    <MorphCase id="ms-off" motion={false} />
    <MorphSwapCase id="msw" />
  </>,
);
