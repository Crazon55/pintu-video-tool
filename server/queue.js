// Small in-memory job queue. Renders run one at a time so FFmpeg gets the whole CPU.
export class CancelledError extends Error {}

export function createQueue(run) {
  const jobs = new Map();
  const waiting = [];
  let busy = false;
  let nextId = 1;

  async function next() {
    if (busy) return;
    const job = waiting.shift();
    if (!job) return;
    busy = true;
    job.state = 'active';
    try {
      job.result = await run(job);
      job.state = 'completed';
      job.percent = 100;
    } catch (err) {
      job.state = job.cancelled ? 'cancelled' : 'failed';
      job.error = err.message;
      if (!job.cancelled) console.error(`[job ${job.id}]`, err);
    }
    job.kill = null;
    busy = false;
    next();
  }

  return {
    get: (id) => jobs.get(id),
    add(data) {
      const job = { id: String(nextId++), data, state: 'waiting', percent: 0, cancelled: false, kill: null };
      jobs.set(job.id, job);
      waiting.push(job);
      next();
      return job;
    },
    cancel(job) {
      if (job.state !== 'waiting' && job.state !== 'active') return;
      job.cancelled = true;
      const i = waiting.indexOf(job);
      if (i >= 0) {
        waiting.splice(i, 1);
        job.state = 'cancelled';
      }
      job.kill?.(); // stops FFmpeg if it's running
    },
  };
}
