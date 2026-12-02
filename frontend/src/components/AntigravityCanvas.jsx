import React, { useEffect, useRef } from 'react';

/**
 * Efeito Oficial Google Antigravity — Campo Magnetico de Capsulas/Tracos Vetoriais
 * (Adaptado em Preto, Prata e Branco de alto contraste com fisica de onda e vortice 60fps).
 * Zero alocacoes de memoria no loop (Float32Array pre-alocado para performance maxima).
 */
export default function AntigravityCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = null;

    // Pontos base da malha jittered (estilo Antigravity)
    let count = 0;
    let baseX = new Float32Array(0);
    let baseY = new Float32Array(0);
    let curX = new Float32Array(0);
    let curY = new Float32Array(0);
    let phase = new Float32Array(0);
    let shade = new Float32Array(0);

    const buildGrid = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Espaçamento da malha orgânica de cápsulas
      const spacing = width < 768 ? 38 : 34;
      const cols = Math.ceil(width / spacing) + 2;
      const rows = Math.ceil(height / spacing) + 2;
      count = cols * rows;

      baseX = new Float32Array(count);
      baseY = new Float32Array(count);
      curX = new Float32Array(count);
      curY = new Float32Array(count);
      phase = new Float32Array(count);
      shade = new Float32Array(count);

      let idx = 0;
      for (let r = -1; r < rows - 1; r++) {
        for (let c = -1; c < cols - 1; c++) {
          // Deslocamento orgânico para não parecer grade rígida
          const jx = (Math.sin(r * 12.9898 + c * 78.233) * 0.5) * (spacing * 0.42);
          const jy = (Math.cos(c * 45.164 + r * 94.673) * 0.5) * (spacing * 0.42);
          const x = c * spacing + spacing * 0.5 + jx;
          const y = r * spacing + spacing * 0.5 + jy;

          baseX[idx] = x;
          baseY[idx] = y;
          curX[idx] = x;
          curY[idx] = y;
          phase[idx] = (r * 0.35 + c * 0.25) % (Math.PI * 2);
          shade[idx] = 0.55 + ((Math.sin(idx * 1.7) + 1) * 0.225);
          idx++;
        }
      }
    };

    buildGrid();

    // Centro do vórtice magnético (segue o mouse suavemente ou orbita sozinho)
    const pointer = {
      targetX: width * 0.36,
      targetY: height * 0.46,
      x: width * 0.36,
      y: height * 0.46,
      vx: 0,
      vy: 0,
      lastMoveMs: 0
    };

    const handleResize = () => buildGrid();

    const handleMouseMove = (e) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.lastMoveMs = performance.now();
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    let startTime = performance.now();

    const render = (now) => {
      const t = (now - startTime) * 0.001;

      // Se o mouse estiver parado por > 2.5s, o campo faz uma órbita autônoma fluida
      if (now - pointer.lastMoveMs > 2500) {
        pointer.targetX = width * 0.5 + Math.cos(t * 0.45) * (width * 0.24);
        pointer.targetY = height * 0.5 + Math.sin(t * 0.6) * (height * 0.22);
      }

      const prevX = pointer.x;
      const prevY = pointer.y;
      pointer.x += (pointer.targetX - pointer.x) * 0.075;
      pointer.y += (pointer.targetY - pointer.y) * 0.075;
      pointer.vx = pointer.x - prevX;
      pointer.vy = pointer.y - prevY;

      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';

      const maxRadius = Math.max(width, height) * 0.58;
      const innerHole = 75;

      for (let i = 0; i < count; i++) {
        const bx = baseX[i];
        const by = baseY[i];

        const dx = bx - pointer.x;
        const dy = by - pointer.y;
        const dist = Math.sqrt(dx * dx + dy * dy) + 0.0001;

        // Onda radial estilo Google Antigravity que se propaga a partir do foco
        const wave = Math.sin(dist * 0.017 - t * 2.6 + phase[i] * 0.25);
        const ringProfile =
          dist < innerHole
            ? (dist / innerHole) * 0.35
            : Math.max(0, 1 - (dist - innerHole) / (maxRadius - innerHole));

        // Envelope que concentra os traços mais longos na coroa do vórtice (igual à imagem enviada)
        const corona = Math.sin(Math.min(1, dist / maxRadius) * Math.PI);
        const intensity = Math.max(0, corona * ringProfile * (0.68 + 0.32 * wave));

        // Deslocamento elástico da partícula (repulsão + leve rotação orbital)
        const radialAngle = Math.atan2(dy, dx);
        const swirlAngle = radialAngle + 0.52 + Math.sin(t * 0.8 + dist * 0.004) * 0.28;

        const pushOffset = intensity * 18 * wave;
        const targetPx = bx + Math.cos(swirlAngle) * pushOffset;
        const targetPy = by + Math.sin(swirlAngle) * pushOffset;

        curX[i] += (targetPx - curX[i]) * 0.14;
        curY[i] += (targetPy - curY[i]) * 0.14;

        const px = curX[i];
        const py = curY[i];

        // Comprimento e espessura da cápsula (no anel ativo vira pílula/traço, longe vira micro-ponto)
        const dashLength = 1.2 + intensity * 11.5;
        const dashWidth = 1.3 + intensity * 3.1;
        const alpha = (0.14 + intensity * 0.72) * shade[i];

        // Orientação tangencial/radial híbrida idêntica ao padrão de fluxo do Antigravity
        const orientAngle = radialAngle + 0.38 + wave * 0.22;
        const halfLen = dashLength * 0.5;
        const cosA = Math.cos(orientAngle) * halfLen;
        const sinA = Math.sin(orientAngle) * halfLen;

        ctx.beginPath();
        ctx.moveTo(px - cosA, py - sinA);
        ctx.lineTo(px + cosA, py + sinA);
        ctx.lineWidth = dashWidth;
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="antigravity-canvas" aria-hidden="true" />;
}
