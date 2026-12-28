'use strict';
// Drawing: the canvas, the camera, and where a point in space falls on the screen.
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let VW = 0, VH = 0, DPR = 1;
let astra = true; // Higher-detail drawing. The GUI restores the browser preference at startup.
const CAM = { x: 0, y: 0, z: 0.8 };
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight; cv.width = VW * DPR; cv.height = VH * DPR; cv.style.width = VW + 'px'; cv.style.height = VH + 'px'; }
addEventListener('resize', resize);
resize();
const screenToWorld = (sx, sy) => ({ x: (sx - VW / 2) / CAM.z + CAM.x, y: (sy - VH / 2) / CAM.z + CAM.y });
const w2s = (x, y) => ({ x: (x - CAM.x) * CAM.z + VW / 2, y: (y - CAM.y) * CAM.z + VH / 2 });
function poly(pts, x, y, a, sc, sx = 1) { ctx.beginPath(); const c = Math.cos(a), s = Math.sin(a); pts.forEach(([px, py], i) => { px *= sc; py *= sc * sx; const X = x + px * c - py * s, Y = y + px * s + py * c; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath(); }
function wrapClip(t, x, y, w) { if (ctx.measureText(t).width <= w) { ctx.fillText(t, x, y); return; } let s = t; while (s.length > 4 && ctx.measureText(s + '…').width > w) s = s.slice(0, -4); ctx.fillText(s + '…', x, y); }
