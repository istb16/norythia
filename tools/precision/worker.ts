// Worker: runs one chunk of replications for one design and phase.
import { parentPort } from "node:worker_threads";
import { DESIGNS, J, SEED, drawUniforms, fixedItems, normal, rngFor, session, type CondReply, type MargReply, type TableReply, type Task } from "./common.ts";

const port = parentPort;
if (!port) throw new Error("worker.ts runs as a worker thread of run.ts");

port.on("message", (task: Task) => {
  const d = DESIGNS.find((x) => x.name === task.design);
  if (!d) throw new Error(`unknown design ${task.design}`);
  const R = task.r1 - task.r0;
  if (task.phase === "table") {
    // common random numbers across nodes within a replication
    const out = task.thetas.map(() => new Float64Array(R));
    for (let r = task.r0; r < task.r1; r++) {
      const salt = `table:${r}`;
      const u = drawUniforms(rngFor(SEED, salt));
      const items = d.kind === "cat" ? null : fixedItems(d, rngFor(SEED, salt + ":aux"));
      task.thetas.forEach((t, k) => {
        out[k]![r - task.r0] = session(d, t, u, items, rngFor(SEED, salt + ":aux"), undefined).eap;
      });
    }
    const reply: TableReply = { eap: out };
    port.postMessage(reply, out.map((x) => x.buffer));
    return;
  }
  if (task.phase === "cond") {
    const P = task.thetas.length;
    const eap = new Float64Array(P * R);
    const se = new Float64Array(P * R);
    const n = new Float64Array(P * R);
    task.thetas.forEach((t, p) => {
      for (let r = task.r0; r < task.r1; r++) {
        const salt = `cond:${t}:${r}`;
        const u = drawUniforms(rngFor(SEED, salt));
        const aux = rngFor(SEED, salt + ":aux");
        const items = d.kind === "cat" ? null : fixedItems(d, aux);
        const res = session(d, t, u, items, aux);
        const i = p * R + (r - task.r0);
        eap[i] = res.eap;
        se[i] = res.se;
        n[i] = res.n;
      }
    });
    const reply: CondReply = { eap, se, n };
    port.postMessage(reply, [eap.buffer, se.buffer, n.buffer]);
    return;
  }
  const theta = new Float64Array(R);
  const eap = new Float64Array(R);
  const se = new Float64Array(R);
  const n = new Float64Array(R);
  const log = new Int32Array(J);
  for (let r = task.r0; r < task.r1; r++) {
    const salt = `marg:${r}`;
    const rng = rngFor(SEED, salt);
    const t = normal(rng);
    const u = drawUniforms(rng);
    const aux = rngFor(SEED, salt + ":aux");
    const items = d.kind === "cat" ? null : fixedItems(d, aux);
    const res = session(d, t, u, items, aux, log);
    const i = r - task.r0;
    theta[i] = t;
    eap[i] = res.eap;
    se[i] = res.se;
    n[i] = res.n;
  }
  const reply: MargReply = { theta, eap, se, n, log };
  port.postMessage(reply, [theta.buffer, eap.buffer, se.buffer, n.buffer, log.buffer]);
});
