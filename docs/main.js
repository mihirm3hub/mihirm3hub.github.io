// Keep the project index usable even when scripting is disabled.
const projects = [...document.querySelectorAll('#work details')];
const button = document.querySelector('#expand');
const allOpen = () => projects.every(project => project.open);

// Keep the original thumbnail as the click target while its preview floats above the page.
const preview = new Image();
preview.alt = '';
preview.className = 'thumbnail-preview';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let zoom;
function hidePreview() {
  zoom?.cancel();
  zoom = null;
  preview.remove();
}

document.querySelectorAll('#work summary > img').forEach(image => {
  image.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hidePreview();
    const { left, top, width, height } = image.getBoundingClientRect();
    const viewport = document.documentElement;
    const scale = Math.min(4, (viewport.clientWidth - 16) / width, (viewport.clientHeight - 16) / height);
    const position = (start, size, limit) =>
      Math.max(8, Math.min(start - size * (scale - 1) / 2, limit - size * scale - 8));
    preview.src = image.currentSrc || image.src;
    preview.style.width = width * scale + 'px';
    const x = position(left, width, viewport.clientWidth);
    const y = position(top, height, viewport.clientHeight);
    preview.style.left = x + 'px';
    preview.style.top = y + 'px';
    document.body.append(preview);
    if (reducedMotion.matches) return;

    // Start at the thumbnail even when the enlarged image is shifted away from a screen edge.
    zoom = preview.animate([
      { transform: `translate(${left - x}px, ${top - y}px) scale(${1 / scale})`, opacity: 0 },
      { transform: 'translate(0, 0) scale(1)', opacity: 1 }
    ], { duration: 220, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'both' });
    zoom.onfinish = event => {
      if (event.target === zoom && zoom.playbackRate < 0) hidePreview();
    };
  });
  image.addEventListener('pointerleave', () => {
    if (zoom && zoom.currentTime > 0) zoom.reverse();
    else hidePreview();
  });
  image.addEventListener('pointerdown', hidePreview);
});
window.addEventListener('scroll', hidePreview);
window.addEventListener('resize', hidePreview);
window.addEventListener('blur', hidePreview);

function updateLabel() {
  button.textContent = allOpen() ? 'Collapse all −' : 'Expand all +';
}

function linkedProject(hash) {
  return document.getElementById(hash.slice(1))?.closest('#work details');
}

function revealProject() {
  const project = linkedProject(location.hash);
  if (!project) return;
  stopOthers(project.querySelector('video'));
  project.open = true;
  project.scrollIntoView();
}

button.hidden = false;
button.addEventListener('click', () => {
  const open = !allOpen();
  projects.forEach(project => { project.open = open; });
});
const videos = document.querySelectorAll('#work video');
function stopOthers(current) {
  videos.forEach(video => {
    if (video === current) return;
    if (!video.paused) video.pause();
    if (video.currentTime > 0) video.currentTime = 0;
  });
}

function playProject(video) {
  stopOthers(video);
  if (!video || !video.paused) return;
  video.muted = true;
  video.play().catch(() => {
    // Native controls remain available if the browser blocks playback.
  });
}

// Handle project links during the user gesture, including repeat clicks on the same hash.
document.querySelectorAll('a[href^="#"]').forEach(link => {
  const project = linkedProject(link.hash);
  if (!project) return;
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    project.open = true;
    playProject(project.querySelector('video'));
  });
});

projects.forEach(project => {
  const video = project.querySelector('video');
  // Native summary clicks include taps and keyboard activation, before the toggle.
  project.querySelector('summary').addEventListener('click', () => {
    if (!project.open) playProject(video);
  });
  // Ignore delayed media events from a clip that has already been stopped.
  function enforceSinglePlayback() {
    if (video.paused) return;
    if (!project.open) video.pause();
    else stopOthers(video);
  }
  video?.addEventListener('play', enforceSinglePlayback);
  video?.addEventListener('playing', enforceSinglePlayback);
  project.addEventListener('toggle', () => {
    if (!project.open) video?.pause();
    updateLabel();
  });
});
window.addEventListener('hashchange', revealProject);
window.addEventListener('pageshow', revealProject);
revealProject();
updateLabel();
