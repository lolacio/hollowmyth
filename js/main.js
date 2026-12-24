const fail = (m) => { const p = document.getElementById('panel'); p.className = 'on'; p.textContent = m; };
try {
  const { Game } = await import('./game.js'), G = new Game(document.getElementById('view')); window.hollowmyth = G;
  // when a new version of the page arrives mid-game, save and pick the same world up again
  const hot = window.claude?.hot; hot?.snapshot?.(() => { if (!G.player || G.state !== 'play') return { world: null }; const o = { world: G.meta.id }; try { G.save(true); const w = { meta: { ...G.meta }, state: G.snapshot(), chunks: G.everyChunk().map(([k, v]) => [k, Array.from(v)]) }; if (!G.player.dead && JSON.stringify(w).length < 3e6) o.w = w; } catch (e) { console.warn(e); } return o; });
  hot?.ready?.((d) => { if (d?.world) setTimeout(() => G.carry(d), 600); });
} catch (e) { console.error(e); fail(document.createElement('canvas').getContext('webgl2') ? 'The game could not start. Reload the page to try again.' : 'This browser cannot show WebGL 2 graphics, which the game needs. Update your device or try another browser.'); }
