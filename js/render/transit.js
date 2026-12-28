'use strict';
// Drawing: the inside of a gate.
// Drawn over the world while F.transit runs: a flash as the ship enters the ring, the throat of
// the gate (rings rushing past, the day counter climbing through the crossing), then a fade
// out onto the new system.
const TUNNEL_STREAKS = (() => { const r = RNG(4242); return Array.from({ length: 110 }, () => ({ a: r.range(0, TAU), p: r.range(0, 1), v: r.range(0.6, 1.4), w: r.range(0.6, 2.2), c: r.chance(0.3) })); })();
function drawTransit() {
  const tr = F.transit; if (!tr) return;
  const { IN, TUN, OUT } = TRANSIT, t = tr.t;
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const a = t < IN ? smooth((t / IN - 0.45) / 0.55) : t < IN + TUN ? 1 : 1 - smooth((t - IN - TUN) / OUT);
  const prog = smooth((t - IN) / (TUN * 0.8)); // the count finishes with a beat left to read it
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (a > 0) {
    const cx = VW / 2, cy = VH / 2, M = hyp(VW, VH) / 2, tt = t * (0.9 + 1.6 * Math.sin(Math.PI * clamp((t - IN) / TUN, 0, 1)));
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = '#04030c'; ctx.fillRect(0, 0, VW, VH);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, M * 0.6);
    glow.addColorStop(0, 'rgba(235,225,255,0.85)'); glow.addColorStop(0.08, tr.col + '88'); glow.addColorStop(0.45, 'rgba(90,60,160,0.18)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, VW, VH);
    if (astra) astraTunnel(cx, cy, M, t, tr.col);
    // rings of the throat rushing past
    const rings = astra ? 6 : 16;
    for (let i = 0; i < rings; i++) {
      const z = ((i / rings) + tt * 0.9) % 1, r = Math.pow(z, 2.6) * M * 1.25 + 4;
      ctx.strokeStyle = i % 3 ? 'rgba(201,182,255,' + (z * 0.55).toFixed(3) + ')' : tr.col; ctx.globalAlpha = a * (i % 3 ? 1 : z * 0.7);
      ctx.lineWidth = 1 + z * 4; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.92, 0, 0, TAU); ctx.stroke();
    }
    // streaks
    ctx.globalAlpha = a; ctx.lineCap = 'round';
    for (const s of TUNNEL_STREAKS) {
      const z = (s.p + tt * 0.55 * s.v) % 1, r1 = Math.pow(z, 2.2) * M, r2 = r1 * (1.08 + 0.35 * z);
      ctx.strokeStyle = s.c ? tr.col : 'rgba(225,215,255,' + (0.25 + z * 0.6).toFixed(3) + ')'; ctx.lineWidth = s.w * (0.4 + z * 1.6);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1); ctx.lineTo(cx + Math.cos(s.a) * r2, cy + Math.sin(s.a) * r2); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    // the ship, holding still while the gate does the work
    const h = HULL[P.hull], sz = Math.max(14, P.size * 1.6);
    const fl = sz * (0.9 + R.f() * 0.5);
    if (astra) {
      ctx.globalAlpha = a;
      astraJet(cx, cy + 70, -Math.PI / 2, sz, fl, true);
      astraHull(h, cx, cy + 70, -Math.PI / 2, sz, 1, '#fff', 1.5, false);
    } else {
      ctx.fillStyle = '#9fe0ff'; ctx.globalAlpha = a * 0.85; poly([[-0.7, 0.25], [-0.7 - fl / sz, 0], [-0.7, -0.25]], cx, cy + 70, -Math.PI / 2, sz); ctx.fill();
      ctx.globalAlpha = a; poly(SHAPES[h.shape], cx, cy + 70, -Math.PI / 2, sz); ctx.fillStyle = h.col; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // readout: day counter, route, progress and arrival day
    const day = tr.d0 + tr.days * prog, inside = Math.min(tr.days, Math.floor(tr.days * prog + 1e-6));
    // soft elliptical backing so the text reads over the rings (a squashed circle: no hard edges)
    const back = ctx.createRadialGradient(0, 0, 0, 0, 0, 280); back.addColorStop(0, 'rgba(4,3,12,0.78)'); back.addColorStop(0.6, 'rgba(4,3,12,0.45)'); back.addColorStop(1, 'rgba(4,3,12,0)');
    ctx.save(); ctx.translate(cx, cy - 76); ctx.scale(1, 0.56); ctx.fillStyle = back; ctx.beginPath(); ctx.arc(0, 0, 280, 0, TAU); ctx.fill(); ctx.restore();
    ctx.globalAlpha = a * smooth((t - IN * 0.6) / (IN * 0.6));
    ctx.textAlign = 'center'; ctx.fillStyle = '#c9b6ff'; ctx.font = '700 17px "LL Figures","Alegreya Sans",system-ui,sans-serif';
    ctx.fillText(`${SYS(tr.from).name}  →  ${SYS(tr.to).name}`, cx, cy - 128);
    ctx.fillStyle = '#f2eeff'; ctx.font = '800 46px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillText(`Day ${Math.floor(day)}`, cx, cy - 80);
    const bw = 260, bx = cx - bw / 2, by = cy - 62;
    ctx.fillStyle = 'rgba(201,182,255,0.2)'; ctx.fillRect(bx, by, bw, 4); ctx.fillStyle = tr.col; ctx.fillRect(bx, by, bw * prog, 4);
    ctx.font = '700 15px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = 'rgba(220,214,245,0.85)';
    ctx.fillText(`${tr.hyper ? 'In hyperspace, at hyperlight' : 'In the throat of the gate'} · day ${Math.max(1, inside)} of ${tr.days}`, cx, cy - 36);
    ctx.fillText(`Left day ${tr.d0.toFixed(1)} · arriving day ${(tr.d0 + tr.days).toFixed(1)}`, cx, cy - 16);
    ctx.restore();
  }
  // white flash at the moments of entry and exit
  const fl = Math.max(0, 1 - Math.abs(t - IN) / 0.16) * 0.9 + Math.max(0, 1 - Math.abs(t - IN - TUN) / 0.2) * 0.6;
  if (fl > 0) { ctx.fillStyle = `rgba(235,228,255,${clamp(fl, 0, 1)})`; ctx.fillRect(0, 0, VW, VH); }
}
