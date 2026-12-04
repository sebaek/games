/* 🐞 버그 신고 버튼 — 모든 게임 페이지에서 공통으로 사용
   Tally(계정 불필요) 또는 GitHub 이슈로 신고할 수 있고, 게임 이름·주소·기기 정보가 자동으로 채워진다. */
(() => {
  const TALLY = 'https://tally.so/r/bZxEVo';
  const GITHUB = 'https://github.com/sebaek/games/issues/new';

  // 최근 자바스크립트 오류를 기억해 두었다가 신고에 함께 보낸다
  let lastError = '';
  window.addEventListener('error', e => { lastError = `${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`; });
  window.addEventListener('unhandledrejection', e => { lastError = String(e.reason && e.reason.message || e.reason).slice(0, 200); });

  const gameName = () => (document.title.split('·')[0] || document.title).trim();
  function deviceInfo() {
    const ua = navigator.userAgent;
    const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Mac/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '기타';
    const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /KAKAOTALK/.test(ua) ? '카카오톡' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '기타';
    const touch = matchMedia('(pointer: coarse)').matches ? '터치' : '마우스';
    let s = `${os} · ${br} · ${touch} · 화면 ${screen.width}x${screen.height} · 창 ${innerWidth}x${innerHeight} · 배율 ${devicePixelRatio}`;
    if (lastError) s += ` · 오류: ${lastError}`;
    return s.slice(0, 480);
  }
  function tallyUrl() {
    const q = new URLSearchParams({ game: gameName(), page: location.href.split('?')[0], device: deviceInfo() });
    return `${TALLY}?${q}`;
  }
  function githubUrl() {
    const q = new URLSearchParams({ template: 'bug.yml', title: `[${gameName()}] `, game: gameName(), device: deviceInfo() });
    return `${GITHUB}?${q}`;
  }

  const css = `
  .sbg-bug { font: 700 12px/1 "Pretendard", system-ui, sans-serif; color: #9aa3d6; background: #161a33; border: 1px solid #2c335e; border-radius: 99px; padding: 5px 9px; cursor: pointer; white-space: nowrap; }
  .sbg-bug:hover { color: #e9ecff; border-color: #9aa3d6; }
  .sbg-bug.float { position: fixed; right: 12px; bottom: 12px; z-index: 9998; opacity: .8; }
  .sbg-modal { position: fixed; inset: 0; z-index: 9999; background: rgba(5,6,15,.72); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; padding: 16px; font-family: "Pretendard", system-ui, sans-serif; }
  .sbg-sheet { width: min(100%, 360px); background: #1b2040; color: #e9ecff; border: 1px solid #2c335e; border-radius: 18px; padding: 22px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,.5); }
  .sbg-sheet h3 { font-size: 20px; margin: 0 0 6px; }
  .sbg-sheet p { color: #9aa3d6; font-size: 14px; line-height: 1.6; margin: 0 0 16px; }
  .sbg-sheet a { display: block; text-decoration: none; border-radius: 12px; padding: 12px; margin-bottom: 8px; font-weight: 800; font-size: 15px; }
  .sbg-sheet a small { display: block; font-weight: 500; font-size: 12px; margin-top: 3px; opacity: .8; }
  .sbg-tally { background: #ffcc33; color: #1a1400; }
  .sbg-gh { background: #161a33; color: #e9ecff; border: 1px solid #2c335e; }
  .sbg-close { background: none; border: none; color: #9aa3d6; font: inherit; font-size: 14px; cursor: pointer; margin-top: 4px; padding: 6px 12px; }
  `;

  function openSheet() {
    const m = document.createElement('div');
    m.className = 'sbg-modal';
    m.innerHTML = `<div class="sbg-sheet" role="dialog" aria-label="버그 신고">
      <h3>🐞 버그 신고</h3>
      <p><b style="color:#e9ecff">${gameName().replace(/[<>&]/g, '')}</b>에서 이상한 점을 발견하셨나요?<br>게임 이름과 기기 정보는 자동으로 함께 보내져요.</p>
      <a class="sbg-tally" href="${tallyUrl()}" target="_blank" rel="noopener">간단 신고하기<small>계정 없이 바로 작성</small></a>
      <a class="sbg-gh" href="${githubUrl()}" target="_blank" rel="noopener">GitHub 이슈로 신고<small>GitHub 계정이 있다면</small></a>
      <button class="sbg-close" type="button">닫기</button>
    </div>`;
    const close = () => m.remove();
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.sbg-close')) close(); });
    m.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setTimeout(close, 300)));
    // 게임의 키보드 조작이 모달 뒤에서 동작하지 않도록
    m.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
    document.body.appendChild(m);
    m.querySelector('a').focus();
  }

  function mount() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sbg-bug'; b.textContent = '🐞 신고'; b.title = '버그 신고';
    b.addEventListener('click', e => { e.stopPropagation(); b.blur(); openSheet(); });
    b.addEventListener('pointerdown', e => e.stopPropagation());
    // 각 게임 상단의 "← 게임 목록" 옆에 붙이고, 없으면 화면 구석에 띄운다
    const back = document.querySelector('a.back');
    if (back) { back.insertAdjacentElement('afterend', b); b.style.marginLeft = '8px'; back.parentElement.style.alignItems = 'center'; }
    else { b.classList.add('float'); document.body.appendChild(b); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
