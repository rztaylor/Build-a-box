// Spreads the samples of check.mjs over several threads. Each thread runs the file that
// calls this once more, up to the call, so it has the same samples and the same way to
// check them. There it takes the next sample that nobody has, until there are none left.
// Nothing but the number of a sample and what came of it goes from one to the other.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

// Two less than the computer can run at once, and at most 6. `--threads=1` does it all
// in the one thread, one sample after the other, as is easier for finding a mistake.
// Then nothing stops one that never ends, but it is the next after the last one reported.
const asked = /^--threads=([1-9]\d*)$/m.exec(process.argv.join('\n'))?.[1], THREADS = Math.min(6, asked || Math.max(1, availableParallelism() - 2));

// A sample that takes this long, in minutes, never ends. A busy computer takes seconds.
const LIMIT = 2;

// `check` does the sample with this number. What comes back has `resultOf(i)`, a promise of
// what `check` gave for it, or of undefined if the thread that had it stopped. Once all are
// in, `stopped` has why any threads did. In a thread this does not return.
export function shareOut(file, count, check) {
  if (!isMainThread) {
    for (;;) {
      const i = Atomics.add(workerData, 0, 1);
      parentPort.postMessage([i]); // about to begin with it, or at the end if there is none
      if (i >= count) process.exit(); // of this thread only
      parentPort.postMessage([i, check(i)]);
    }
  }
  if (THREADS === 1) return { resultOf: check, stopped: new Set() };
  const next = new Int32Array(new SharedArrayBuffer(4)), waiting = Array.from({ length: count }, () => Promise.withResolvers()), stopped = new Set();
  let running = THREADS;
  for (let n = 0; n < THREADS; n++) {
    let at = -1, why = null, timer = null; // the sample it has, and why it stopped, if it did
    const worker = new Worker(file, { workerData: next }), late = i => { if (at === i) { why = `it was at one sample for ${LIMIT} minutes`; worker.terminate(); } };
    worker.on('message', ([i, result]) => {
      clearTimeout(timer); at = result ? -1 : i; // the next one begins at once
      if (result) waiting[i].resolve(result); else if (i < count) timer = setTimeout(() => setImmediate(late, i), LIMIT * 60000); // after what has come in meanwhile, as the main thread is busy too
    }).on('error', e => { why = e?.stack || String(e); }).on('exit', code => {
      clearTimeout(timer); if (at < count) stopped.add(why || `it ended with ${code} before the samples were done`);
      if (!--running) for (const w of waiting) w.resolve();
    });
  }
  return { resultOf: i => waiting[i].promise, stopped };
}
